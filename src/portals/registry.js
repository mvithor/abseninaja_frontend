// Registri portal: SATU tempat yang menjawab "akun ini boleh masuk ke portal mana".
// Dipakai oleh AuthLogin (tujuan setelah login), SidebarItems (menu), dan
// ProtectedRoute (guard). Menambah portal baru = menambah satu entri di PORTALS.
// File ini sengaja hanya berisi data dan fungsi ringan (tanpa impor menu/ikon)
// supaya halaman login tidak ikut membawa bundel menu.
//
// Cermin backend: abseninaja_backend/src/persona/katalog.js. Kode persona dan awalan rute
// portal harus sama dengan katalog itu.
//
// Dua sumber persona pegawai, dengan urutan:
//   1. user.daftarPersona : dari server (respons login dan GET /api/v1/konteks), selalu mutakhir.
//                           `null`/tidak ada = belum diketahui. Array kosong = diketahui, tidak punya.
//   2. user.personas / isKepalaJurusan / isGuruMapel : klaim token (hanya kode lama) untuk sesi lama
//                           atau saat server belum bisa ditanya.
// `guru_arsip` HANYA dari sumber 1 (operasional.MD 28.11.1).

import { labelJabatanKepala } from '../utils/sekolahSesi.js';

export const PERSONA = Object.freeze({
  KEPALA_JURUSAN: 'kepala_jurusan',
  GURU_MAPEL: 'guru_mapel',
  KEPALA_SEKOLAH: 'kepala_sekolah',
  WAKA_KURIKULUM: 'waka_kurikulum',
  GURU_BK: 'guru_bk',
  GURU_LAD: 'guru_lad',
  // Diberikan Admin Sekolah. Anggota Tim BK lain mendapat `guru_bk` otomatis saat ditambahkan
  // koordinator, jadi admin tidak lagi memberi persona Guru BK secara langsung.
  KOORDINATOR_BK: 'koordinator_bk',
  // Turunan: pernah mengajar atau membina tetapi tanpa `guru_mapel`. Hanya membuka Arsip.
  GURU_ARSIP: 'guru_arsip',
  // Turunan: pegawai aktif di sekolah yang menyalakan fitur presensi pegawai (operasional.MD 38). Selalu entri
  // terakhir di daftar persona. Staf non-guru hanya punya persona ini (sesi terbatas `aksesPresensiWeb: "SAJA"`).
  PRESENSI_PEGAWAI: 'presensi_pegawai',
});

// Tidak pernah ada di klaim token atau boolean lama: klaim semacam itu diabaikan.
const HANYA_DARI_SERVER = Object.freeze([PERSONA.GURU_ARSIP, PERSONA.PRESENSI_PEGAWAI]);

// Sesi lama (token terbit sebelum klaim `personas` ada) hanya membawa boolean.
const LEGACY_PERSONA_FLAG = {
  [PERSONA.KEPALA_JURUSAN]: 'isKepalaJurusan',
  [PERSONA.GURU_MAPEL]: 'isGuruMapel',
};

/**
 * Merapikan daftar persona dari server. Mengembalikan null bila masukan bukan array
 * (artinya "belum diketahui", supaya jatuh ke klaim token), dan membuang entri tanpa kode.
 */
export const normalisasiDaftarPersona = (daftar) => {
  if (!Array.isArray(daftar)) return null;
  return daftar
    .filter((p) => p && typeof p.kode === 'string' && p.kode)
    .map((p) => ({
      kode: p.kode,
      label: p.label || p.kode,
      portal: p.portal || null,
      tahun_ajaran_id: p.tahun_ajaran_id ?? null,
    }));
};

export const hasPersona = (user, persona) => {
  if (!user) return false;
  if (Array.isArray(user.daftarPersona)) {
    return user.daftarPersona.some((p) => p?.kode === persona);
  }
  if (HANYA_DARI_SERVER.includes(persona)) return false;
  if (Array.isArray(user.personas)) return user.personas.includes(persona);
  const flag = LEGACY_PERSONA_FLAG[persona];
  return flag ? Boolean(user[flag]) : false;
};

const isPegawaiDengan = (persona) => (user) =>
  user?.role === 'pegawai' && hasPersona(user, persona);

// Peran yang boleh memegang persona guru LAD: pegawai sekolah (terintegrasi) dan guru mandiri (tanpa sekolah Absenin).
// Guru mandiri HANYA punya persona ini, jadi tidak ada portal lain yang cocok untuknya.
export const PERAN_GURU_LAD = Object.freeze(['pegawai', 'guru mandiri']);
const isGuruLad = (user) => PERAN_GURU_LAD.includes(user?.role) && hasPersona(user, PERSONA.GURU_LAD);

// priority: semakin besar semakin diutamakan sebagai tujuan awal setelah login.
// Hanya menentukan halaman pertama dan urutan grup menu; BUKAN pagar akses.
// Aturan urutan: peran yang lebih berwenang atau lebih khusus mengalahkan yang umum.
// Yang bisa bersaing hanya persona pegawai (satu akun pegawai bisa merangkap), urutannya:
//   kepala sekolah > kepala jurusan > waka kurikulum > guru BK > guru mapel > guru LAD > guru arsip > presensi pegawai.
// Presensi pegawai paling rendah: guru dan kepala sekolah tetap mendarat di portal utamanya dan berpindah ke
// Presensi Pegawai lewat pemilih portal.
// Super admin, admin sekolah, admin mitra industri, dan admin kantin adalah akun tersendiri
// yang tidak digabung dengan peran pegawai, jadi angkanya tidak pernah beradu.
export const PORTALS = [
  {
    key: 'super-admin',
    label: 'Super Admin',
    path: '/dashboard/super-admin',
    priority: 100,
    isAllowed: (user) => user?.role === 'super admin',
  },
  {
    key: 'admin-sekolah',
    label: 'Admin Sekolah',
    path: '/dashboard/admin-sekolah',
    priority: 90,
    isAllowed: (user) => user?.role === 'admin sekolah',
  },
  {
    key: 'kepala-sekolah',
    label: 'Kepala Sekolah',
    path: '/dashboard/kepala-sekolah',
    priority: 85,
    isAllowed: isPegawaiDengan(PERSONA.KEPALA_SEKOLAH),
  },
  {
    key: 'kepala-jurusan',
    label: 'Kepala Jurusan',
    path: '/dashboard/kepala-jurusan',
    priority: 80,
    isAllowed: isPegawaiDengan(PERSONA.KEPALA_JURUSAN),
  },
  {
    key: 'waka-kurikulum',
    label: 'Waka Kurikulum',
    path: '/dashboard/waka-kurikulum',
    priority: 75,
    isAllowed: isPegawaiDengan(PERSONA.WAKA_KURIKULUM),
  },
  {
    key: 'guru-bk',
    label: 'Guru BK',
    path: '/dashboard/guru-bk',
    priority: 72,
    isAllowed: (user) => isPegawaiDengan(PERSONA.GURU_BK)(user) || isPegawaiDengan(PERSONA.KOORDINATOR_BK)(user),
  },
  {
    key: 'guru',
    label: 'Guru',
    path: '/dashboard/guru-sekolah',
    priority: 70,
    isAllowed: isPegawaiDengan(PERSONA.GURU_MAPEL),
  },
  {
    // Guru yang memakai Analitik Pembelajaran (LAD). BE menghitung persona ini dari fitur sekolah dan baris lad_guru
    // yang aktif (guru_lad). Prioritas di bawah guru mata pelajaran: guru yang merangkap tetap mendarat di
    // dashboard Guru, sedangkan guru yang hanya memakai LAD (mis. sekolah standalone) mendarat di LAD, bukan
    // ditolak. Akses akhir tetap diputuskan server di setiap permintaan.
    key: 'guru-lad',
    label: 'Analitik Pembelajaran',
    path: '/dashboard/guru-lad',
    priority: 65,
    isAllowed: isGuruLad,
  },
  {
    // Portal yang hanya berisi Arsip. Prioritas terbawah di antara portal pegawai. Bukan pagar data: rute Arsip
    // di server memeriksa pegawai aktif per permintaan.
    key: 'guru-arsip',
    label: 'Guru Arsip',
    path: '/dashboard/guru-arsip',
    priority: 63,
    isAllowed: isPegawaiDengan(PERSONA.GURU_ARSIP),
  },
  {
    // Presensi harian pegawai (guru dan staf) untuk pemantauan kepala sekolah. Prioritas PALING RENDAH di antara
    // semua portal. Bukan pagar data: rute `/api/v1/presensi-pegawai/*` memeriksa fitur dan persona per permintaan.
    key: 'presensi-pegawai',
    label: 'Presensi Pegawai',
    path: '/dashboard/presensi-pegawai',
    priority: 10,
    isAllowed: isPegawaiDengan(PERSONA.PRESENSI_PEGAWAI),
  },
  {
    key: 'admin-mitra-industri',
    label: 'Admin Mitra Industri',
    path: '/dashboard/admin-mitra-industri',
    priority: 60,
    isAllowed: (user) => user?.role === 'admin mitra industri',
  },
  {
    key: 'wali',
    label: 'Orang Tua / Wali',
    path: '/dashboard/wali',
    priority: 50,
    // Tipe akun tersendiri (bukan persona pegawai): wali mengisi data siswa yang dilihat Guru BK.
    isAllowed: (user) => user?.role === 'wali siswa',
  },
  {
    key: 'admin-kantin',
    label: 'Admin Kantin',
    path: '/dashboard/admin-kantin',
    priority: 55,
    // Pihak luar dengan tipe akun sendiri (bukan persona pegawai).
    isAllowed: (user) => user?.role === 'admin kantin',
  },
];

/**
 * Label portal yang ditampilkan. Portal kepala sekolah mengikuti bentuk pendidikan sekolah akun ini ("Kepala Madrasah"
 * untuk MI, MTs, MA); `label` di PORTALS tetap "Kepala Sekolah" sebagai cadangan. Kunci portal tidak pernah berubah.
 */
export const labelPortal = (portal, user) => (
  portal?.key === 'kepala-sekolah' ? labelJabatanKepala(user?.bentukPendidikan) : (portal?.label ?? '')
);

export const getUserPortals = (user) =>
  PORTALS.filter((portal) => portal.isAllowed(user)).sort((a, b) => b.priority - a.priority);

export const getDefaultPortal = (user) => getUserPortals(user)[0] || null;

export const canAccessPortal = (user, key) =>
  getUserPortals(user).some((portal) => portal.key === key);

/** Akun yang memakai kerangka guru: punya portal guru sekolah atau Arsip. Dipakai FullLayout dan pemilih halaman presensi. */
export const berkerangkaGuru = (user) => canAccessPortal(user, 'guru') || canAccessPortal(user, 'guru-arsip');

/** Akun yang satu-satunya portalnya Arsip: tidak diberi menu atau halaman portal lain. */
export const hanyaPortalArsip = (user) => {
  const portals = getUserPortals(user);
  return portals.length === 1 && portals[0].key === 'guru-arsip';
};

/** Akun yang satu-satunya portalnya Presensi Pegawai (staf non-guru): tanpa menu atau panggilan portal lain. */
export const hanyaPortalPresensi = (user) => {
  const portals = getUserPortals(user);
  return portals.length === 1 && portals[0].key === 'presensi-pegawai';
};

/**
 * Portal utama selain `key`. Dipakai saat server menolak sebuah portal padahal persona di browser
 * belum diperbarui (mis. akun BK dinonaktifkan): pengguna dialihkan ke portal lain yang masih ia pegang.
 */
export const portalLainSelain = (user, key) => getUserPortals(user).find((portal) => portal.key !== key) || null;

/**
 * Tujuan saat akses ke sebuah portal ditolak. Pegawai yang kehilangan satu persona tetapi masih punya
 * portal lain diarahkan ke portal utamanya, bukan ke halaman 403. Tanpa portal sama sekali, atau bila
 * sudah berada di bawah portal utama itu (mencegah putaran redirect), hasilnya /forbidden.
 */
export const tujuanSaatDitolak = (user, pathname = '') => {
  const portal = getDefaultPortal(user);
  if (!portal) return '/forbidden';
  if (pathname === portal.path || pathname.startsWith(`${portal.path}/`)) return '/forbidden';
  return portal.path;
};
