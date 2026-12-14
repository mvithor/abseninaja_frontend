import { Box } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import SemesterKosong from 'src/components/semester-kosong/SemesterKosong';
import { adalahTanpaSemesterAktif } from 'src/utils/semesterKosong';
import PageContainer from 'src/components/container/PageContainer';
import IsiDasbor from 'src/apps/admin-sekolah/dasbor/IsiDasbor';
import useKeadaan from 'src/apps/admin-sekolah/dasbor/useKeadaan';
import { kueriIzin, kueriSesi, useHariSekolah, useSesiAdminAktif } from 'src/apps/admin-sekolah/dasbor/kueri';

const AdminSekolah = () => {
  // Kueri yang sama dengan blok di bawah (tanpa permintaan tambahan): satu saja yang menjawab kode semester cukup
  // untuk menampilkan keterangan lengkap bertautan.
  const aktif = useSesiAdminAktif();
  const { error: galatPerizinanSiswa } = useQuery(kueriIzin('murid', aktif));
  const { error: galatPerizinanPegawai } = useQuery(kueriIzin('pegawai', aktif));
  const { error: galatSesi } = useQuery(kueriSesi(useHariSekolah()));
  // Sekolah baru: langkah 2 panel "Siapkan sekolah" sudah menjelaskannya.
  const { baru } = useKeadaan();
  const semesterKosong = !baru && [galatPerizinanSiswa, galatPerizinanPegawai, galatSesi].some(adalahTanpaSemesterAktif);

  return (
    <PageContainer title="Dasbor Admin Sekolah" description="Dasbor Admin Sekolah">
      {/* Jarak bawah PanggungRute dihapus di sini: desain memakai 48 px dari ruang halaman. */}
      <Box sx={{ mb: -5 }}>
        {/* Libur semester: satu keterangan dengan tautan ke menu semester; blok menampilkan versi ringkas */}
        {semesterKosong && <SemesterKosong peran="admin" sx={{ mb: 3 }} />}
        <IsiDasbor />
      </Box>
    </PageContainer>
  );
};

export default AdminSekolah;
