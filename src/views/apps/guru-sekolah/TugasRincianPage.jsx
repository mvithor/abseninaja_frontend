// Rincian satu tugas kelas (?id=): isi di kiri, pengumpulan dengan kotak nilai di kanan; arsip, hapus draf, salin, dan
// pemakaian di LAD. Permintaan: rincian, roster-pengumpulan bila sudah terbit (kontrak 10.7: rincian memotong
// pengumpulan di 50), dan daftar tugas untuk mengenali kelas lain dari tugas yang sama.
import { useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import HalamanPenilaian, { Kosong, Memuat } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import TagGuru from 'src/apps/guru-sekolah/desain/TagGuru';
import { buatApiPenilaian } from 'src/apps/guru-sekolah/penilaian-bersama/apiPenilaian';
import { aksesHilang, ulangiMuat, uraiGalatNilai } from 'src/apps/guru-sekolah/penilaian-bersama/galatPenilaian';
import DialogPemakaian from 'src/apps/guru-sekolah/penilaian-bersama/DialogPemakaian';
import { asalBatas, batasBerlaku } from 'src/apps/guru-sekolah/desain/batasKktp';
import BerkasGuru from 'src/apps/guru-sekolah/tugas/BerkasGuru';
import DaftarPengumpulan from 'src/apps/guru-sekolah/tugas/DaftarPengumpulan';
import KepalaTugas from 'src/apps/guru-sekolah/tugas/KepalaTugas';
import MenuLainnya from 'src/apps/guru-sekolah/tugas/MenuLainnya';
import PilihKelasTugas from 'src/apps/guru-sekolah/tugas/PilihKelasTugas';
import useSemuaTugas from 'src/apps/guru-sekolah/tugas/useSemuaTugas';
import {
  barisUtama, gabungTugas, grupDari, hariTanggal, perluBaris, sisaHari, teksSisa,
} from 'src/apps/guru-sekolah/tugas/kelompokTugas';
import {
  JENIS_SOAL, KATEGORI_TUGAS, labelDari, MODE_PENGUMPULAN, SIFAT_TUGAS, STATUS_TUGAS, tanggalDiZona,
} from 'src/apps/guru-sekolah/tugas/aturanTugas';
import 'src/apps/guru-sekolah/tugas/tugas.css';
import { tanggalPanjang } from 'src/apps/guru-sekolah/dasbor/ringkasDasbor';
import { hariIniDiZona } from 'src/apps/agenda-akademik/aturanAgenda';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import { rekamSesi } from 'src/utils/cacheSesi';
import { mintaPindah } from 'src/utils/penjagaPindah';
import { RUTE_TUGAS, RUTE_TUGAS_FORM, RUTE_TUGAS_NILAI, RUTE_TUGAS_RINCIAN } from 'src/theme/admin/rute';

const alamatRincian = (id) => `${RUTE_TUGAS_RINCIAN}?id=${encodeURIComponent(id)}`;
const alamatForm = (kunci, id) => `${RUTE_TUGAS_FORM}?${kunci}=${encodeURIComponent(id)}`;

const TugasRincianPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const zona = useSchoolTimezone();
  const navigate = useNavigate();
  const { state: kiriman } = useLocation();
  const id = useSearchParams()[0].get('id');
  const api = useMemo(() => buatApiPenilaian(axiosInstance), []);
  const klien = useQueryClient();
  const [tanya, setTanya] = useState(null);
  const [pakai, setPakai] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState(null);
  const [fokus, setFokus] = useState(kiriman?.fokusNilai ? 1 : 0);

  const rincian = useQuery({
    queryKey: ['guru-tugas-rincian', userId, id], queryFn: () => api.rincianTugas(id), enabled: Boolean(id), gcTime: 0, retry: ulangiMuat,
  });
  const t = aksesHilang(rincian.error) ? null : rincian.data;
  // Kelas lain dari tugas yang sama. Selagi daftar belum ada, tugas ini berdiri sendiri.
  const semua = useSemuaTugas(api, userId, Boolean(id));
  // Sesudah simpan nilai hanya rincian yang dimuat ulang: hitungannya menimpa baris daftar kelas yang pernah dibuka.
  const [metrik, setMetrik] = useState({});
  if (t?.metrics && metrik[t.id] !== t.metrics) setMetrik({ ...metrik, [t.id]: t.metrics });
  const grup = semua.data ? grupDari(gabungTugas(semua.data.map((b) => (metrik[b.id] ? { ...b, metrics: metrik[b.id] } : b))), id) : null;
  const hariIni = hariIniDiZona(zona);

  const kelas = t ? `${t.jadwal?.mapel ?? ''} ${t.jadwal?.kelas ?? ''}`.trim() : '';
  const terkunci = Boolean(t?.semester_terkunci);
  const dinilai = (t?.metrics?.submissions_graded ?? 0) > 0;
  const terbit = t?.status === 'PUBLISHED';
  const bolehUbah = terbit && !terkunci && !dinilai;
  const status = t ? STATUS_TUGAS[t.status] ?? { teks: t.status, nada: null } : null;
  const kertas = t?.submission_mode === 'TEXT';
  const perlu = !terbit ? 0 : grup ? grup.perlu : perluBaris(t);
  const dari = kiriman?.dari ?? RUTE_TUGAS;

  // Penahan isian nilai tidak menangkap `navigate()`: pindah dari tombol halaman ini selalu lewat `mintaPindah`.
  const pindahKe = (tujuan, opsi) => mintaPindah(() => navigate(tujuan, opsi));
  const gantiKelas = (ke) => {
    setPesan(null);
    navigate(alamatRincian(ke), { replace: true, state: { dari } });
  };
  // Kelas yang dibuka bila masih menunggu; bila tidak, kelas lain dari tugas ini.
  const beriNilai = () => {
    const sasaran = grup && perluBaris(t) === 0 ? barisUtama(grup).id : id;
    if (!kertas) pindahKe(`${RUTE_TUGAS_NILAI}?tugas=${encodeURIComponent(sasaran)}`, { state: { dari, asal: 'rinci' } });
    else if (sasaran === id) setFokus((n) => n + 1);
    else {
      mintaPindah(() => {
        navigate(alamatRincian(sasaran), { replace: true, state: { dari, fokusNilai: true } });
        setFokus((n) => n + 1);
      });
    }
  };

  const jalankan = async () => {
    const aksi = tanya;
    setSibuk(true);
    setPesan(null);
    const masihSah = rekamSesi();
    try {
      await (aksi === 'hapus' ? api.hapusTugas(id, { sesiMasihSama: masihSah }) : api.arsipkanTugas(id, { sesiMasihSama: masihSah }));
      if (!masihSah()) return;
      klien.invalidateQueries({ queryKey: ['guru-tugas', userId] });
      if (aksi === 'hapus') {
        // Kueri rincian tidak dibuang di sini: halamannya masih terpasang, sehingga draf yang sudah dihapus dimuat lagi (404).
        // `gcTime: 0` membuangnya saat halaman dilepas.
        navigate(RUTE_TUGAS, { replace: true, state: { pesan: 'Draf dihapus.' } });
        return;
      }
      setPesan({ jenis: 'info', teks: 'Tugas diarsipkan.' });
      await rincian.refetch();
    } catch (e) {
      if (!masihSah()) return;
      setPesan({ jenis: 'galat', teks: uraiGalatNilai(e).pesan });
      await rincian.refetch();
    } finally {
      setSibuk(false);
      setTanya(null);
    }
  };

  const fakta = t ? [
    ['Batas pengumpulan', t.due_at ? tanggalPanjang(tanggalDiZona(t.due_at, zona)) : 'Tanpa batas'],
    ['Pengumpulan', labelDari(MODE_PENGUMPULAN, t.submission_mode)],
    ['Terlambat', t.allow_late && t.late_until ? `Diterima sampai ${tanggalPanjang(tanggalDiZona(t.late_until, zona))}` : 'Tidak diterima'],
    ['Nilai maksimal', t.max_score ?? 100],
    ['Batas tuntas (KKTP)', asalBatas(t) || batasBerlaku(t)],
    ['Sifat', t.metadata?.jenis_tugas ? labelDari(SIFAT_TUGAS, t.metadata.jenis_tugas) : null],
    ['Jenis soal', t.jenis_soal ? labelDari(JENIS_SOAL, t.jenis_soal) : null],
  ].filter(([, v]) => v !== null) : [];

  const sisa = t ? sisaHari(t.due_at, hariIni, zona) : null;
  const sub = t ? [
    t.jadwal?.mapel,
    labelDari(KATEGORI_TUGAS, t.kategori_tugas),
    t.due_at ? `batas ${hariTanggal(t.due_at, zona)}` : 'tanpa batas',
    terbit ? teksSisa(sisa).toLowerCase() : '',
  ].filter(Boolean).join(' · ') : '';

  let aksi = null;
  if (t) {
    aksi = (
      <>
        {terbit && !terkunci && perlu > 0 && <button type="button" className="btn-p" onClick={beriNilai}>{`Beri nilai (${perlu})`}</button>}
        {!terkunci && (
          <MenuLainnya>
            {t.status === 'DRAFT' && (
              <>
                <button type="button" onClick={() => pindahKe(alamatForm('id', t.id))}>Lanjutkan draf</button>
                <button type="button" onClick={() => setTanya('hapus')}>Hapus draf</button>
              </>
            )}
            {terbit && (
              <button type="button" disabled={!bolehUbah} onClick={() => pindahKe(alamatForm('id', t.id))}>
                Ubah tugas
                {dinilai && <small>Sudah ada nilai di kelas ini</small>}
              </button>
            )}
            {t.status !== 'DRAFT' && <button type="button" onClick={() => pindahKe(alamatForm('salin', t.id))}>Salin ke tugas baru</button>}
            {terbit && t.offering_id && <button type="button" onClick={() => setPakai(true)}>Pemakaian di LAD</button>}
            {terbit && (
              <button type="button" disabled={!bolehUbah} onClick={() => mintaPindah(() => setTanya('arsip'))}>
                Arsipkan
                {dinilai && <small>Sudah ada nilai di kelas ini</small>}
              </button>
            )}
          </MenuLainnya>
        )}
      </>
    );
  }

  const pilihanKelas = grup && grup.baris.length > 1
    ? (bilaBersih) => <PilihKelasTugas baris={grup.baris} id={id} onPilih={(ke) => bilaBersih(() => gantiKelas(ke))} />
    : null;

  let isi;
  if (!id) isi = <Kosong judul="Tugas tidak dipilih" pesan="Buka tugas dari daftar." />;
  else if (rincian.isError && !t) isi = <GalatKp judul="Tugas belum bisa dimuat" pesan={uraiGalatNilai(rincian.error).pesan} onUlang={() => rincian.refetch()} />;
  else if (!t) isi = <Memuat tinggi={[200, 160]} />;
  else {
    isi = (
      <>
        {terkunci && <div className="gp-note mute" role="status"><p>Semester sudah dikunci: tugas hanya dapat dilihat.</p></div>}
        <div className="tg-2k">
          <aside className="kt tg-ring" aria-labelledby="tg-isi">
            <h2 id="tg-isi">Isi tugas</h2>
            {t.instruksi && <p className="tg-ins">{t.instruksi}</p>}
            <BerkasGuru lampiran={t.lampiran ?? []} />
            <dl className="tg-fakta">
              {fakta.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          </aside>
          <section className="kt tg-nil" aria-label="Pengumpulan murid">
            {t.status === 'DRAFT' ? (
              <>
                <div className="tg-nil-h">{pilihanKelas ? pilihanKelas((lanjut) => lanjut()) : <h2>{t.jadwal?.kelas}</h2>}</div>
                <p className="tg-ket">{`Draf: murid belum melihat tugas ini. Sasaran: ${t.is_targeted ? 'murid tertentu' : 'satu kelas'}.`}</p>
              </>
            ) : (
              <DaftarPengumpulan
                key={t.id} api={api} userId={userId} tugasId={t.id} kertas={kertas} sasaranMurid={Boolean(t.is_targeted)} kkm={batasBerlaku(t)}
                zona={zona} kelas={t.jadwal?.kelas ?? ''} pilihanKelas={pilihanKelas} fokus={fokus}
                onBuka={(siswaId) => navigate(`${RUTE_TUGAS_NILAI}?tugas=${encodeURIComponent(t.id)}&siswa=${encodeURIComponent(siswaId)}`, { state: { dari, asal: 'rinci' } })}
              />
            )}
          </section>
        </div>
      </>
    );
  }

  return (
    <HalamanPenilaian judul="Rincian tugas" keterangan="Pengumpulan tugas per murid">
      <div className="tgx">
        <KepalaTugas
          judul={t?.judul ?? 'Rincian tugas'} sub={sub} aksi={aksi} kembali={{ ke: dari, teks: 'Daftar tugas' }}
          tag={status && <TagGuru nada={status.nada} teks={status.teks} />}
        />
        {kiriman?.pesan && !pesan && <div className="gp-note strong" role="status"><p>{kiriman.pesan}</p></div>}
        {pesan?.jenis === 'galat' && <div className="kx-er" role="alert">{pesan.teks}</div>}
        {pesan?.jenis === 'info' && <div className="gp-note strong" role="status"><p>{pesan.teks}</p></div>}
        {isi}
      </div>
      <DialogLaporan
        buka={Boolean(tanya)} onTutup={() => setTanya(null)}
        judul={tanya === 'hapus' ? 'Hapus draf?' : 'Arsipkan tugas?'}
        keterangan={tanya === 'hapus' ? 'Draf beserta lampirannya dihapus dan tidak dapat dikembalikan.' : 'Tugas yang diarsipkan tidak dapat diubah atau diterbitkan lagi.'}
        kaki={(
          <>
            <button type="button" className="btn-s" disabled={sibuk} onClick={() => setTanya(null)}>Batal</button>
            <button type="button" className="btn-p" disabled={sibuk} onClick={jalankan}>{tanya === 'hapus' ? 'Hapus' : 'Arsipkan'}</button>
          </>
        )}
      />
      {t?.offering_id && (
        <DialogPemakaian
          buka={pakai} api={api} userId={userId} offeringId={t.offering_id} asal="TUGAS_MAPEL" asalRef={t.id} kelas={kelas}
          onTutup={() => setPakai(false)} // Tautan TP mengubah batas yang berlaku: rinciannya dibaca lagi.
          onSelesai={() => { setPesan({ jenis: 'info', teks: 'Pemakaian di LAD tersimpan.' }); rincian.refetch(); }}
        />
      )}
    </HalamanPenilaian>
  );
};

export default TugasRincianPage;
