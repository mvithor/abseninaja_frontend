// Jumlah izin yang menunggu keputusan, untuk teks di menu Manajemen Perizinan. Kunci dan bentuk data sama dengan widget
// perizinan di dasbor, jadi di dasbor tidak ada permintaan tambahan. Di halaman lain: paling banyak dua permintaan per
// masa segar, tidak bergantung pada jumlah baris. Galat atau libur semester: hitungan tidak ditampilkan.
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';

const ambil = (jalur) => async () => {
  const res = await axiosInstance.get(jalur);
  return Array.isArray(res.data.data) ? res.data.data : [];
};

export const jumlahMenunggu = (daftar) => (
  Array.isArray(daftar) ? daftar.filter((izin) => izin?.status === 'Menunggu').length : 0
);

const OPSI = { staleTime: 30000, refetchOnWindowFocus: false, select: jumlahMenunggu };

export default function useHitunganIzin() {
  const { data: murid = 0 } = useQuery({
    queryKey: ['perizinanSiswa'], queryFn: ambil('/api/v1/admin-sekolah/perizinan-siswa'), ...OPSI,
  });
  const { data: pegawai = 0 } = useQuery({
    queryKey: ['perizinanPegawai'], queryFn: ambil('/api/v1/admin-sekolah/perizinan-pegawai'), ...OPSI,
  });
  return murid + pegawai;
}
