// Perakitan tema tanpa React, supaya uji dapat membangun palet gabungan yang sama dengan aplikasi.
import _ from 'lodash';
import { createTheme } from '@mui/material/styles';
import components from './Components.jsx';
import typography from './Typography.jsx';
import { shadows, darkshadows } from './Shadows.jsx';
import { DarkThemeColors } from './DarkThemeColors.jsx';
import { LightThemeColors } from './LightThemeColors.jsx';
import { baseDarkTheme, baselightTheme } from './DefaultColors.jsx';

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
  theme.components = components(theme);
  return theme;
}
