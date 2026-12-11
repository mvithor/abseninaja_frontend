import { keyframes } from '@mui/material/styles';

// Gaya tema kaca (glassmorphism). Kaca hanya terlihat bila ada latar berwarna di belakangnya, jadi permukaan
// ini dipakai di dalam PanggungGlass. Isi kaca dibuat cukup pekat (78%) agar teks tetap ≥ 4,5:1 bahkan di atas
// bagian latar yang paling jenuh. Pengguna yang meminta transparansi dikurangi (atau browser tanpa
// backdrop-filter) mendapat permukaan nyaris opak.
//
// ATURAN PERFORMA (backdrop-filter adalah bagian paling mahal dari tema ini):
//  1. Hanya permukaan tingkat atas yang memakai blur: ParentCard, KartuBk, KpiTile, header, banner.
//     Kartu bersarang (ChildCard), Paper, tabel, dan input memakai `permukaanKacaRingan`: isi tembus pandang
//     TANPA blur. Jangan menumpuk backdrop-filter di dalam backdrop-filter.
//  2. Latar panggung statis (tanpa animasi dan tanpa `filter`). Latar yang bergerak di belakang elemen
//     backdrop-filter memaksa blur dihitung ulang di setiap frame.
//  3. Radius blur 14px, tanpa `saturate`.
//  4. Animasi masuk hanya sekali saat dipasang (bukan terus-menerus) dan memakai transform/opacity saja.

export const naik = keyframes`
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
`;

/** Masuk bertahap (fade + naik). `backwards`, bukan `both`, supaya transform hover tidak tertimpa setelah selesai. */
export const masukBertahap = (ms = 0) => ({
  '@media (prefers-reduced-motion: no-preference)': {
    animation: `${naik} .45s cubic-bezier(.2,.8,.2,1) backwards`,
    animationDelay: `${ms}ms`,
  },
});

export const RADIUS_KACA = '20px';

/** Gaya permukaan kaca. `kuat` = lebih pekat (panel yang berisi banyak teks). */
export const permukaanGlass = (theme, { kuat = false } = {}) => {
  const gelap = theme.palette.mode === 'dark';
  const isi = gelap ? (kuat ? 'rgba(34,41,66,0.82)' : 'rgba(30,37,62,0.66)') : kuat ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.78)';
  const isiOpak = gelap ? 'rgba(30,37,62,0.97)' : 'rgba(255,255,255,0.96)';
  return {
    backgroundColor: isi,
    backgroundImage: 'none',
    backdropFilter: 'blur(14px)',
    WebkitBackdropFilter: 'blur(14px)',
    border: `1px solid ${gelap ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.8)'}`,
    boxShadow: gelap
      ? '0 10px 34px rgba(0,0,0,0.38), inset 0 1px 0 rgba(255,255,255,0.08)'
      : '0 10px 34px rgba(76,84,180,0.13), inset 0 1px 0 rgba(255,255,255,0.9)',
    '@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))': { backgroundColor: isiOpak },
    '@media (prefers-reduced-transparency: reduce)': {
      backgroundColor: isiOpak,
      backdropFilter: 'none',
      WebkitBackdropFilter: 'none',
    },
  };
};

/**
 * Permukaan kaca RINGAN untuk elemen bersarang: isi tembus pandang + tepi putih, tanpa backdrop-filter.
 * Dipakai di dalam permukaan kaca yang sudah ber-blur supaya blur tidak bertumpuk.
 */
export const permukaanKacaRingan = (theme) => {
  const gelap = theme.palette.mode === 'dark';
  return {
    backgroundColor: gelap ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.58)',
    backgroundImage: 'none',
    border: `1px solid ${gelap ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.85)'}`,
    boxShadow: gelap ? 'none' : '0 2px 10px rgba(76,84,180,0.07)',
  };
};

/** Latar sorot pada baris daftar / item yang di-hover di atas kaca. */
export const sorotKaca = (theme) => (theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.85)');

/** Isi tembus pandang untuk panel bersarang (tanpa blur). Bisa dipakai langsung sebagai nilai sx: `bgcolor: isiKacaRingan`. */
export const isiKacaRingan = (theme) => (theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.55)');

/**
 * Permukaan widget dashboard tingkat atas. Di dalam PanggungGlass menjadi kaca ber-blur; di luar panggung
 * kembali ke kartu solid lama, supaya widget yang dipakai ulang di tempat lain tidak berubah.
 */
export const permukaanWidget = (theme, glass) =>
  glass
    ? { borderRadius: RADIUS_KACA, ...permukaanGlass(theme) }
    : {
        borderRadius: '10px',
        backgroundColor: theme.palette.mode === 'dark' ? theme.palette.action.hover : theme.palette.background.paper,
        boxShadow: theme.shadows[1],
        border: theme.palette.mode === 'dark' ? `1px solid ${theme.palette.divider}` : 'none',
      };
