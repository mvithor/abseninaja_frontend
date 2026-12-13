import { keyframes } from '@mui/material/styles';

// Nama ekspor dipertahankan dari tema kaca lama supaya pemakai tidak berubah; nilainya kini permukaan solid
// (background.paper, garis 1px divider, tanpa bayangan). Animasi masuk hanya sekali saat dipasang dan memakai
// transform/opacity saja.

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

export const RADIUS_KACA = '12px';

/** Permukaan kartu solid. */
export const permukaanGlass = (theme) => ({
  backgroundColor: theme.palette.background.paper,
  backgroundImage: 'none',
  border: `1px solid ${theme.palette.divider}`,
  boxShadow: 'none',
});

/** Permukaan elemen bersarang: sama solidnya dengan kartu. */
export const permukaanKacaRingan = permukaanGlass;

/** Latar sorot pada baris daftar / item yang di-hover. */
export const sorotKaca = (theme) => theme.palette.action.hover;

/** Isi panel bersarang. Bisa dipakai langsung sebagai nilai sx: `bgcolor: isiKacaRingan`. */
export const isiKacaRingan = (theme) => theme.palette.background.paper;

/**
 * Permukaan widget dashboard tingkat atas. Cabang `glass` = kartu solid 12px; selain itu kartu
 * solid lama, supaya widget yang dipakai ulang di tempat lain tidak berubah.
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
