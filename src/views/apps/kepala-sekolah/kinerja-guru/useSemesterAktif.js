// Semester aktif untuk pilihan periode "Semester ini": hanya tanggal mulai dan selesai dari blok `semester` pada GET /ringkasan.
// Kunci kueri ada di keluarga Kinerja Guru, jadi dibuang saat halaman lepas dan dijaga penjaga 403 yang sama dengan keempat tab.
// Belum diatur, belum dimuat, atau galat: null, sehingga Semester ini tidak tampil dan tidak ada rentang yang dikirim.
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { opsiSemester } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import { bacaSemester } from 'src/apps/kepala-sekolah/periodeKinerja';
import { useArahkanAksesKinerjaDitolak } from 'src/apps/kepala-sekolah/usePenggunaKepsek';

export default function useSemesterAktif(userId, jabatanKecil) {
  const kueri = useQuery(opsiSemester({ klien: axiosInstance, userId }));
  // 403 (kepala dicabut): alihkan ke halaman terlarang yang sudah ada.
  useArahkanAksesKinerjaDitolak(jabatanKecil, kueri.error);
  return kueri.error ? null : bacaSemester(kueri.data?.data?.semester);
}
