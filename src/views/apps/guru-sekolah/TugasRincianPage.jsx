// Kerangka sementara; isinya dikerjakan sesudah fondasi Tugas, Penilaian, dan Nilai.
import { useNavigate } from 'react-router-dom';
import HalamanPenilaian, { Kepala, Kosong } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { AKAR_GURU } from 'src/theme/admin/rute';

const TugasRincianPage = () => {
  const navigate = useNavigate();
  return (
    <HalamanPenilaian judul="Rincian tugas" keterangan="Pengumpulan tugas per murid">
      <Kepala judul="Rincian tugas" aksi={<button type="button" className="btn-s" onClick={() => navigate(AKAR_GURU)}>Kembali</button>} />
      <Kosong judul="Sedang disiapkan" pesan="Kelola tugas lewat aplikasi ponsel sampai halaman ini siap." />
    </HalamanPenilaian>
  );
};

export default TugasRincianPage;
