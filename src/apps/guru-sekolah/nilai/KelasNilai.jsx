// Nilai satu kelas, tampilan per murid: daftar murid (cari dan saringan) dan lembar satu murid berisi semua kategori.
// Data = satu `GET /nilai/roster` per kategori (jumlah tetap per kelas, tidak mengikuti jumlah murid atau penilaian).
// Dipasang ulang tiap kelas berganti, sehingga isian tidak terbawa ke kelas lain.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import { RUTE_PENILAIAN, RUTE_PENILAIAN_BUAT, RUTE_PENILAIAN_ISI, RUTE_TUGAS } from 'src/theme/admin/rute';
import { rekamSesi } from 'src/utils/cacheSesi';
import { hariIniDiZona } from 'src/apps/presensi-pegawai/aturanPresensi';
import IkonGuru from '../desain/IkonGuru';
import { aksesHilang, uraiGalatNilai, ulangiMuat } from '../penilaian-bersama/galatPenilaian';
import { Kosong, Memuat } from '../penilaian-bersama/HalamanPenilaian';
import { buangBasi, opsiSegar } from '../penilaian-bersama/segarBaca';
import { pesanLayar } from '../penilaian/aturanSesi';
import {
  badanKolom, gabungRoster, jenisSel, KATEGORI_NILAI, kategoriKosong, KETERANGAN_TANPA_TAMBAHAN, ringkasMurid, SARINGAN, SEMUA_KATEGORI, sudahLewat,
} from './aturanMatriks';
import DialogRincian from './DialogRincian';
import DialogTempel from './DialogTempel';
import LembarMurid from './LembarMurid';
import SimpanNilai from './SimpanNilai';
import useIsianMatriks from './useIsianMatriks';

const WAJIB = KATEGORI_NILAI.length;
const tanpaKepala = () => null;

const KelasNilai = ({ api, userId, offeringId, zona, pergiRef, pemilih = null, kepala = tanpaKepala }) => {
  const kotorRef = useRef(false);
  const kemRef = useRef(null);
  const daftarRef = useRef(null);
  const gulirRef = useRef(0);
  const [tempel, setTempel] = useState(false);
  const [rincian, setRincian] = useState(null);
  const [cari, setCari] = useState('');
  const [saringan, setSaringan] = useState('semua');
  const [muridId, setMuridId] = useState(null);
  const [buka, setBuka] = useState(false);

  // Roster disimpan sebentar (segarBaca): pindah bolak-balik antar kelas tidak meminta delapan kategori lagi. Yang
  // ditulisi sesudah diambil dibuang saat kelasnya dibuka.
  const klien = useQueryClient();
  const kelompok = (kunci) => (kunci[3].startsWith('TUGAS') ? 'tugas' : 'sesi');
  useState(() => buangBasi(klien, ['guru-nilai-roster', userId, offeringId], kelompok));
  // Fokus atau sambungan kembali: tidak selagi ada isian, dan tidak untuk kategori yang belum dikenal server (400).
  const segarLagi = (q) => !kotorRef.current && q.state.error?.response?.status !== 400;
  const kueri = useQueries({
    queries: SEMUA_KATEGORI.map(([kategori]) => {
      const queryKey = ['guru-nilai-roster', userId, offeringId, kategori];
      return {
        queryKey,
        queryFn: () => api.rosterNilai({ offering_id: offeringId, kategori }, { sesiMasihSama: rekamSesi() }),
        ...opsiSegar(kelompok(queryKey)),
        // Kategori yang belum dikenal server (400) tidak diminta lagi tiap kelas ini dibuka.
        retryOnMount: klien?.getQueryState(queryKey)?.error?.response?.status !== 400,
        retry: ulangiMuat,
        refetchOnWindowFocus: segarLagi,
        refetchOnReconnect: segarLagi,
      };
    }),
  });
  // Akses dicabut atau kelasnya hilang: data murid yang sudah dimuat dilepas.
  const dicabut = kueri.find((q) => q.isError && aksesHilang(q.error));
  const muatan = SEMUA_KATEGORI
    .map(([kategori], i) => ({ kategori, jawaban: kueri[i].data, versi: kueri[i].dataUpdatedAt }))
    .filter((m) => m.jawaban);
  const wajibLengkap = !dicabut && kueri.slice(0, WAJIB).every((q) => q.data);
  const { kolom, baris, terkunci } = gabungRoster(wajibLengkap ? muatan : []);

  const muatUlang = (kolomId) => {
    const kategori = new Set(kolom.filter((k) => kolomId.includes(k.id)).map((k) => k.kategori));
    return Promise.all(SEMUA_KATEGORI.map(([k], i) => (kategori.has(k) ? kueri[i].refetch() : null)));
  };
  const isian = useIsianMatriks({
    kolom,
    baris,
    kirim: (kolomId, kiriman, konfig) => api.simpanKolomNilai(badanKolom(kolom.find((k) => k.id === kolomId).writeTarget, kolomId, kiriman), konfig),
    muatUlang,
    kotorRef,
  });
  // Pilihan kelas ada di halaman: pindahnya tetap lewat penahan isian milik kelas ini. Dilepas bersama komponennya,
  // supaya tombol halaman tidak memanggil penahan yang sudah tidak terpasang.
  useEffect(() => {
    pergiRef.current = isian.tahan.pergi;
    return () => { pergiRef.current = null; };
  });

  const hariIni = hariIniDiZona(zona);
  const konteks = { hariIni, zona, semesterTerkunci: terkunci };
  const ringkas = new Map(baris.map((m) => [m.siswa_id, ringkasMurid(kolom, (id) => isian.sel(id, m.siswa_id), konteks)]));
  const kata = cari.trim().toLowerCase();
  const lolos = (s) => baris.filter((m) => (!kata || m.nama.toLowerCase().includes(kata))
    && (s === 'semua' || ringkas.get(m.siswa_id)[s] > 0));
  const tampil = lolos(saringan);
  const nomor = Math.max(0, baris.findIndex((m) => m.siswa_id === muridId));
  const murid = baris[nomor];
  const metaKelas = muatan[0]?.jawaban?.meta;
  const judulKelas = [metaKelas?.kelas, metaKelas?.mata_pelajaran].filter(Boolean).join(' · ');

  // Murid yang sedang dibuka tetap terlihat di daftar; jendela tidak ikut tergulir.
  useEffect(() => {
    const daftar = daftarRef.current;
    const butir = daftar?.querySelector('[aria-current="true"]')?.parentNode;
    if (!butir) return;
    if (butir.offsetTop < daftar.scrollTop) daftar.scrollTop = butir.offsetTop;
    else if (butir.offsetTop + butir.offsetHeight > daftar.scrollTop + daftar.clientHeight) {
      daftar.scrollTop = butir.offsetTop + butir.offsetHeight - daftar.clientHeight;
    }
  }, [murid?.siswa_id]);

  // Layar sempit: daftar dulu, lalu halaman murid. Tombol "Daftar murid" hanya tampil di sana.
  const bukaMurid = (id) => {
    gulirRef.current = window.scrollY;
    setMuridId(id);
    setBuka(true);
    requestAnimationFrame(() => { if (kemRef.current?.offsetParent) window.scrollTo(0, 0); });
  };
  const keDaftar = () => {
    setBuka(false);
    requestAnimationFrame(() => window.scrollTo(0, gulirRef.current));
  };
  const saring = (s) => {
    setSaringan(s);
    const hasil = lolos(s);
    if (!kemRef.current?.offsetParent && hasil.length && !hasil.includes(murid)) setMuridId(hasil[0].siswa_id);
  };

  const bisaTempel = wajibLengkap && !terkunci && kolom.length > 0 && baris.length > 0;
  const atas = kepala({
    tempel: bisaTempel && (
      <button type="button" className="btn-s" disabled={isian.mengirim} onClick={() => setTempel(true)}>Tempel dari Excel</button>
    ),
    sesudahUnduh: () => { if (isian.kotor) isian.umumkan('Nilai yang belum disimpan tidak ikut di PDF.'); },
  });
  const rangka = (isi) => (
    <>
      {atas}
      {isi}
      <SimpanNilai isian={isian} />
    </>
  );

  if (!wajibLengkap) {
    const gagal = dicabut ?? kueri.slice(0, WAJIB).find((q) => q.isError && !q.data);
    if (!gagal) return rangka(<>{pemilih}<Memuat tinggi={[44, 320]} /></>);
    const galat = uraiGalatNilai(gagal.error);
    return rangka(
      <>
        {pemilih}
        {galat.jenis === 'belum_ada'
          ? <div className="gp-note mute" role="status"><p>{galat.pesan}</p></div>
          : (
            <GalatKp
              judul="Nilai belum bisa dimuat" pesan={pesanLayar(galat)}
              onUlang={() => kueri.forEach((q) => { if (q.isError) q.refetch(); })}
            />
          )}
      </>,
    );
  }

  const tambahan = kueri.slice(WAJIB);
  const serverLama = tambahan.some((q) => q.isError && q.error?.response?.status === 400);
  const catatan = (
    <>
      {terkunci && <div className="gp-note mute" role="status"><p>Semester sudah dikunci: nilai hanya bisa dibaca.</p></div>}
      {kueri.some((q) => q.isError && q.data) && (
        <div className="kx-er" role="alert">Sebagian nilai belum bisa dimuat ulang. Angka yang tampil mungkin bukan yang terbaru.</div>
      )}
      {tambahan.some((q) => q.isError && !q.data && q.error?.response?.status !== 400) && (
        <div className="kx-er" role="alert">
          <span>Tugas proyek atau susulan belum bisa dimuat.</span>
          <button type="button" className="btn-t" onClick={() => tambahan.forEach((q) => { if (q.isError) q.refetch(); })}>Coba lagi</button>
        </div>
      )}
      {serverLama && <div className="gp-note mute" role="note"><p>{KETERANGAN_TANPA_TAMBAHAN}</p></div>}
    </>
  );

  if (kolom.length === 0 || baris.length === 0) {
    return rangka(
      <>
        {catatan}
        <div className="nl-kls">{pemilih}</div>
        {kolom.length === 0
          ? (
            <Kosong judul="Belum ada penilaian di kelas ini" pesan="Nilai bisa diisi sesudah tugas diterbitkan atau penilaian dibuat.">
              <span className="nl-dua">
                <button type="button" className="btn-s" onClick={() => isian.tahan.pergi(RUTE_TUGAS)}>Buka menu Tugas</button>
                <button type="button" className="btn-s" onClick={() => isian.tahan.pergi(`${RUTE_PENILAIAN}?tab=langsung`)}>Buka menu Penilaian</button>
              </span>
            </Kosong>
          )
          : <Kosong judul="Belum ada murid" pesan="Daftar murid kelas ini kosong." />}
      </>,
    );
  }

  const kolomRincian = kolom.find((k) => k.id === rincian);
  // Kolom awal tempelan: penilaian pertama yang masih punya isian kosong.
  const mulaiTempel = (kolom.find((k) => baris.some((m) => {
    const sel = isian.sel(k.id, m.siswa_id);
    return jenisSel(k, sel, terkunci) === 'isian' && sel.teks === '' && sudahLewat(k, hariIni, zona);
  })) ?? kolom[0]).id;

  return rangka(
    <>
      {catatan}
      <div className={`nl-2p${buka ? ' buka' : ''}`}>
        <section className="kt nl-kiri" aria-label="Daftar murid">
          {pemilih}
          <label className="kq">
            <IkonGuru nama="search" s={16} w={2} />
            <input className="inp" type="search" placeholder="Cari nama murid" aria-label="Cari nama murid" value={cari} onChange={(e) => setCari(e.target.value)} />
          </label>
          <div className="kx-seg nl-saring" role="group" aria-label="Saring murid">
            {SARINGAN.map(([nilai, label]) => (
              <button type="button" key={nilai} aria-pressed={saringan === nilai} onClick={() => saring(nilai)}>{label}</button>
            ))}
          </div>
          <ul className="nl-daf" ref={daftarRef}>
            {tampil.map((m) => {
              const r = ringkas.get(m.siswa_id);
              return (
                <li key={m.siswa_id}>
                  <button type="button" aria-current={m === murid} onClick={() => bukaMurid(m.siswa_id)}>
                    <b>{m.nama}</b>
                    {saringan === 'bawah'
                      ? <span className="krg">{`${r.bawah} di bawah`}</span>
                      : <span className={r.kosong ? 'ada' : ''}>{r.kosong ? `${r.kosong} kosong` : 'Lengkap'}</span>}
                  </button>
                </li>
              );
            })}
            {tampil.length === 0 && (
              <li className="nl-nihil">
                {(kata && 'Tidak ada murid dengan nama itu.') || (saringan === 'kosong' ? 'Tidak ada lagi nilai yang kosong.' : 'Tidak ada murid di bawah KKTP.')}
              </li>
            )}
          </ul>
        </section>
        <LembarMurid
          kemRef={kemRef} kolom={kolom} murid={murid} nomor={nomor} jumlah={baris.length} judulKelas={judulKelas}
          rata={ringkas.get(murid.siswa_id).rata} isian={isian} konteks={konteks}
          onDaftar={keDaftar} onGeser={(langkah) => setMuridId(baris[nomor + langkah].siswa_id)} onRincian={setRincian}
          kosong={kategoriKosong(kolom, terkunci)}
          onBuka={(kategori) => isian.tahan.pergi(kategori === 'TUGAS_HARIAN'
            ? RUTE_TUGAS : `${RUTE_PENILAIAN_BUAT}?jenis=${kategori}&kelas=${encodeURIComponent(offeringId)}`)}
        />
      </div>
      {kolomRincian && (
        <DialogRincian
          kolom={kolomRincian} baris={baris} isian={isian} zona={zona} semesterTerkunci={terkunci} judulKelas={judulKelas}
          onTutup={() => setRincian(null)}
          onLembar={() => {
            setRincian(null);
            isian.tahan.pergi(`${RUTE_PENILAIAN_ISI}?${kolomRincian.tugas ? 'tugas' : 'id'}=${encodeURIComponent(kolomRincian.id)}`);
          }}
        />
      )}
      {tempel && (
        <DialogTempel
          kolom={kolom} baris={baris} sekarang={isian.sel} mulaiAwal={mulaiTempel} judulKelas={judulKelas} onTutup={() => setTempel(false)}
          onTerapkan={(isi) => {
            isi.forEach((s) => isian.ubah(s.kolomId, s.muridId, String(s.baru)));
            isian.umumkan('Nilai sudah dimasukkan. Periksa, lalu tekan Simpan nilai.');
            setTempel(false);
          }}
        />
      )}
    </>,
  );
};

KelasNilai.propTypes = {
  api: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  offeringId: PropTypes.string.isRequired,
  zona: PropTypes.string,
  pergiRef: PropTypes.shape({ current: PropTypes.func }).isRequired,
  pemilih: PropTypes.node,
  kepala: PropTypes.func,
};

export default KelasNilai;
