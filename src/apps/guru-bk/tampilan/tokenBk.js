import { useTheme } from '@mui/material';

// Token desain dasbor Guru BK, disalin dari prototipe "Tinjauan Desain Dasbor Guru BK"
// (artifact tinjauan desain, tab Prototipe). Dipakai HANYA oleh halaman dasbor BK supaya
// portal lain tidak ikut berubah selama menu BK lain belum direvamp.
//
// Beda dengan tema aplikasi: kartu putih bergaris 1px TANPA bayangan, latar halaman putih
// (bukan abu #F0F0F0), hierarki teks nyata (tiga tingkat tinta), radius 12px untuk kartu dan
// tombol, 6px untuk tag.

/** Isi memakai Open Sans, judul memakai Poppins (sesuai prototipe). */
export const FONT_ISI = "'Open Sans', system-ui, -apple-system, sans-serif";
export const FONT_JUDUL = "'Poppins', 'Open Sans', system-ui, sans-serif";

const ID_FONT = 'font-dasbor-bk';

/**
 * Memuat Open Sans + Poppins sekali per sesi, hanya saat dasbor BK dibuka.
 * Sengaja tidak ditaruh di index.html: portal lain tidak memakai kedua font ini,
 * dan tema aplikasi tetap tidak boleh menyebut Poppins (lihat src/theme/typography.test.js).
 */
export const muatFontBk = () => {
  if (typeof document === 'undefined' || document.getElementById(ID_FONT)) return;
  const link = document.createElement('link');
  link.id = ID_FONT;
  link.rel = 'stylesheet';
  link.href =
    'https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700&family=Poppins:wght@500;600&display=swap';
  document.head.appendChild(link);
};

// Skala merek, tinta, dan permukaan persis seperti :root prototipe.
const TERANG = {
  m50: '#F5F5FF',
  m100: '#EAEAFF',
  m200: '#D7D8FF',
  m300: '#BABDFF',
  m400: '#8D90FF',
  m500: '#5E5CE6',
  m600: '#4B48CE',
  m700: '#3C38AD',
  m800: '#2D2C89',
  t9: '#18162D',
  t7: '#3E3D55',
  t5: '#65647E',
  t4: '#9090A4',
  garis: '#E2E2ED',
  kabut: '#F5F5FC',
  penanda: '#FFF4E7',
  kertas: '#FFFFFF',
  darurat: '#D53B45',
  telat: '#C68100',
  sukses: '#1C9765',
  izin: '#008DB7',
  // .btn-p rancangan: merek m500, saat disorot m600 (teks putih, kontras 5:1).
  tombolIsi: '#5E5CE6',
  tombolTekan: '#4B48CE',
};

// Prototipe hanya menyediakan mode terang. Mode gelap diturunkan di sini: skala merek dibalik
// (nilai besar jadi terang) supaya teks merek di atas isian lembut tetap kontras.
const GELAP = {
  m50: '#232B4D',
  m100: '#2C3463',
  m200: '#39408A',
  m300: '#5B5FB8',
  m400: '#7C80DC',
  m500: '#8B89F0',
  m600: '#A3A1F7',
  m700: '#C2C1FB',
  m800: '#DEDDFE',
  t9: '#FFFFFF',
  t7: '#D6DAE3',
  t5: '#A3A9B8',
  t4: '#6B7589',
  garis: '#3A465C',
  kabut: '#313C50',
  penanda: '#4D3A2A',
  kertas: '#2A3447',
  darurat: '#F07178',
  telat: '#E0A33A',
  sukses: '#4ADE9B',
  izin: '#4FC3E8',
  tombolIsi: '#4B48CE',
  tombolTekan: '#3C38AD',
};

/** Token sesuai mode tema aktif. */
export const tokenBk = (theme) => (theme.palette.mode === 'dark' ? GELAP : TERANG);

export const RADIUS = 12; // kartu, tombol, baris yang bisa diklik
export const RADIUS_TAG = 6; // tag, chip faktor
export const JARAK = 28; // jarak antar kartu (prototipe: gap 28px)

/**
 * Titik patah rancangan. Pakai ini, bukan `sm`/`md`/`lg` MUI (600/900/1200) yang tidak sama dengan rancangan.
 * `lebar` 1280, `laci` 1100 (menu jadi laci), `tumpuk` 900, `ponsel` 720, `sempit` 400, `mini` 360.
 */
export const MEDIA_BK = Object.freeze({
  lebar: '(max-width:1280px)',
  laci: '(max-width:1100px)',
  tumpuk: '(max-width:900px)',
  ponsel: '(max-width:720px)',
  sempit: '(max-width:400px)',
  mini: '(max-width:360px)',
  kasar: '(pointer: coarse)',
});

/** Kunci siap pakai untuk `sx`: `{ padding: 24, [PONSEL_BK]: { padding: 16 } }`. */
export const LEBAR_BK = `@media ${MEDIA_BK.lebar}`;
export const LACI_BK = `@media ${MEDIA_BK.laci}`;
export const TUMPUK_BK = `@media ${MEDIA_BK.tumpuk}`;
export const PONSEL_BK = `@media ${MEDIA_BK.ponsel}`;
export const SEMPIT_BK = `@media ${MEDIA_BK.sempit}`;
export const MINI_BK = `@media ${MEDIA_BK.mini}`;
export const KASAR_BK = `@media ${MEDIA_BK.kasar}`;

/** Judul kartu: Poppins 600 18px, 15px di ponsel. */
export const gayaJudul = (t) => ({
  margin: 0,
  font: `600 18px/1.4 ${FONT_JUDUL}`,
  color: t.t9,
  [PONSEL_BK]: { fontSize: 15 },
});

/**
 * Gaya tabel BK (rancangan .kb-t / .pmt-t) untuk `<Box component="table">`: judul kolom selalu rata
 * tengah, sel selain kolom pertama rata tengah di atas 720px.
 */
export const gayaTabelBk = (t) => ({
  width: '100%',
  borderCollapse: 'collapse',
  '& thead th': {
    height: 36,
    padding: '0 10px',
    font: `600 12px/1.4 ${FONT_ISI}`,
    color: t.t5,
    textAlign: 'center',
    borderBottom: `1px solid ${t.garis}`,
  },
  '& tbody td': {
    padding: '14px 10px',
    borderBottom: `1px solid ${t.garis}`,
    verticalAlign: 'middle',
    fontSize: 14,
    fontVariantNumeric: 'tabular-nums',
    color: t.t9,
  },
  '& tbody tr:last-of-type td': { borderBottom: 0 },
  '@media (min-width:721px)': { '& tbody td:not(:first-of-type)': { textAlign: 'center' } },
});

/** Permukaan kartu: putih, garis 1px, radius 12px, tanpa bayangan. */
export const gayaKartu = (t) => ({
  background: t.kertas,
  border: `1px solid ${t.garis}`,
  borderRadius: `${RADIUS}px`,
  minWidth: 0,
});

/** Token sesuai mode tema aktif, untuk dipakai di dalam komponen dasbor BK. */
export const useToken = () => tokenBk(useTheme());

/** Campur dua warna hex: `persenA` bagian `a`, sisanya `b`. Setara color-mix() di prototipe. */
export const campurWarna = (a, b, persenA) => {
  const urai = (h) => {
    const n = h.replace('#', '');
    return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16));
  };
  const [ra, ga, ba] = urai(a);
  const [rb, gb, bb] = urai(b);
  const k = Math.max(0, Math.min(100, persenA)) / 100;
  const campur = (x, y) => Math.round(x * k + y * (1 - k));
  return `#${[campur(ra, rb), campur(ga, gb), campur(ba, bb)]
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
};
