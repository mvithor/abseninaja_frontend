// Jumlah izin yang menunggu keputusan per halaman, untuk menu Perizinan (angkanya naik ke induk). Kueri sama dengan antrean di dasbor
// (opsiDaftarIzin), jadi di dasbor tidak ada permintaan tambahan. Di halaman lain: paling banyak dua permintaan per
// masa segar, tidak bergantung pada jumlah baris. Galat atau libur semester: hitungan tidak ditampilkan.
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { AKAR_ADMIN } from '../../theme/admin/rute.js';
import { opsiDaftarIzin, sesiAdminAktif } from 'src/apps/admin-sekolah/opsiDaftarIzin';

export const jumlahMenunggu = (daftar) => (
  Array.isArray(daftar) ? daftar.filter((izin) => izin?.status === 'Menunggu').length : 0
);

const OPSI = { refetchOnWindowFocus: false, select: jumlahMenunggu };

export default function useHitunganIzin() {
  const aktif = useSelector((state) => sesiAdminAktif(state.user));
  const { data: murid = 0 } = useQuery({ ...opsiDaftarIzin(axiosInstance, 'murid', aktif), ...OPSI });
  const { data: pegawai = 0 } = useQuery({ ...opsiDaftarIzin(axiosInstance, 'pegawai', aktif), ...OPSI });
  return { [`${AKAR_ADMIN}/perizinan-siswa`]: murid, [`${AKAR_ADMIN}/perizinan-pegawai`]: pegawai };
}
