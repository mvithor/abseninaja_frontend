// Pilihan warna kotak hari tampilan Tahun yang bergantung pada tema. Dipisah dari KisiTahun.jsx agar kontrasnya dapat
// diuji tanpa React. Tanpa `opacity` (keputusan pemilik): pembeda hanya warna teks dan latar tipis.

/**
 * Teks sekunder yang benar-benar berbeda dari teks utama di kedua mode. Di tema terang `text.secondary` sama dengan
 * `text.primary`, jadi dipakai `grey[500]` (5,48:1 di atas putih); di tema gelap `text.secondary` sudah kontras.
 */
export const warnaTeksSekunderHari = (palette) => (
  palette.mode === 'dark' ? palette.text.secondary : palette.grey[500]
);

/**
 * Gaya sel hari milik bulan sebelum atau sesudah (`.rbc-off-range`) di kalender Bulan (agenda dan libur): hanya warna
 * teks sekunder yang kontras di atas latar `action.hover` milik `.rbc-off-range-bg`. Tanpa `opacity`: garis fokus tombol
 * tanggal dan label tambah tidak ikut memudar.
 * @param palette `theme.palette`
 */
export const gayaHariLuarBulan = (palette) => ({ color: warnaTeksSekunderHari(palette) });

/**
 * Warna teks dan latar satu kotak hari.
 * - biasa: teks utama, tanpa latar.
 * - `libur` (libur mingguan): hanya teks sekunder.
 * - `redup` (di luar semester, tanpa agenda): teks sekunder di atas latar halus `action.hover`, sehingga berbeda dari libur mingguan.
 * - `warna` (hari berisi): latar tipis sifat, teks utama.
 * - `hariIni`: kotak primer, teks `primary.contrastText`.
 * @param palette `theme.palette`
 */
export function warnaKotakHari(palette, { warna = null, hariIni = false, libur = false, redup = false } = {}) {
  if (hariIni) return { color: palette.primary.contrastText, backgroundColor: palette.primary.main };
  if (warna) return { color: palette.text.primary, backgroundColor: palette[warna].light };
  if (redup) return { color: warnaTeksSekunderHari(palette), backgroundColor: palette.action.hover };
  if (libur) return { color: warnaTeksSekunderHari(palette), backgroundColor: 'transparent' };
  return { color: palette.text.primary, backgroundColor: 'transparent' };
}
