// Halaman "Menilai satu murid" (`?tugas=` id tugas kelas). Sementara: isinya menyusul bersama redesain Tugas; nilai masih
// diisi lewat lembar nilai di Penilaian.
import { useNavigate, useSearchParams } from 'react-router-dom';
import HalamanPenilaian, { Kepala, Kosong } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { RUTE_PENILAIAN_ISI, RUTE_TUGAS } from 'src/theme/admin/rute';

const TugasNilaiPage = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const tugasId = params.get('tugas');
  return (
    <HalamanPenilaian judul="Beri nilai" keterangan="Menilai satu murid">
      <Kepala judul="Beri nilai" />
      <Kosong
        judul="Halaman ini belum tersedia"
        pesan={tugasId ? 'Isi nilai tugas ini lewat lembar nilai.' : 'Pilih tugas dari daftar.'}
      >
        <button
          type="button" className="btn-p"
          onClick={() => navigate(tugasId ? `${RUTE_PENILAIAN_ISI}?tugas=${encodeURIComponent(tugasId)}` : RUTE_TUGAS)}
        >
          {tugasId ? 'Buka lembar nilai' : 'Buka daftar tugas'}
        </button>
      </Kosong>
    </HalamanPenilaian>
  );
};

export default TugasNilaiPage;
