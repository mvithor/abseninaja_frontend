// Lingkup desain Admin Sekolah (juga kerangka yang sama untuk kepala sekolah) menurut rute. Tanpa impor, jadi aman dipakai uji node.

export const AKAR_ADMIN = '/dashboard/admin-sekolah';
export const RUTE_PENGUMUMAN = `${AKAR_ADMIN}/pengumuman`;
export const RUTE_SESI = `${AKAR_ADMIN}/sesi`;
/** Halaman Sesi dengan panel rincian satu sesi terbuka. Hanya id di URL, tanpa nama. */
export const tujuanSesi = (sesiId) => `${RUTE_SESI}?sesi=${encodeURIComponent(sesiId)}`;
/** Halaman akun (ganti sandi) milik semua peran; admin sekolah membukanya di dalam kerangkanya sendiri. */
export const AKAR_AKUN = '/akun';
export const RUTE_GANTI_SANDI = `${AKAR_AKUN}/ganti-password`;

export const RUTE_GURU_PIKET = `${AKAR_ADMIN}/guru-piket`;
export const RUTE_GURU_PENGGANTI = `${AKAR_ADMIN}/guru-pengganti`;

/** Penyusunan Jadwal: layar yang sama dipakai portal Admin Sekolah dan Waka Kurikulum. */
const RUAS_PENYUSUNAN = Object.freeze(['mata-pelajaran', 'guru-mapel', 'waktu', 'jadwal-mapel', 'agenda-akademik']);

/**
 * Halaman yang ISINYA (huruf, latar kertas, kartu, tombol) sudah memakai desain baru, dicocokkan persis.
 * Halaman admin lain memakai gaya lama sampai jalurnya ditambahkan di sini. Kerangka (sidebar, bilah atas, drawer)
 * berlaku di semua halaman portal tanpa daftar ini.
 */
export const RUTE_ISI_DESAIN = Object.freeze([
  AKAR_ADMIN, RUTE_PENGUMUMAN, RUTE_SESI,
  RUTE_GURU_PIKET, RUTE_GURU_PENGGANTI,
  `${AKAR_ADMIN}/beban-mengajar`,
  `${AKAR_ADMIN}/notifikasi`,
  `${AKAR_ADMIN}/kelas`, `${AKAR_ADMIN}/tingkat`, `${AKAR_ADMIN}/jurusan`, `${AKAR_ADMIN}/wali-kelas`,
  `${AKAR_ADMIN}/perizinan-pegawai`,
  `${AKAR_ADMIN}/hari`, `${AKAR_ADMIN}/kategori-waktu`, `${AKAR_ADMIN}/tahun-ajaran`, `${AKAR_ADMIN}/semester-ajaran`,
  `${AKAR_ADMIN}/kantin`, `${AKAR_ADMIN}/kantin/dompet`, `${AKAR_ADMIN}/kantin/transaksi`, `${AKAR_ADMIN}/kantin/pencairan`,
  ...RUAS_PENYUSUNAN.map((ruas) => `${AKAR_ADMIN}/${ruas}`),
]);

const tanpaGarisAkhir = (jalur) => String(jalur ?? '').replace(/\/+$/, '') || '/';

/**
 * Jalur untuk DICOCOKKAN dengan daftar rute: React Router tidak membedakan huruf besar, jadi di sini juga tidak.
 * Jangan dipakai untuk menyusun alamat atau mengambil id.
 */
export const rapikanJalur = (jalur) => tanpaGarisAkhir(jalur).toLowerCase();

const diBawah = (jalur, akar) => jalur === akar || jalur.startsWith(`${akar}/`);

/**
 * Dua syarat sekaligus: akun admin sekolah DAN rute portalnya atau halaman akun. Selain itu FullLayout memakai jalur
 * lama. Rute baru yang boleh dibuka admin sekolah di luar keduanya harus ditambahkan di sini (dijaga lingkup.test.js).
 */
export const pakaiKerangkaAdmin = (jalur, peran) => {
  const rapi = rapikanJalur(jalur);
  return peran === 'admin sekolah' && (diBawah(rapi, AKAR_ADMIN) || diBawah(rapi, AKAR_AKUN));
};

export const pakaiIsiDesain = (jalur) => RUTE_ISI_DESAIN.includes(rapikanJalur(jalur));

/** Halaman Presensi (dua alamat) dan Unduh milik Presensi Pegawai; isinya berdesain baru di semua kerangka baru. */
export const AKAR_PRESENSI_PEGAWAI = '/dashboard/presensi-pegawai';
export const RUTE_UNDUH_PRESENSI = `${AKAR_PRESENSI_PEGAWAI}/unduh`;
const RUTE_HALAMAN_PRESENSI = Object.freeze([AKAR_PRESENSI_PEGAWAI, `${AKAR_PRESENSI_PEGAWAI}/riwayat`, RUTE_UNDUH_PRESENSI]);
const halamanPresensi = (jalur) => RUTE_HALAMAN_PRESENSI.includes(rapikanJalur(jalur));

/** Portal kepala sekolah memakai kerangka yang sama dengan admin sekolah. */
export const AKAR_KEPSEK = '/dashboard/kepala-sekolah';
export const RUTE_SESI_KEPSEK = `${AKAR_KEPSEK}/sesi`;
/**
 * `bolehKepsek`: akun ini punya portal kepala sekolah (registri portal, sama dengan penjaga rutenya). Menu kepala sekolah
 * memuat Analitik Pembelajaran, jadi kerangkanya juga berlaku di akar LAD, mendahului kerangka guru bila merangkap.
 * Di halaman Presensi dan Unduh sebaliknya: `bolehGuru` (akun berkerangka guru) tetap di kerangka guru.
 */
export const pakaiKerangkaKepsek = (jalur, bolehKepsek, bolehGuru) => {
  if (!bolehKepsek) return false;
  const rapi = rapikanJalur(jalur);
  if (diBawah(rapi, AKAR_KEPSEK) || diBawah(rapi, AKAR_GURU_LAD)) return true;
  return !bolehGuru && halamanPresensi(rapi);
};
/** Halaman berkerangka kepala sekolah yang ISINYA berdesain baru: semua halaman menunya (tanpa rute bersarang) dan presensi. */
export const pakaiIsiDesainKepsek = (jalur) => {
  const rapi = rapikanJalur(jalur);
  if (rapi === AKAR_KEPSEK || halamanPresensi(rapi)) return true;
  const sisa = rapi.startsWith(`${AKAR_KEPSEK}/`) ? rapi.slice(AKAR_KEPSEK.length + 1) : '';
  return sisa !== '' && !sisa.includes('/');
};

/**
 * Portal guru memakai kerangka yang sama. Menu guru memuat beberapa portal sekaligus (guru sekolah, Analitik
 * Pembelajaran, Arsip, Presensi Pegawai), jadi kerangkanya berlaku di keempat akar itu.
 */
export const AKAR_GURU = '/dashboard/guru-sekolah';
export const AKAR_GURU_ARSIP = '/dashboard/guru-arsip';
export const AKAR_GURU_LAD = '/dashboard/guru-lad';
export const RUTE_RIWAYAT_JURNAL = `${AKAR_GURU}/riwayat-jurnal`;
export const RUTE_PIKET = `${AKAR_GURU}/piket`;
export const RUTE_TUGAS = `${AKAR_GURU}/tugas`;
export const RUTE_TUGAS_FORM = `${RUTE_TUGAS}/form`;
export const RUTE_TUGAS_RINCIAN = `${RUTE_TUGAS}/rincian`;
export const RUTE_TUGAS_NILAI = `${RUTE_TUGAS}/nilai`;
export const RUTE_PENILAIAN = `${AKAR_GURU}/penilaian`;
export const RUTE_PENILAIAN_ISI = `${RUTE_PENILAIAN}/isi`;
export const RUTE_PENILAIAN_BUAT = `${RUTE_PENILAIAN}/buat`;
export const RUTE_NILAI = `${AKAR_GURU}/nilai`;
const AKAR_PORTAL_GURU = Object.freeze([AKAR_GURU, AKAR_GURU_ARSIP, AKAR_GURU_LAD, AKAR_PRESENSI_PEGAWAI]);
/** `bolehGuru`: akun ini punya portal guru sekolah atau Arsip (registri portal, sama dengan penjaga rutenya). */
export const pakaiKerangkaGuru = (jalur, bolehGuru) => {
  if (!bolehGuru) return false;
  const rapi = rapikanJalur(jalur);
  return AKAR_PORTAL_GURU.some((akar) => diBawah(rapi, akar));
};
/**
 * Halaman guru yang ISINYA berdesain baru: Dashboard, Perangkat Ajar, Arsip, Presensi, Unduh presensi, Laporan Kalender,
 * Notifikasi, Piket, Tugas, Penilaian, Nilai, dan Pengumuman (daftar serta rincian). Halaman lain berisi lama.
 */
export const RUTE_ISI_DESAIN_GURU = Object.freeze([
  AKAR_GURU, `${AKAR_GURU}/perangkat-ajar`, `${AKAR_GURU}/arsip`, `${AKAR_GURU}/pengumuman`, AKAR_GURU_ARSIP,
  AKAR_PRESENSI_PEGAWAI, `${AKAR_PRESENSI_PEGAWAI}/riwayat`, RUTE_UNDUH_PRESENSI, `${AKAR_GURU}/laporan-kalender`,
  `${AKAR_GURU}/notifikasi`, `${AKAR_GURU_ARSIP}/notifikasi`, `${AKAR_GURU}/isi-absensi`, RUTE_RIWAYAT_JURNAL, RUTE_PIKET,
  RUTE_TUGAS, RUTE_TUGAS_FORM, RUTE_TUGAS_RINCIAN, RUTE_PENILAIAN, RUTE_PENILAIAN_ISI, RUTE_NILAI,
  RUTE_TUGAS_NILAI, RUTE_PENILAIAN_BUAT,
]);
/** Rincian pengumuman guru: satu ruas id di bawah daftar, tanpa rute lebih dalam. */
const RINCIAN_PENGUMUMAN_GURU = `${AKAR_GURU}/pengumuman/`;
export const pakaiIsiDesainGuru = (jalur) => {
  const rapi = rapikanJalur(jalur);
  if (RUTE_ISI_DESAIN_GURU.includes(rapi)) return true;
  return rapi.startsWith(RINCIAN_PENGUMUMAN_GURU) && !rapi.slice(RINCIAN_PENGUMUMAN_GURU.length).includes('/');
};

/**
 * Halaman yang dibuka dari menu kerangka baru tetapi tidak punya kerangka sendiri untuk semua akun: Analitik Pembelajaran,
 * portal Kepala Jurusan, dan halaman akun. Isinya belum didesain ulang; pilihKerangka mempertahankan kerangka milik akun.
 */
export const AKAR_KAJUR = '/dashboard/kepala-jurusan';
export const pakaiKerangkaBersama = (jalur) => {
  const rapi = rapikanJalur(jalur);
  return [AKAR_GURU_LAD, AKAR_KAJUR, AKAR_AKUN].some((akar) => diBawah(rapi, akar));
};

/**
 * Akun yang hanya punya Presensi Pegawai memakai tampilan kerangka guru, tetapi hanya di akar portalnya. `hanyaPresensi` dari registri
 * portal (`hanyaPortalPresensi`), sama dengan syarat halaman dan menunya.
 */
export const pakaiKerangkaPresensi = (jalur, hanyaPresensi) => (
  Boolean(hanyaPresensi) && diBawah(rapikanJalur(jalur), AKAR_PRESENSI_PEGAWAI)
);
export const pakaiIsiDesainPresensi = halamanPresensi;

/**
 * Portal Waka Kurikulum berkerangka desain baru di akarnya sendiri. `bolehWaka`: akun ini punya portal Waka (registri
 * portal, sama dengan penjaga rutenya). Halaman Presensi untuk akun Waka diatur pilihKerangka.
 */
export const AKAR_WAKA = '/dashboard/waka-kurikulum';
export const pakaiKerangkaWaka = (jalur, bolehWaka) => Boolean(bolehWaka) && diBawah(rapikanJalur(jalur), AKAR_WAKA);
/**
 * Halaman Waka yang ISINYA berdesain baru: Dashboard, menu Perangkat Ajar (beserta halaman anaknya), Beban Mengajar,
 * Cakupan TP, Laporan Kalender, Notifikasi, dan Penyusunan Jadwal.
 * Layar Admin Sekolah lain yang dibuka lewat portal Waka membawa bingkainya sendiri (BingkaiDesain) atau tampil
 * seperti semula.
 */
const RUTE_DESAIN_WAKA_PERSIS = Object.freeze([
  AKAR_WAKA, `${AKAR_WAKA}/beban-mengajar`, `${AKAR_WAKA}/cakupan-tp`, `${AKAR_WAKA}/laporan-kalender`, `${AKAR_WAKA}/notifikasi`,
  ...RUAS_PENYUSUNAN.map((ruas) => `${AKAR_WAKA}/${ruas}`),
]);
const RUTE_DESAIN_WAKA_BERANAK = Object.freeze([`${AKAR_WAKA}/perangkat-ajar`, `${AKAR_WAKA}/deadline`, `${AKAR_WAKA}/arsip`]);
export const pakaiIsiDesainWaka = (jalur) => {
  const rapi = rapikanJalur(jalur);
  return RUTE_DESAIN_WAKA_PERSIS.includes(rapi) || RUTE_DESAIN_WAKA_BERANAK.some((akar) => diBawah(rapi, akar));
};

/**
 * Portal Guru BK memakai kerangka yang sama, hanya di portalnya sendiri. `bolehBk`: akun ini punya portal Guru BK (registri
 * portal, sama dengan penjaga rutenya). Halaman Presensi untuk akun BK diatur pilihKerangka.
 */
export const AKAR_BK = '/dashboard/guru-bk';
export const pakaiKerangkaBk = (jalur, bolehBk) => Boolean(bolehBk) && diBawah(rapikanJalur(jalur), AKAR_BK);
/**
 * Halaman BK yang ISINYA berdesain baru: semua halaman menu, formulir jurnal, rincian riwayat, profil murid, dan rincian
 * pengaduan (laci).
 */
const RUTE_DESAIN_BK_PERSIS = Object.freeze([
  AKAR_BK, `${AKAR_BK}/pemetaan-siswa`, `${AKAR_BK}/perlu-perhatian`, `${AKAR_BK}/pengaduan`, `${AKAR_BK}/jadwal`, `${AKAR_BK}/jurnal`,
  `${AKAR_BK}/jurnal/tambah`, `${AKAR_BK}/riwayat-siswa`, `${AKAR_BK}/tim-bk`, `${AKAR_BK}/notifikasi`,
]);
const AWALAN_RINCIAN_BK = Object.freeze([
  `${AKAR_BK}/murid/`, `${AKAR_BK}/riwayat-siswa/`, `${AKAR_BK}/pengaduan/`, `${AKAR_BK}/jurnal/edit/`,
]);
export const pakaiIsiDesainBk = (jalur) => {
  const rapi = rapikanJalur(jalur);
  if (RUTE_DESAIN_BK_PERSIS.includes(rapi)) return true;
  return AWALAN_RINCIAN_BK.some((awalan) => rapi.startsWith(awalan) && !rapi.slice(awalan.length).includes('/'));
};

/** Portal Admin Kantin memakai kerangka desain terbaru di akarnya sendiri (`/dashboard/admin-kantin`). */
export const AKAR_KANTIN = '/dashboard/admin-kantin';
export const pakaiKerangkaKantin = (jalur, peran) => (
  peran === 'admin kantin' && diBawah(rapikanJalur(jalur), AKAR_KANTIN)
);
export const pakaiIsiDesainKantin = (jalur) => diBawah(rapikanJalur(jalur), AKAR_KANTIN);

/**
 * Kunci pemasangan halaman. Pencarian dapat membuka rincian A lalu rincian B pada rute yang sama; halaman edit
 * menyimpan isian di state lokal, jadi tanpa pasang ulang isian A sempat tampil di alamat B. Halaman lain berkunci
 * sama ('') sehingga perilakunya tidak berubah.
 */
export const kunciHalaman = (jalur) => {
  // Huruf pada id dipertahankan: dua rekaman yang idnya beda huruf besar tidak boleh berbagi kunci.
  const cocok = /^(.*\/(?:edit|detail)\/)([^/]+)$/i.exec(tanpaGarisAkhir(jalur));
  return cocok ? `${cocok[1].toLowerCase()}${cocok[2]}` : '';
};
