// Layar berdesain baru (guru piket, guru pengganti, sesi) memakai tema admin, yang di portal admin dipasang KerangkaAdmin.
// Portal Waka memakai kerangka lain, jadi temanya dipasang di sini, hanya untuk isi halaman.
import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { Helmet } from 'react-helmet';
import { useSelector } from 'react-redux';
import { Box, ThemeProvider, useTheme } from '@mui/material';
import * as locales from '@mui/material/locale';
import { susunTema } from '../../../theme/susunTema.js';
import { susunTemaAdmin } from '../../../theme/admin/susunTemaAdmin.js';
import { TAUTAN_HURUF } from '../../../theme/admin/token.js';
import { tanpaGerak } from '../../../layouts/admin-sekolah/gayaBersama.js';

const gayaIsi = (theme) => ({
  fontFamily: theme.typography.fontFamily,
  color: theme.admin.warna.tinta900,
  backgroundColor: theme.admin.warna.latarHalaman,
  borderRadius: { xs: 0, sm: '16px' },
  // Di ponsel latar kertas sampai ke tepi layar tanpa menyempitkan isi.
  mx: { xs: -2, sm: 0 },
  px: { xs: 2, sm: 3 },
  py: { xs: 2.5, sm: 3 },
  '& a:focus-visible': { outline: `2px solid ${theme.admin.warna.fokus}`, outlineOffset: 2 },
  // Halaman bersama menarik jarak bawah kerangka admin (mb negatif); di dalam bingkai ini isinya jadi keluar kartu.
  '& > * > *:last-child': { marginBottom: 0 },
  ...tanpaGerak,
});

const BingkaiDesain = ({ children }) => {
  const temaAplikasi = useTheme();
  const { activeTheme, borderRadius, isLanguage } = useSelector((state) => state.customizer);
  // Desain hanya terang: preferensi gelap aplikasi tidak dibawa ke dalam bingkai.
  const tema = useMemo(() => susunTemaAdmin(temaAplikasi.palette.mode === 'dark'
    ? susunTema({
      mode: 'light', namaTema: activeTheme, borderRadius, direction: temaAplikasi.direction, locale: locales[isLanguage],
    })
    : temaAplikasi), [temaAplikasi, activeTheme, borderRadius, isLanguage]);

  return (
    <ThemeProvider theme={tema}>
      <Helmet>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={TAUTAN_HURUF} />
      </Helmet>
      <Box sx={gayaIsi(tema)}>{children}</Box>
    </ThemeProvider>
  );
};

BingkaiDesain.propTypes = { children: PropTypes.node.isRequired };

export default BingkaiDesain;
