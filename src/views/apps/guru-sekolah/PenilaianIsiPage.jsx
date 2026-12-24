// Mengisi nilai satu penilaian: `?tugas=` untuk kiriman tugas, `?id=` untuk sesi penilaian langsung.
import { useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import HalamanPenilaian, { Kepala, Kosong } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { buatApiPenilaian } from 'src/apps/guru-sekolah/penilaian-bersama/apiPenilaian';
import { IsiSesi, IsiTugas } from 'src/apps/guru-sekolah/penilaian/LayarIsi';
import 'src/apps/guru-sekolah/penilaian/penilaianGuru.css';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { RUTE_PENILAIAN } from 'src/theme/admin/rute';
import axiosInstance from 'src/utils/axiosInstance';

const PenilaianIsiPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const zona = useSchoolTimezone();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params] = useSearchParams();
  const api = useMemo(() => buatApiPenilaian(axiosInstance), []);
  const tugasId = params.get('tugas');
  const penilaianId = params.get('id');
  const asal = tugasId ? RUTE_PENILAIAN : `${RUTE_PENILAIAN}?tab=langsung`;
  const umum = { api, userId, zona, onKembali: asal, pergi: () => navigate(asal), pesan: state?.pesan ?? '' };

  let isi;
  if (tugasId) isi = <IsiTugas key={tugasId} {...umum} tugasId={tugasId} />;
  else if (penilaianId) isi = <IsiSesi key={penilaianId} {...umum} penilaianId={penilaianId} />;
  else {
    isi = (
      <>
        <Kepala judul="Isi nilai" aksi={<button type="button" className="btn-s" onClick={() => navigate(RUTE_PENILAIAN)}>Kembali</button>} />
        <Kosong judul="Penilaian belum dipilih" pesan="Pilih penilaian dari daftar." />
      </>
    );
  }

  return <HalamanPenilaian judul="Isi nilai" keterangan="Mengisi nilai satu penilaian">{isi}</HalamanPenilaian>;
};

export default PenilaianIsiPage;
