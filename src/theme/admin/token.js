// Token desain portal Admin Sekolah ("Dasbor Admin Sekolah", dikunci 12 Des, diperbarui 14 Des 2026, hal 3 sampai 5).
// Satu-satunya berkas portal ini yang boleh memuat nilai warna. Komponen membaca `theme.admin` (susunTemaAdmin.js).
// Uji: src/theme/admin/token.test.js.

export const MEREK = Object.freeze({
  50: '#F5F5FF',
  100: '#EAEAFF',
  200: '#D7D8FF',
  300: '#BABDFF',
  400: '#8D90FF',
  500: '#5E5CE6',
  600: '#4B48CE',
  700: '#3C38AD',
  800: '#2D2C89',
});

export const TINTA = Object.freeze({ 900: '#18162D', 700: '#3E3D55', 500: '#65647E' });

export const PERMUKAAN = Object.freeze({
  kertas: '#FFFFFF',
  kabut: '#F5F5FC',
  penanda: '#FFF4E7',
  garis: '#E2E2ED',
  garisKontrol: '#9090A4',
});

export const STATUS = Object.freeze({
  hadir: '#4B48CE',
  sakit: '#1C9765',
  izin: '#008DB7',
  alpa: '#D53B45',
  terlambat: '#C68100',
});

/** Latar dan teks lencana status, dipakai halaman kepala sekolah. */
export const STATUS_LATAR = Object.freeze({
  hadir: '#F5F5FF', terlambat: '#FFF4E7', izin: '#E5F7FF', sakit: '#E5F9ED', alpa: '#FFEEED',
});
export const STATUS_TEKS = Object.freeze({
  hadir: '#3C38AD', terlambat: '#7D5000', izin: '#00617F', sakit: '#006641', alpa: '#A72530',
});
export const GARIS_HALUS = '#ECECF5';
/** Bayangan dan sapuan tembus pandang rancangan kepala sekolah. */
export const TEMBUS = Object.freeze({
  bayangTipis: 'rgba(24,22,45,.06)', bayang: 'rgba(24,22,45,.14)', kertasPudar: 'rgba(255,255,255,.7)',
  merekKabur: 'rgba(94,92,230,.06)', merekSamar: 'rgba(94,92,230,.08)',
});

export const RADIUS = Object.freeze({ tombol: 12, tag: 6, legenda: 3 });
export const BAYANGAN_MENU = '0 12px 32px -8px rgba(24,22,45,.22)';
/** tinta-900 pada 40%. */
export const LATAR_GELAP_DIALOG = 'rgba(24,22,45,.4)';
export const DURASI_CEPAT_MS = 140;
export const GRADASI_MEREK = `linear-gradient(135deg, ${MEREK[500]} 0%, ${MEREK[600]} 55%, ${MEREK[700]} 100%)`;
/** Hover: satu langkah lebih gelap (hal 7). */
export const GRADASI_MEREK_HOVER = `linear-gradient(135deg, ${MEREK[600]} 0%, ${MEREK[700]} 55%, ${MEREK[800]} 100%)`;

export const UKURAN = Object.freeze({
  sidebar: 270,
  sidebarCiut: 76,
  drawer: 300,
  logo: 76,
  bilah: 64,
  bilahPonsel: 56,
  cari: 360,
  cariTinggi: 40,
  avatar: 36,
  itemMenu: 44,
});

// Lebar layar (hal 12). Bukan breakpoint tema: halaman lama tetap memakai breakpoint MUI bawaan.
export const MEDIA = Object.freeze({
  sidebarTetap: '(min-width:1101px)',
  ponsel: '(max-width:720px)',
  kurangiGerak: '(prefers-reduced-motion: reduce)',
});

export const HURUF_JUDUL = "'Poppins', sans-serif";
export const HURUF_ISI = "'Open Sans', sans-serif";
/**
 * Poppins 600 untuk judul dan 500 untuk judul kartu kolom kanan (rancangan meminta 400 dan memuat 500 sebagai bobot
 * terdekat), Open Sans 400, 600, 700. Dimuat kerangka admin saja.
 */
export const TAUTAN_HURUF = 'https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700&family=Poppins:wght@500;600&display=swap';
