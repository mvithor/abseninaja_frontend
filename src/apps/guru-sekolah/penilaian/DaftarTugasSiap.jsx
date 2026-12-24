// Tab "Tugas siap dinilai": tugas terbit yang tenggatnya sudah lewat, urutan server (tenggat terlama dulu). Satu
// permintaan per halaman daftar; hitungan pengumpulan ikut di jawaban, jadi tidak ada permintaan per tugas.
import { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import { RUTE_PENILAIAN_ISI } from 'src/theme/admin/rute';
import { rekamSesi } from 'src/utils/cacheSesi';
import TagGuru from '../desain/TagGuru';
import IkonGuru from '../desain/IkonGuru';
import { Kosong, Memuat } from '../penilaian-bersama/HalamanPenilaian';
import { aksesHilang, uraiGalatNilai, ulangiMuat } from '../penilaian-bersama/galatPenilaian';
import { BATAS_DAFTAR, LABEL_KATEGORI_TUGAS, pesanLayar, STATUS_TUGAS, tanggalTampil } from './aturanSesi';
import useTunda from './useTunda';

const DaftarTugasSiap = ({ api, userId, zona }) => {
  const navigate = useNavigate();
  const [cari, setCari] = useState('');
  const [hanyaBelum, setHanyaBelum] = useState(false);
  const q = useTunda(cari.trim());
  const kueri = useInfiniteQuery({
    queryKey: ['guru-penilaian-tugas', userId, q],
    queryFn: ({ pageParam }) => api.tugasSiapDinilai({ page: pageParam, limit: BATAS_DAFTAR, ...(q ? { q } : {}) }, { sesiMasihSama: rekamSesi() }),
    initialPageParam: 1,
    getNextPageParam: (hal) => (hal?.meta && hal.meta.page * hal.meta.limit < hal.meta.total ? hal.meta.page + 1 : undefined),
    gcTime: 0,
    retry: ulangiMuat,
  });
  const galat = kueri.isError ? uraiGalatNilai(kueri.error) : null;
  const semua = useMemo(() => (kueri.data?.pages ?? []).flatMap((h) => h?.data ?? []), [kueri.data]);
  const baris = hanyaBelum ? semua.filter((t) => t.grading_status !== 'SELESAI') : semua;

  let isi;
  if (galat && (aksesHilang(kueri.error) || !kueri.data)) {
    isi = galat.jenis === 'belum_ada'
      ? <div className="gp-note mute" role="status"><p>{galat.pesan}</p></div>
      : <GalatKp judul="Daftar tugas belum bisa dimuat" pesan={pesanLayar(galat)} onUlang={() => kueri.refetch()} />;
  } else if (!kueri.data) {
    isi = <Memuat />;
  } else if (semua.length === 0) {
    isi = q
      ? <Kosong judul="Tugas tidak ditemukan" pesan="Ubah kata pencarian." />
      : <Kosong judul="Tidak ada tugas yang perlu dinilai" pesan="Tugas muncul di sini sesudah tenggatnya lewat." />;
  } else {
    isi = (
      <section className="kt gr-card">
        {baris.length === 0 && <div className="kx-ok" role="status"><b>Semua sudah selesai</b><span>Tugas yang dimuat sudah dinilai semua.</span></div>}
        <ul className="pn-baris">
          {baris.map((t) => (
            <li key={t.id}>
              <div className="pn-info">
                <b>{t.judul}</b>
                <small>{[t.jadwal?.kelas, t.jadwal?.mata_pelajaran, LABEL_KATEGORI_TUGAS[t.kategori_tugas]].filter(Boolean).join(' · ')}</small>
                <small>{`Tenggat ${tanggalTampil(t.due_at, zona) || '-'}`}</small>
                <small>{`${t.metrics?.submissions_submitted ?? 0} mengumpulkan, ${t.metrics?.submissions_graded ?? 0} sudah dinilai`}</small>
              </div>
              <div className="pn-tindak">
                {STATUS_TUGAS[t.grading_status] && <TagGuru teks={STATUS_TUGAS[t.grading_status]} nada={t.grading_status === 'PERLU_DINILAI' ? 'ms' : null} />}
                <button
                  type="button" className="bt" aria-label={`Isi nilai ${t.judul} ${t.jadwal?.kelas ?? ''}`}
                  onClick={() => navigate(`${RUTE_PENILAIAN_ISI}?tugas=${encodeURIComponent(t.id)}`)}
                >
                  {t.grading_status === 'SELESAI' ? 'Lihat nilai' : 'Beri nilai'}
                </button>
              </div>
            </li>
          ))}
        </ul>
        {galat && <div className="kx-er" role="alert">{`Daftar belum bisa dimuat lagi. ${pesanLayar(galat)}`}</div>}
        {kueri.hasNextPage && (
          <div className="pn-lagi">
            <button type="button" className="btn-s" disabled={kueri.isFetchingNextPage} onClick={() => kueri.fetchNextPage()}>
              {kueri.isFetchingNextPage ? 'Memuat...' : 'Muat lebih banyak'}
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <>
      <div className="gp-tool">
        <label className="pg-q">
          <span className="vh">Cari tugas</span>
          <IkonGuru nama="search" s={18} />
          <input type="search" placeholder="Cari judul tugas" value={cari} autoComplete="off" maxLength={100} onChange={(e) => setCari(e.target.value)} />
        </label>
        <div className="kx-seg gr-fl" role="group" aria-label="Status penilaian">
          <button type="button" aria-pressed={!hanyaBelum} onClick={() => setHanyaBelum(false)}>Semua</button>
          <button type="button" aria-pressed={hanyaBelum} onClick={() => setHanyaBelum(true)}>Belum selesai</button>
        </div>
      </div>
      {hanyaBelum && kueri.hasNextPage && (
        <p className="pn-ket">{`Saringan ini hanya pada ${semua.length} tugas yang sudah dimuat. Muat lebih banyak untuk memeriksa sisanya.`}</p>
      )}
      {isi}
    </>
  );
};

DaftarTugasSiap.propTypes = { api: PropTypes.object.isRequired, userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), zona: PropTypes.string };

export default DaftarTugasSiap;
