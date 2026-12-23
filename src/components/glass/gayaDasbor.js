import { lighten } from '@mui/material/styles';
import { permukaanGlass } from './glassGaya';

// Gaya visual dashboard bersama (Waka Kurikulum & Guru BK). Referensi: docunentation/dashboard waka/wakadas.png.
// Kartu solid, ikon garis, angka besar, aksen ungu bergaris untuk elemen yang disorot.
export const RADIUS_DASBOR = '12px';
export const UNGU = '#7C7AF5';
export const UNGU_TUA = '#5E5CE6';

/** Isian ungu bergaris diagonal untuk elemen yang sedang disorot (bar aktif, progress bar). */
export const isiBergaris = {
  backgroundColor: UNGU,
  backgroundImage: `repeating-linear-gradient(135deg, rgba(255,255,255,0.16) 0 6px, transparent 6px 12px), linear-gradient(180deg, ${UNGU} 0%, ${UNGU_TUA} 100%)`,
};

export const ORANYE = '#F08C00';
export const ORANYE_TUA = '#D9480F';

/** Isian oranye bergaris: elemen disorot yang menandai "perlu perhatian". */
export const isiBergarisOranye = {
  backgroundColor: ORANYE,
  backgroundImage: `repeating-linear-gradient(135deg, rgba(255,255,255,0.18) 0 6px, transparent 6px 12px), linear-gradient(180deg, ${ORANYE} 0%, ${ORANYE_TUA} 100%)`,
};

/** Oranye pucat untuk elemen grafik "perlu perhatian" yang tidak disorot. */
export const oranyePucat = (mode, kuat = false) =>
  mode === 'dark' ? `rgba(255,176,32,${kuat ? 0.3 : 0.16})` : `rgba(240,140,0,${kuat ? 0.24 : 0.12})`;

/** Lavender pucat untuk elemen grafik yang tidak disorot. `kuat` sedikit lebih pekat. */
export const lavender = (mode, kuat = false) =>
  mode === 'dark' ? `rgba(160,158,255,${kuat ? 0.26 : 0.14})` : `rgba(124,122,245,${kuat ? 0.2 : 0.11})`;

/** Salam sesuai jam di zona waktu sekolah. */
export const salam = (timeZone = 'Asia/Jakarta', now = new Date()) => {
  const jam = Number(new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hour12: false }).format(now)) % 24;
  if (jam < 11) return 'Selamat pagi';
  if (jam < 15) return 'Selamat siang';
  if (jam < 18) return 'Selamat sore';
  return 'Selamat malam';
};

/** Batas atas sumbu Y yang "bulat" (1, 2, 2,5, 5 × 10ⁿ, dibagi 4 garis bantu) supaya label sumbu rapi. */
export const batasAtasSumbu = (maks) => {
  if (maks <= 4) return 4;
  const pangkat = 10 ** Math.floor(Math.log10(maks));
  const langkah = [1, 2, 2.5, 5, 10].map((k) => k * pangkat).find((v) => v * 4 >= maks);
  return langkah * 4;
};

/** Warna teks ungu untuk label yang disorot. */
export const unguTeks = (mode) => (mode === 'dark' ? '#B4B3FF' : '#5E5CE6');

/**
 * Merah untuk tulisan di permukaan solid. Di mode gelap `error.dark` (bahkan `error.main`) tidak mencapai 4,5:1
 * di atas latar hover, sehingga dicerahkan.
 */
export const merahTeks = (palette) => (palette.mode === 'dark' ? lighten(palette.error.main, 0.2) : palette.error.dark);

/** Bilah pil (navigasi tab gaya referensi). */
export const permukaanGlassPil = (theme) => ({ ...permukaanGlass(theme), borderRadius: '999px' });

/** Permukaan kartu portal orang tua. */
export const permukaanDasborRingan = permukaanGlass;

/** Ubin ikon bergaris dengan ikon berwarna (pola ikon kartu referensi). */
export const ubinIkon = (theme, warna, ukuran = 48) => ({
  width: ukuran,
  height: ukuran,
  flexShrink: 0,
  borderRadius: `${Math.min(Math.round(ukuran * 0.3), 12)}px`,
  display: 'grid',
  placeItems: 'center',
  // Warna aksen dipilih untuk latar terang; di mode gelap dicerahkan supaya terbaca di atas paper.
  color: theme.palette.mode === 'dark' ? lighten(warna, 0.5) : warna,
  bgcolor: theme.palette.background.paper,
  border: `1px solid ${theme.palette.divider}`,
});
