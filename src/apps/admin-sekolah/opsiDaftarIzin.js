// Daftar izin murid dan pegawai dibaca hitungan sidebar, dasbor, DAN halaman perizinan lewat kunci cache yang sama.
// Kueri yang dibuat di sini melempar kalimat yang sama dengan halaman perizinan, sehingga galat mentah axios tidak
// pernah tampil di halaman itu walaupun permintaannya dimulai oleh sidebar atau dasbor. Tanpa React.
import { adalahTanpaSemesterAktif } from '../../utils/semesterKosong.js';
import isTokenExpired from '../../utils/isTokenExpired.js';
import { JENIS_IZIN } from './dasbor/sumber/izin.js';
import { hormati429 } from './dasbor/sumber/muat.js';

export const PESAN_DAFTAR_IZIN = Object.freeze({
  murid: 'Terjadi kesalahan saat mengambil data perizinan murid. Silakan coba lagi.',
  pegawai: 'Terjadi kesalahan saat mengambil data perizinan pegawai. Silakan coba lagi.',
});

/** Hanya akun admin sekolah dengan sesi yang masih berlaku yang boleh memanggil rute perizinan admin. */
export const sesiAdminAktif = (user) => Boolean(
  user?.role === 'admin sekolah' && user.accessToken && !isTokenExpired(user.accessToken),
);

export const opsiDaftarIzin = (klien, jenis, aktif) => ({
  queryKey: [JENIS_IZIN[jenis].kunci],
  queryFn: async () => {
    try {
      const res = await hormati429(`izin:${jenis}`, () => klien.get(JENIS_IZIN[jenis].daftar))();
      return Array.isArray(res.data.data) ? res.data.data : [];
    } catch (galat) {
      // Libur semester dikenali dari respons aslinya.
      if (adalahTanpaSemesterAktif(galat)) throw galat;
      throw new Error(PESAN_DAFTAR_IZIN[jenis], { cause: galat });
    }
  },
  enabled: aktif,
  retry: false,
  staleTime: 30_000,
});
