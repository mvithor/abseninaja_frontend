// Desain Sesi Mengajar di dalam kerangka kepala sekolah yang lama: tema halaman admin (terang) hanya berlaku di dalam
// kotak ini, di atas kertas putih seperti rancangan. Kerangka, menu, dan halaman lain tidak tersentuh.
import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { Helmet } from 'react-helmet';
import { Box, ThemeProvider, useMediaQuery, useTheme } from '@mui/material';
import * as locales from '@mui/material/locale';
import { susunTema } from '../../../theme/susunTema.js';
import { susunTemaAdmin } from '../../../theme/admin/susunTemaAdmin.js';
import { MEDIA, TAUTAN_HURUF } from '../../../theme/admin/token.js';
import { tanpaGerak } from '../../../layouts/admin-sekolah/gayaBersama.js';

const gaya = (t) => ({
  minWidth: 0,
  p: '32px 32px 48px',
  borderRadius: '12px',
  background: t.admin.warna.kertas,
  color: t.admin.warna.tinta900,
  fontFamily: t.typography.fontFamily,
  // Di ponsel kertasnya selebar layar (jarak tepi Container 16 px).
  [`@media ${MEDIA.ponsel}`]: { mx: '-16px', p: '20px 16px 32px', borderRadius: 0 },
  '& a:focus-visible': { outline: `2px solid ${t.admin.warna.fokus}`, outlineOffset: 2 },
  ...tanpaGerak,
});

const BingkaiDesainSesi = ({ children }) => {
  const customizer = useSelector((state) => state.customizer);
  const temaAplikasi = useTheme();
  const kurangiGerak = useMediaQuery(MEDIA.kurangiGerak, { noSsr: true });
  const gelap = temaAplikasi.palette.mode === 'dark';
  const { activeTheme, borderRadius, isLanguage } = customizer;
  // Desain hanya terang: preferensi gelap tidak ditimpa, halaman ini saja yang dirakit terang.
  const tema = useMemo(() => susunTemaAdmin(gelap
    ? susunTema({
      mode: 'light', namaTema: activeTheme, borderRadius, direction: temaAplikasi.direction, locale: locales[isLanguage],
    })
    : temaAplikasi, { kurangiGerak }), [gelap, temaAplikasi, activeTheme, borderRadius, isLanguage, kurangiGerak]);

  return (
    <>
      <Helmet>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={TAUTAN_HURUF} />
      </Helmet>
      <ThemeProvider theme={tema}>
        <Box sx={gaya}>{children}</Box>
      </ThemeProvider>
    </>
  );
};

BingkaiDesainSesi.propTypes = { children: PropTypes.node.isRequired };

export default BingkaiDesainSesi;
