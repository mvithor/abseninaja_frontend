// Halaman "Buat penilaian". Sementara: isinya menyusul bersama redesain Penilaian; pembuatan masih lewat halaman daftar.
import { useNavigate } from 'react-router-dom';
import HalamanPenilaian, { Kepala, Kosong } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { RUTE_PENILAIAN } from 'src/theme/admin/rute';

const PenilaianBuatPage = () => {
  const navigate = useNavigate();
  return (
    <HalamanPenilaian judul="Buat penilaian" keterangan="Membuat penilaian baru">
      <Kepala judul="Buat penilaian" />
      <Kosong judul="Halaman ini belum tersedia" pesan="Buat penilaian lewat halaman Penilaian, tab Penilaian langsung.">
        <button type="button" className="btn-p" onClick={() => navigate(`${RUTE_PENILAIAN}?tab=langsung`)}>Buka Penilaian</button>
      </Kosong>
    </HalamanPenilaian>
  );
};

export default PenilaianBuatPage;
