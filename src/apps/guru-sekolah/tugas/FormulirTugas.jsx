// Formulir tugas: baru (satu atau beberapa kelas), ubah draf, dan ubah tugas terbit (hanya bidang yang masih boleh).
// Isian hanya di memori; meninggalkan halaman dengan isian yang belum dikirim dimintai konfirmasi.
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { IconPaperclip } from '@tabler/icons-react';
import TombolTanggal from 'src/components/forms/pemilih/TombolTanggal';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import BilahSimpan from 'src/apps/guru-sekolah/desain/BilahSimpan';
import PilihKelas from 'src/apps/guru-sekolah/desain/PilihKelas';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import useTahanPergi from 'src/apps/guru-sekolah/isi-absensi/useTahanPergi';
import { rekamSesi } from 'src/utils/cacheSesi';
import { kirimUnggah } from 'src/utils/unggah';
import { formatUkuranBerkas } from 'src/utils/berkas';
import PemakaianPenilaian from '../penilaian-bersama/PemakaianPenilaian';
import DialogTinggalkan from '../penilaian-bersama/DialogTinggalkan';
import usePilihanTp from '../penilaian-bersama/usePilihanTp';
import { PEMAKAIAN_AWAL, pemakaianLengkap } from '../penilaian-bersama/aturanPemakaian.js';
import { jalurLampiran } from '../penilaian-bersama/apiPenilaian.js';
import { uraiGalatNilai } from '../penilaian-bersama/galatPenilaian.js';
import {
  badanIsi, badanUbah, badanBuat, JENIS_SOAL, KATEGORI_TUGAS, MODE_PENGUMPULAN, periksaTugas, sasaranAkhir, SIFAT_TUGAS,
  wajibMuridTertentu, labelDari,
} from './aturanTugas.js';
import { tanggalPanjang } from '../dasbor/ringkasDasbor.js';
import { gabungPilihan, periksaBerkas, TIPE_DITERIMA } from './aturanBerkas.js';
import {
  keadaanKelas, keteranganBerkas, kirimSatuKelas, kirimSemua, kunciBaru, perluDilihat,
} from './kirimKelas.js';
import BerkasGuru from './BerkasGuru';
import PilihMurid from './PilihMurid';
import HasilKirim from './HasilKirim';

const unggah = (tugasId, berkas) => {
  const data = new FormData();
  berkas.forEach((b) => data.append('files', b));
  return kirimUnggah({ metode: 'post', url: jalurLampiran(tugasId), data });
};

const Bidang = ({ label, galat, ket, children, penuh = false, kelas = '' }) => (
  <div className={`tg-fld${penuh ? ' penuh' : ''} ${kelas}`.trim()}>
    <label><span>{label}</span>{children}</label>
    {ket && <small>{ket}</small>}
    {galat && <small className="tg-galat" role="alert">{galat}</small>}
  </div>
);
Bidang.propTypes = {
  label: PropTypes.string.isRequired, galat: PropTypes.string, ket: PropTypes.string, children: PropTypes.node.isRequired,
  penuh: PropTypes.bool, kelas: PropTypes.string,
};

// Isian yang pemicunya sendiri sebuah tombol: label di luar, supaya ketukan pada label tidak membuka apa pun.
const Kelompok = ({ label, galat, ket, children }) => (
  <div className="tg-fld penuh">
    <span>{label}</span>
    {children}
    {ket && <small>{ket}</small>}
    {galat && <small className="tg-galat" role="alert">{galat}</small>}
  </div>
);
Kelompok.propTypes = { label: PropTypes.string.isRequired, galat: PropTypes.string, ket: PropTypes.string, children: PropTypes.node.isRequired };

/** Tombol berderet (rancangan .tg-fseg). */
const Pilihan = ({ nilai, onUbah, daftar, label, mati = false, kolom = 2 }) => (
  <div className={`kx-seg tg-fseg k${kolom}`} role="group" aria-label={label}>
    {daftar.map(([k, teks]) => (
      <button key={k} type="button" aria-pressed={nilai === k} disabled={mati} onClick={() => onUbah(k)}>{teks}</button>
    ))}
  </div>
);
Pilihan.propTypes = {
  nilai: PropTypes.string.isRequired, onUbah: PropTypes.func.isRequired, daftar: PropTypes.array.isRequired,
  label: PropTypes.string.isRequired, mati: PropTypes.bool, kolom: PropTypes.number,
};

const Tarik = ({ id, label, nilai, daftar, onUbah, mati = false, kosong = 'Tidak ditentukan' }) => (
  <Dropdown
    id={id} label={label} teks={daftar.find(([k]) => k === nilai)?.[1] ?? kosong} nonaktif={mati} abaikanPilihUlang
    opsi={daftar.map(([k, teks]) => ({ nilai: k, teks, dipilih: k === nilai }))} onPilih={onUbah}
  />
);
Tarik.propTypes = {
  id: PropTypes.string.isRequired, label: PropTypes.string.isRequired, nilai: PropTypes.string.isRequired,
  daftar: PropTypes.array.isRequired, onUbah: PropTypes.func.isRequired, mati: PropTypes.bool, kosong: PropTypes.string,
};

const FormulirTugas = ({
  api, userId, hariIni, awal, mode, tugas = null, kelasList = [], mapelAwal = '', lampiranAsal = false, kembali = '', onSelesai,
}) => {
  const terbit = mode === 'terbit';
  const baru = mode === 'baru';
  const klien = useQueryClient();
  const [isian, setIsian] = useState(awal);
  const [mapel, setMapel] = useState(() => kelasList.find((k) => k.offeringId === awal.offeringIds[0])?.mapelId
    ?? (mapelAwal || (kelasList[0]?.mapelId ?? '')));
  const [berkas, setBerkas] = useState([]);
  const [kembar, setKembar] = useState([]); // nama berkas pilihan terakhir yang sudah ada di daftar
  const [lampiranLama, setLampiranLama] = useState(() => tugas?.lampiran ?? []);
  const [pemakaian, setPemakaian] = useState(PEMAKAIAN_AWAL);
  const [diperiksa, setDiperiksa] = useState(null); // aksi terakhir: galat bidang baru ditampilkan sesudah tombol ditekan
  const [daftarKelas, setDaftarKelas] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  const [selesai, setSelesai] = useState(false);
  const [pesan, setPesan] = useState(null);
  const [hapus, setHapus] = useState(null);
  const [tanyaTerbit, setTanyaTerbit] = useState(false);
  const [galatTerbit, setGalatTerbit] = useState('');
  const [upayaTerbit, setUpayaTerbit] = useState(false); // kiriman terakhir adalah terbit yang sudah dikonfirmasi
  const [seret, setSeret] = useState(false);
  const [kunciBuat] = useState(kunciBaru);
  // Kunci pengganti per kelas (hanya sesudah bentrok): kunci kelas lain, yang jawabannya mungkin belum sampai, tidak berubah.
  const kunciKelas = useRef({});
  const bidangDikirim = useRef(new Set());
  const sibukRef = useRef(false);

  const offeringPertama = isian.offeringIds[0];
  const pilihanTp = usePilihanTp(api, userId, terbit ? null : offeringPertama);
  const kotor = !selesai && (berkas.length > 0 || pemakaian !== PEMAKAIAN_AWAL || JSON.stringify(isian) !== JSON.stringify(awal));
  const tahan = useTahanPergi(kotor);

  const sasaran = sasaranAkhir(isian);
  const banyakKelas = baru && sasaran === 'FULL_CLASS';
  // Sesudah satu kelas tersimpan, daftar kelasnya tidak boleh bergeser.
  const kelasTerkunci = Boolean(daftarKelas?.some((k) => k.id));
  const opsiGalat = { hariIni, awal: baru ? null : awal, sudahTerbit: terbit };
  const galat = diperiksa ? periksaTugas(isian, { ...opsiGalat, terbitkan: diperiksa === 'terbit' }) : {};
  const maksLampiran = Number(isian.maksLampiran) || 0;
  const galatBerkas = periksaBerkas(berkas, { sudah: lampiranLama.length, maks: maksLampiran });

  const ubah = (perubahan) => {
    const hasil = { ...isian, ...perubahan };
    // Murid tertentu hanya untuk satu kelas.
    if (sasaranAkhir(hasil) === 'SELECTED' && hasil.offeringIds.length > 1) hasil.offeringIds = hasil.offeringIds.slice(0, 1);
    // Murid dan TP milik kelas pertama; ganti kelas berarti dipilih ulang.
    if (hasil.offeringIds[0] !== isian.offeringIds[0]) {
      hasil.murid = [];
      if (pemakaian.tp.length) setPemakaian({ ...pemakaian, tp: [] });
    }
    setIsian(hasil);
    setPesan(null);
  };

  const namaKelas = (offeringId) => {
    const k = kelasList.find((x) => x.offeringId === offeringId);
    return k ? `${k.mapel} ${k.kelas}` : `${tugas?.jadwal?.mapel ?? ''} ${tugas?.jadwal?.kelas ?? ''}`.trim() || 'Kelas';
  };

  const sesudahKirim = (hasil, terbitkan) => {
    klien.invalidateQueries({ queryKey: ['guru-tugas', userId] });
    if (tugas) klien.removeQueries({ queryKey: ['guru-tugas-rincian', userId, tugas.id] });
    if (!hasil.every((k) => k.selesai)) return;
    setSelesai(true);
    if (hasil.some(perluDilihat)) return;
    const tanpaLad = hasil.some((k) => k.tautan?.status === 'tanpa_kelas');
    const inti = terbitkan ? 'Tugas diterbitkan.' : 'Draf tersimpan.';
    onSelesai(hasil.length === 1 ? hasil[0].id : null, tanpaLad ? `${inti} Kelas yang belum ada di LAD tidak ditautkan.` : inti);
  };

  const simpanTerbit = async () => {
    const data = badanUbah(isian, awal, { sudahTerbit: true, metadata: tugas.metadata });
    if (Object.keys(data).length === 0) {
      setPesan({ jenis: 'info', teks: 'Tidak ada perubahan.' });
      return;
    }
    const masihSah = rekamSesi();
    await api.ubahTugas(tugas.id, data, { sesiMasihSama: masihSah });
    if (!masihSah()) return;
    setSelesai(true);
    klien.invalidateQueries({ queryKey: ['guru-tugas', userId] });
    klien.removeQueries({ queryKey: ['guru-tugas-rincian', userId, tugas.id] });
    onSelesai(tugas.id, 'Perubahan tersimpan.');
  };

  const kirim = async (terbitkan) => {
    if (sibukRef.current) return;
    setDiperiksa(terbitkan ? 'terbit' : 'simpan');
    setPesan(null);
    const salah = periksaTugas(isian, { ...opsiGalat, terbitkan });
    if (Object.keys(salah).length > 0 || galatBerkas) {
      setPesan({ jenis: 'galat', teks: 'Periksa isian yang ditandai.' });
      return;
    }
    if (terbitkan && !pemakaianLengkap(pemakaian) && pilihanTp.data?.tersedia) {
      setPesan({ jenis: 'galat', teks: 'Pilih TP yang dinilai, atau pilih Nanti saja.' });
      return;
    }
    sibukRef.current = true;
    setSibuk(true);
    setUpayaTerbit(terbitkan);
    try {
      if (terbit) {
        await simpanTerbit();
        return;
      }
      const masihSah = rekamSesi();
      const daftar = isian.offeringIds.map((id) => {
        const lama = daftarKelas?.find((k) => k.offeringId === id) ?? keadaanKelas(id, tugas?.id ?? null);
        // Draf yang sudah tersimpan masih perlu diterbitkan.
        return terbitkan && lama.status === 'DRAFT' ? { ...lama, selesai: false } : lama;
      });
      setDaftarKelas(daftar);
      const hasil = await kirimSemua(daftar, (keadaan) => kirimSatuKelas({
        api,
        unggah,
        keadaan,
        buat: (off) => badanBuat(isian, off, kunciKelas.current[off] ?? kunciBuat),
        gantiKunci: (off) => { kunciKelas.current[off] = kunciBaru(); },
        ubah: baru ? (off) => ({ offering_id: off, ...badanIsi(isian) }) : () => {
          const data = badanUbah(isian, awal, { metadata: tugas.metadata, dikirim: bidangDikirim.current });
          Object.keys(data).forEach((bidang) => bidangDikirim.current.add(bidang));
          return data;
        },
        berkas,
        terlihat: lampiranLama.map((l) => l.id),
        terbitkan,
        pemakaian,
        konfig: { sesiMasihSama: masihSah },
      }), (kemajuan) => masihSah() && setDaftarKelas(kemajuan));
      if (!masihSah()) return;
      // Terbit ditolak karena lampiran berubah: daftar di formulir mengikuti rincian yang baru dibaca.
      const dibaca = tugas && hasil.find((k) => k.id === tugas.id)?.dibaca;
      if (dibaca) setLampiranLama((d) => d.filter((l) => dibaca.includes(l.id)));
      sesudahKirim(hasil, terbitkan);
    } catch (e) {
      setPesan({ jenis: 'galat', teks: uraiGalatNilai(e).pesan });
    } finally {
      sibukRef.current = false;
      setSibuk(false);
    }
  };

  // Terbit pertama kali lewat jendela konfirmasi beserta pemakaiannya di LAD; hanya percobaan ulang terbit yang langsung
  // dikirim. Draf yang baru tersimpan sebagian belum pernah dikonfirmasi.
  const adaDraf = upayaTerbit && Boolean(daftarKelas?.some((k) => k.id));
  const tekanTerbit = () => {
    if (adaDraf) { kirim(true); return; }
    setDiperiksa('terbit');
    setPesan(null);
    if (Object.keys(periksaTugas(isian, { ...opsiGalat, terbitkan: true })).length > 0 || galatBerkas) {
      setPesan({ jenis: 'galat', teks: 'Periksa isian yang ditandai.' });
      return;
    }
    setGalatTerbit('');
    setTanyaTerbit(true);
  };

  const yakinTerbit = () => {
    if (!pemakaianLengkap(pemakaian) && pilihanTp.data?.tersedia) {
      setGalatTerbit('Pilih TP yang dinilai, atau pilih Nanti saja.');
      return;
    }
    setTanyaTerbit(false);
    kirim(true);
  };

  const tambahBerkas = (dipilih) => {
    const hasil = gabungPilihan(berkas, dipilih);
    setBerkas(hasil.berkas);
    setKembar(hasil.kembar);
    setPesan(null);
  };

  const hapusLampiran = async () => {
    if (sibukRef.current) return;
    sibukRef.current = true;
    const b = hapus;
    setSibuk(true);
    setPesan(null);
    const masihSah = rekamSesi();
    try {
      const tugasId = b.tugasId ?? tugas.id;
      await api.hapusLampiran(tugasId, b.id, { sesiMasihSama: masihSah });
      if (!masihSah()) return;
      setLampiranLama((daftar) => daftar.filter((l) => l.id !== b.id));
      setDaftarKelas((daftar) => daftar?.map((k) => (k.id === tugasId
        ? { ...k, tertinggal: k.tertinggal.filter((l) => l.id !== b.id), ragu: k.ragu.filter((id) => id !== b.id) }
        : k)) ?? null);
      klien.removeQueries({ queryKey: ['guru-tugas-rincian', userId, tugasId] });
    } catch (e) {
      if (masihSah()) setPesan({ jenis: 'galat', teks: uraiGalatNilai(e).pesan });
    } finally {
      sibukRef.current = false;
      setHapus(null);
      setSibuk(false);
    }
  };

  const mapelList = [...new Map(kelasList.map((k) => [k.mapelId, k.mapel]))];
  const kelasMapel = kelasList.filter((k) => k.mapelId === mapel);
  const mati = sibuk || (selesai && !terbit);
  const matiDraf = mati || terbit;
  const wajibMurid = wajibMuridTertentu(isian.kategori);
  const kelasPilihan = kelasMapel.map((k) => ({ id: k.offeringId, teks: k.kelas }));
  const namaKelasPertama = kelasList.find((k) => k.offeringId === offeringPertama)?.kelas ?? tugas?.jadwal?.kelas ?? '';
  const ringkasKelas = isian.offeringIds.length > 3
    ? `${isian.offeringIds.length} kelas`
    : isian.offeringIds.map((id) => kelasList.find((k) => k.offeringId === id)?.kelas ?? tugas?.jadwal?.kelas ?? '').filter(Boolean).join(', ');
  const namaMapel = kelasList.find((k) => k.offeringId === offeringPertama)?.mapel ?? tugas?.jadwal?.mapel ?? '';

  const judulIsi = (
    <>
      <Bidang label="Judul" galat={galat.judul} penuh>
        <input className="inp" maxLength={255} placeholder="Contoh: Latihan aljabar" value={isian.judul} disabled={mati} aria-invalid={Boolean(galat.judul) || undefined} onChange={(e) => ubah({ judul: e.target.value })} />
      </Bidang>
      <Bidang label="Instruksi (opsional)" penuh>
        <textarea className="txa" rows={6} placeholder="Apa yang harus dikerjakan murid" value={isian.instruksi} disabled={mati} onChange={(e) => ubah({ instruksi: e.target.value })} />
      </Bidang>
    </>
  );

  const waktu = (
    <Bidang label="Batas pengumpulan" galat={galat.tenggat}>
      <TombolTanggal label="Batas pengumpulan" min={hariIni} nilai={isian.tenggat} disabled={mati} aria-invalid={Boolean(galat.tenggat) || undefined} onChange={(v) => ubah({ tenggat: v })} />
    </Bidang>
  );
  const nilaiMaks = (
    <Bidang label="Nilai maksimal" galat={galat.nilaiMaks} ket="Kosong berarti 100.">
      <input className="inp" inputMode="numeric" maxLength={3} placeholder="100" value={isian.nilaiMaks} disabled={mati} aria-invalid={Boolean(galat.nilaiMaks) || undefined} onChange={(e) => ubah({ nilaiMaks: e.target.value.trim() })} />
    </Bidang>
  );
  const terlambat = (
    <>
      <button
        type="button" role="switch" className={`tg-saklar ${isian.terlambat ? 'sejajar' : 'penuh'}`} aria-checked={isian.terlambat}
        disabled={mati} onClick={() => ubah({ terlambat: !isian.terlambat })}
      >
        <i aria-hidden="true"><b /></i>
        <span>Terima pengumpulan terlambat</span>
      </button>
      {isian.terlambat && (
        <Bidang label="Batas pengumpulan terlambat" galat={galat.batasTerlambat}>
          <TombolTanggal label="Batas pengumpulan terlambat" min={isian.tenggat || hariIni} nilai={isian.batasTerlambat} disabled={mati} aria-invalid={Boolean(galat.batasTerlambat) || undefined} onChange={(v) => ubah({ batasTerlambat: v })} />
        </Bidang>
      )}
    </>
  );

  const lampiranSoal = (
    <div className="tg-fld penuh">
      <span>Lampiran soal (opsional)</span>
      {lampiranAsal && <p className="tg-ket" role="note">Lampiran tugas asal tidak ikut disalin. Pilih lagi berkasnya bila perlu.</p>}
      <BerkasGuru lampiran={lampiranLama} mati={mati} onHapus={tugas ? setHapus : undefined} />
      {berkas.length > 0 && (
        <ul className="tg-berkas">
          {berkas.map((b, i) => (
            <li key={`${b.name}-${b.size}-${b.lastModified}`}>
              <span className="tg-nama"><b>{b.name}</b><small>{`${formatUkuranBerkas(b.size)}, ${keteranganBerkas(b, daftarKelas ?? [])}`}</small></span>
              <span className="tg-tombol"><button type="button" className="bt tolak" disabled={mati} onClick={() => { setBerkas(berkas.filter((_, j) => j !== i)); setKembar([]); }}>Batal</button></span>
            </li>
          ))}
        </ul>
      )}
      <label
        className={`tg-drop${seret ? ' seret' : ''}`}
        onDragOver={(e) => { e.preventDefault(); if (!mati) setSeret(true); }}
        onDragLeave={() => setSeret(false)}
        onDrop={(e) => {
          e.preventDefault();
          setSeret(false);
          if (!mati) tambahBerkas([...(e.dataTransfer?.files ?? [])]);
        }}
      >
        <IconPaperclip size={20} stroke={1.8} aria-hidden="true" />
        <span><b>Pilih berkas</b> atau seret ke sini</span>
        <small>PDF, JPEG, PNG, atau HEIC, paling besar 9,5 MiB per berkas.</small>
        <input
          className="vh" type="file" multiple accept={TIPE_DITERIMA} disabled={mati}
          onChange={(e) => {
            tambahBerkas([...e.target.files]);
            e.target.value = '';
          }}
        />
      </label>
      {kembar.length > 0 && <p className="tg-ket" role="status">{`${kembar.join(', ')} sudah ada di daftar pilihan, jadi tidak ditambahkan lagi. Untuk menggantinya, tekan Batal pada berkas itu lalu pilih lagi.`}</p>}
      {galatBerkas && <p className="tg-galat" role="alert">{galatBerkas}</p>}
    </div>
  );

  return (
    <>
      <div className="tg-2f">
        <div className="tg-form">
          <section className="kt tg-fk">
            <h2>Isi tugas</h2>
            <div className="tg-grid">
              {!terbit && (
                <>
                  <div className="tg-fld">
                    <span>Mata pelajaran</span>
                    <Tarik
                      id="tg-mapel" label="Mata pelajaran" nilai={mapel} daftar={mapelList} mati={mati || kelasTerkunci} kosong="Pilih mata pelajaran"
                      onUbah={(v) => { setMapel(v); ubah({ offeringIds: [] }); }}
                    />
                  </div>
                  <div className="tg-fld">
                    <span>{banyakKelas ? 'Kelas, boleh lebih dari satu' : 'Kelas'}</span>
                    <PilihKelas
                      id="tg-kelas" kelas={kelasPilihan} ganda={banyakKelas} nonaktif={mati || kelasTerkunci} galat={Boolean(galat.kelas)}
                      nilai={banyakKelas ? isian.offeringIds : isian.offeringIds[0] ?? ''}
                      onUbah={(v) => ubah({ offeringIds: banyakKelas ? v : [v] })}
                    />
                    {galat.kelas && <small className="tg-galat" role="alert">{galat.kelas}</small>}
                  </div>
                </>
              )}
              {judulIsi}
              {!terbit && waktu}
              {!terbit && nilaiMaks}
              {!terbit && terlambat}
              {!terbit && lampiranSoal}
              {terbit && lampiranLama.length > 0 && (
                <div className="tg-fld penuh"><span>Lampiran soal</span><BerkasGuru lampiran={lampiranLama} /></div>
              )}
            </div>
          </section>
        </div>

        <div className="tg-form">
          {terbit ? (
            <section className="kt tg-fk">
              <h2>Waktu dan nilai</h2>
              <div className="tg-grid satu">
                {waktu}
                {terlambat}
                {nilaiMaks}
              </div>
            </section>
          ) : (
            <section className="kt tg-fk">
              <h2>Pengaturan</h2>
              <p className="tg-ket">Sudah terisi bawaan, ubah bila perlu.</p>
              <div className="tg-grid satu">
                <Kelompok label="Kategori" ket={wajibMurid ? 'PTS dan PAS di sini berarti susulan: pilih muridnya.' : undefined}>
                  <Pilihan label="Kategori" kolom={4} nilai={isian.kategori} mati={matiDraf || (kelasTerkunci && isian.offeringIds.length > 1)} daftar={KATEGORI_TUGAS} onUbah={(v) => ubah({ kategori: v })} />
                </Kelompok>
                <Kelompok label="Cara mengumpulkan" ket={isian.mode === 'TEXT' ? 'Murid mengumpulkan di luar aplikasi.' : undefined}>
                  <Pilihan label="Cara mengumpulkan" nilai={isian.mode} mati={matiDraf} daftar={MODE_PENGUMPULAN} onUbah={(v) => ubah({ mode: v })} />
                </Kelompok>
                <Kelompok label="Ditujukan untuk">
                  <Pilihan
                    label="Ditujukan untuk" nilai={sasaran} mati={matiDraf || wajibMurid || kelasTerkunci}
                    daftar={[['FULL_CLASS', 'Seluruh kelas'], ['SELECTED', 'Murid tertentu']]} onUbah={(v) => ubah({ sasaran: v })}
                  />
                </Kelompok>
                {sasaran === 'SELECTED' && (
                  <Kelompok
                    label={namaKelasPertama ? `Murid ${namaKelasPertama}` : 'Murid'} galat={galat.murid}
                    ket={namaKelasPertama ? `Murid tertentu hanya untuk satu kelas: ${namaKelasPertama}.` : undefined}
                  >
                    <PilihMurid api={api} userId={userId} offeringId={offeringPertama} kelas={namaKelasPertama} dipilih={isian.murid} mati={mati} galat={Boolean(galat.murid)} onUbah={(murid) => ubah({ murid })} />
                  </Kelompok>
                )}
                <div className="tg-duo penuh">
                  <Bidang label="Batas tuntas (KKTP)" galat={galat.kkm}>
                    <input className="inp" inputMode="numeric" maxLength={3} value={isian.kkm} disabled={matiDraf} aria-invalid={Boolean(galat.kkm) || undefined} onChange={(e) => ubah({ kkm: e.target.value.trim() })} />
                  </Bidang>
                  <Bidang label="Paling banyak lampiran" galat={galat.maksLampiran}>
                    <input className="inp" inputMode="numeric" maxLength={2} value={isian.maksLampiran} disabled={matiDraf} aria-invalid={Boolean(galat.maksLampiran) || undefined} onChange={(e) => ubah({ maksLampiran: e.target.value.trim() })} />
                  </Bidang>
                </div>
                <Kelompok label="Sifat tugas">
                  <Tarik id="tg-sifat" label="Sifat tugas" nilai={isian.sifat} daftar={SIFAT_TUGAS} mati={matiDraf} onUbah={(v) => ubah({ sifat: v })} />
                </Kelompok>
                <Kelompok label="Jenis soal" ket={JENIS_SOAL.find(([k]) => k === isian.jenisSoal)?.[2]}>
                  <Tarik id="tg-soal" label="Jenis soal" nilai={isian.jenisSoal} daftar={[['', 'Tidak ditentukan'], ...JENIS_SOAL.map(([k, l]) => [k, l])]} mati={matiDraf} onUbah={(v) => ubah({ jenisSoal: v })} />
                </Kelompok>
              </div>
            </section>
          )}
        </div>

        {terbit && (
          <section className="kt tg-fk tg-tetap">
            <h2>Tidak bisa diubah</h2>
            <dl className="tg-fakta">
              {[
                ['Mata pelajaran', tugas?.jadwal?.mapel ?? ''],
                ['Kelas', tugas?.jadwal?.kelas ?? ''],
                ['Kategori', labelDari(KATEGORI_TUGAS, isian.kategori)],
                ['Cara mengumpulkan', labelDari(MODE_PENGUMPULAN, isian.mode)],
                ['Ditujukan untuk', isian.sasaran === 'SELECTED' ? 'Murid tertentu' : 'Seluruh kelas'],
              ].filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          </section>
        )}
      </div>

      {daftarKelas && !(selesai && !daftarKelas.some(perluDilihat)) && (
        <HasilKirim
          daftar={daftarKelas} namaKelas={namaKelas} api={api} userId={userId} pemakaian={pemakaian} sibuk={sibuk}
          onTertaut={(offeringId, tautan) => setDaftarKelas((d) => d.map((k) => (k.offeringId === offeringId ? { ...k, tautan } : k)))}
          onHapus={(k, b) => setHapus({ ...b, tugasId: k.id })}
        />
      )}

      {pesan?.jenis === 'galat' && <div className="kx-er" role="alert">{pesan.teks}</div>}
      {pesan?.jenis === 'info' && <div className="gp-note mute" role="status"><p>{pesan.teks}</p></div>}

      <BilahSimpan>
        {!(!terbit && selesai) && kembali && <Link className="btn-t tg-tautbtn" to={kembali}>Batal</Link>}
        {terbit && <button type="button" className="btn-p" disabled={mati} onClick={() => kirim(false)}>{sibuk ? 'Menyimpan...' : 'Simpan perubahan'}</button>}
        {!terbit && !selesai && (
          <>
            <button type="button" className="btn-s" disabled={sibuk} onClick={() => kirim(false)}>Simpan draf</button>
            <button type="button" className="btn-p" disabled={sibuk} onClick={tekanTerbit}>{sibuk ? 'Mengirim...' : adaDraf ? 'Coba terbitkan lagi' : 'Terbitkan'}</button>
          </>
        )}
        {!terbit && selesai && <button type="button" className="btn-p" onClick={() => onSelesai(null, '')}>Ke daftar tugas</button>}
      </BilahSimpan>

      <DialogLaporan
        buka={tanyaTerbit} onTutup={() => setTanyaTerbit(false)} judul="Terbitkan tugas?"
        keterangan={[namaMapel, ringkasKelas, isian.tenggat ? `batas ${tanggalPanjang(isian.tenggat).replace(/ \d{4}$/, '')}` : ''].filter(Boolean).join(' · ')}
        kaki={(
          <>
            <button type="button" className="btn-s" onClick={() => setTanyaTerbit(false)}>Batal</button>
            <button type="button" className="btn-p tg-ya" disabled={sibuk} onClick={yakinTerbit}>Terbitkan</button>
          </>
        )}
      >
        <p className="tg-ket">Murid langsung melihat tugas ini.</p>
        {offeringPertama && (
          <div className="tg-lad">
            <PemakaianPenilaian
              pilihanTp={pilihanTp.data} memuat={pilihanTp.isLoading} galat={pilihanTp.error} onUlang={() => pilihanTp.refetch()}
              nilai={pemakaian} onUbah={(v) => { setPemakaian(v); setGalatTerbit(''); }} mati={mati}
            />
          </div>
        )}
        {galatTerbit && <p className="tg-galat" role="alert">{galatTerbit}</p>}
      </DialogLaporan>

      <DialogLaporan
        buka={Boolean(hapus)} onTutup={() => setHapus(null)} judul="Hapus lampiran?" keterangan="Berkas dihapus dari draf ini."
        kaki={(
          <>
            <button type="button" className="btn-s" disabled={sibuk} onClick={() => setHapus(null)}>Batal</button>
            <button type="button" className="btn-p" disabled={sibuk} onClick={hapusLampiran}>Hapus</button>
          </>
        )}
      />
      <DialogTinggalkan tahan={tahan} />
    </>
  );
};

FormulirTugas.propTypes = {
  api: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  hariIni: PropTypes.string.isRequired,
  awal: PropTypes.object.isRequired,
  mode: PropTypes.oneOf(['baru', 'draf', 'terbit']).isRequired,
  tugas: PropTypes.object,
  kelasList: PropTypes.array,
  mapelAwal: PropTypes.string,
  /** Salinan dari tugas yang punya lampiran: guru diberi tahu lampirannya tidak ikut. */
  lampiranAsal: PropTypes.bool,
  /** Tujuan tombol Batal. */
  kembali: PropTypes.string,
  onSelesai: PropTypes.func.isRequired,
};

export default FormulirTugas;
