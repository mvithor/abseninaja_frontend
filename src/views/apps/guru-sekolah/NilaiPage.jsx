// Kerangka sementara; isinya dikerjakan sesudah fondasi Tugas, Penilaian, dan Nilai.
import { useNavigate } from 'react-router-dom';
import HalamanPenilaian, { Kepala, Kosong } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { AKAR_GURU } from 'src/theme/admin/rute';

const NilaiPage = () => {
  const navigate = useNavigate();
  return (
    <HalamanPenilaian judul="Nilai" keterangan="Tabel nilai per kelas">
      <Kepala judul="Nilai" aksi={<button type="button" className="btn-s" onClick={() => navigate(AKAR_GURU)}>Kembali</button>} />
      <Kosong judul="Sedang disiapkan" pesan="Lihat nilai lewat aplikasi ponsel sampai halaman ini siap." />
    </HalamanPenilaian>
  );
};

export default NilaiPage;
