// Perakitan tema tanpa React, supaya uji dapat membangun palet gabungan yang sama dengan aplikasi.
import _ from 'lodash';
import { createTheme } from '@mui/material/styles';
import components from './Components.jsx';
import typography from './Typography.jsx';
import { shadows, darkshadows } from './Shadows.jsx';
import { DarkThemeColors } from './DarkThemeColors.jsx';
import { LightThemeColors } from './LightThemeColors.jsx';
import { baseDarkTheme, baselightTheme } from './DefaultColors.jsx';

// Token design system "Abseninaja Guru BK" yang tidak punya tempat di palet MUI. Dibaca lewat `theme.custom`.
const TOKEN_KUSTOM = {
  dark: {
    inkMuted: '#8A97AD', // hanya ikon/penanda non-teks
    track: '#333F55', // jalur meter & skeleton
    borderStrong: '#465670',
    onErrorStrong: '#1B1F3B',
    shadowCard: 'rgba(0,0,0,0.30) 0 0 2px 0, rgba(0,0,0,0.24) 0 12px 24px -4px',
    shadowRaised: 'rgba(0,0,0,0.36) 0 0 2px 0, rgba(0,0,0,0.36) 0 16px 32px -4px',
    radiusSm: 6,
    radiusXs: 3,
  },
  light: {
    inkMuted: '#7C8FAC',
    track: '#EAEFF4',
    borderStrong: '#DFE5EF',
    onErrorStrong: '#FFFFFF',
    shadowCard: 'rgba(145,158,171,0.30) 0 0 2px 0, rgba(145,158,171,0.12) 0 12px 24px -4px',
    // Hover kartu yang bisa diklik, drawer, dan dialog.
    shadowRaised: 'rgba(145,158,171,0.30) 0 0 2px 0, rgba(145,158,171,0.24) 0 16px 32px -4px',
    radiusSm: 6,
    radiusXs: 3,
  },
};

export function susunTema({ mode, namaTema, borderRadius, direction, locale }) {
  const gelap = mode === 'dark';
  const daftar = gelap ? DarkThemeColors : LightThemeColors;

  const baseMode = {
    palette: {
      mode,
    },
    shape: {
      borderRadius,
    },
    shadows: gelap ? darkshadows : shadows,
    typography: typography,
  };
  const theme = createTheme(
    _.merge(
      {},
      baseMode,
      gelap ? baseDarkTheme : baselightTheme,
      locale,
      daftar.find((t) => t.name === namaTema),
      { direction },
    ),
  );
  // Dipasang pada tema jadi, bukan lewat `_.merge`: tema warna dan lokal tidak dapat menimpanya. Salinan baru per tema.
  theme.custom = { ...TOKEN_KUSTOM[gelap ? 'dark' : 'light'] };
  theme.components = components(theme);
  return theme;
}
