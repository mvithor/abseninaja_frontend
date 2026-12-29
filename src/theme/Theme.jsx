import { useSelector } from 'react-redux';
import { useEffect } from 'react';
import * as locales from '@mui/material/locale';
import { susunTema } from './susunTema.js';
import { pilihTampilan } from '../store/customizer/tampilanPeran.js';

export const BuildTheme = (config = {}) => {
  const customizer = useSelector(pilihTampilan);
  return susunTema({
    mode: customizer.activeMode,
    namaTema: config.theme,
    borderRadius: customizer.borderRadius,
    direction: config.direction,
    locale: locales[customizer.isLanguage],
  });
};

const ThemeSettings = () => {
  const activDir = useSelector((state) => pilihTampilan(state).activeDir);
  const activeTheme = useSelector((state) => pilihTampilan(state).activeTheme);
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
