import _ from 'lodash';
import { createTheme } from '@mui/material/styles';
import { useSelector } from 'react-redux';
import { useEffect } from 'react';
import components from './Components';
import typography from './Typography';
import { shadows, darkshadows } from './Shadows';
import { DarkThemeColors } from './DarkThemeColors';
import { LightThemeColors } from './LightThemeColors';
import * as locales from '@mui/material/locale';
import { baseDarkTheme, baselightTheme } from './DefaultColors';

// Token design system "AbseninAja Guru BK" yang tidak punya tempat di palet MUI. Dibaca lewat `theme.custom`.
const customTokens = (mode) =>
  mode === 'dark'
    ? {
        inkMuted: '#8A97AD', // hanya ikon/penanda non-teks
        track: '#333F55', // jalur meter & skeleton
        borderStrong: '#465670',
        onErrorStrong: '#1B1F3B',
        shadowCard: 'rgba(0,0,0,0.30) 0 0 2px 0, rgba(0,0,0,0.24) 0 12px 24px -4px',
        shadowRaised: 'rgba(0,0,0,0.36) 0 0 2px 0, rgba(0,0,0,0.36) 0 16px 32px -4px',
        radiusSm: 6,
        radiusXs: 3,
      }
    : {
        inkMuted: '#7C8FAC',
        track: '#EAEFF4',
        borderStrong: '#DFE5EF',
        onErrorStrong: '#FFFFFF',
        shadowCard: 'rgba(145,158,171,0.30) 0 0 2px 0, rgba(145,158,171,0.12) 0 12px 24px -4px',
        // Hover kartu yang bisa diklik, drawer, dan dialog.
        shadowRaised: 'rgba(145,158,171,0.30) 0 0 2px 0, rgba(145,158,171,0.24) 0 16px 32px -4px',
        radiusSm: 6,
        radiusXs: 3,
      };

export const BuildTheme = (config = {}) => {
  const themeOptions = LightThemeColors.find((theme) => theme.name === config.theme);
  const darkthemeOptions = DarkThemeColors.find((theme) => theme.name === config.theme);
  const customizer = useSelector((state) => state.customizer);
  const defaultTheme = customizer.activeMode === 'dark' ? baseDarkTheme : baselightTheme;
  const defaultShadow = customizer.activeMode === 'dark' ? darkshadows : shadows;
  const themeSelect = customizer.activeMode === 'dark' ? darkthemeOptions : themeOptions;

  const baseMode = {
    palette: {
      mode: customizer.activeMode,
    },
    shape: {
      borderRadius: customizer.borderRadius,
    },
    shadows: defaultShadow,
    typography: typography,
    custom: customTokens(customizer.activeMode),
  };
  const theme = createTheme(
    _.merge({}, baseMode, defaultTheme, locales[customizer.isLanguage], themeSelect, {
      direction: config.direction,
    }),
  );
  theme.components = components(theme);
  return theme;
};

const ThemeSettings = () => {
  const activDir = useSelector((state) => state.customizer.activeDir);
  const activeTheme = useSelector((state) => state.customizer.activeTheme);
  const theme = BuildTheme({
    direction: activDir,
    theme: activeTheme,
  });
  useEffect(() => {
    document.dir = activDir;
  }, [activDir]);

  return theme;
};

export { ThemeSettings };
