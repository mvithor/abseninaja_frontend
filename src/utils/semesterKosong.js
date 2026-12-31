// Libur semester: rute guru, kepala jurusan, dan admin sekolah yang membutuhkan semester aktif menjawab
// 400 `{ message, msg, kode: 'SEMESTER_AKTIF_BELUM_DIATUR' }`. Itu keadaan sekolah, bukan galat: layar baca
// menampilkan keadaan kosong, kueri tidak diulang, dan telemetri sudah mengabaikan 4xx berkode.
// Kasus ini dibedakan lewat `kode` (kontrak backend), bukan teks pesan.

export const KODE_SEMESTER_KOSONG = 'SEMESTER_AKTIF_BELUM_DIATUR';
export const PESAN_SEMESTER_KOSONG = 'Semester aktif belum diatur.';
export const RUTE_SEMESTER_AJARAN = '/dashboard/admin-sekolah/semester-ajaran';

const KETERANGAN_ADMIN = 'Aktifkan semester di menu Semester dan Tahun Ajaran.';
const KETERANGAN_TUNGGU = 'Data muncul setelah admin sekolah mengaktifkan semester.';

/** Benar hanya untuk jawaban 400 yang membawa `kode` SEMESTER_AKTIF_BELUM_DIATUR. */
export function adalahTanpaSemesterAktif(galat) {
  const respons = galat && typeof galat === 'object' ? galat.response : undefined;
  return respons?.status === 400 && respons.data?.kode === KODE_SEMESTER_KOSONG;
}

/** Keterangan sesuai peran: admin diarahkan ke menu semester, peran lain menunggu admin. */
export function keteranganSemesterKosong(peran) {
  return peran === 'admin' ? KETERANGAN_ADMIN : KETERANGAN_TUNGGU;
}

const BATAS_ULANG = 3;

/** `retry` bawaan QueryClient: sama dengan bawaan TanStack (3 kali), kecuali semester kosong tidak diulang. */
export function ulangKueri(jumlahGagal, galat) {
  if (adalahTanpaSemesterAktif(galat)) return false;
  return jumlahGagal < BATAS_ULANG;
}
