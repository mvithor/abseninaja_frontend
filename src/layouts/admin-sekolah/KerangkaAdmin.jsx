// Kerangka portal Admin Sekolah: sidebar, bilah atas, drawer, dan area isi. Dipilih FullLayout hanya untuk akun admin
// sekolah di /dashboard/admin-sekolah; portal lain tidak melewati berkas ini.
// Desain hanya terang dan tanpa tombol pengaturan tampilan: preferensi gelap TIDAK ditimpa (portal lain tetap
// mengikutinya), tetapi portal ini merakit tema terang sendiri.
import { Fragment, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Helmet } from 'react-helmet';
import { Box, Container, CssBaseline, ThemeProvider, styled, useMediaQuery, useTheme } from '@mui/material';
import * as locales from '@mui/material/locale';
import useGenerasiSesi from 'src/hooks/useGenerasiSesi';
import { susunTema } from '../../theme/susunTema.js';
import { susunTemaAdmin } from '../../theme/admin/susunTemaAdmin.js';
import { kunciHalaman, pakaiIsiDesain } from '../../theme/admin/rute.js';
import { MEDIA, TAUTAN_HURUF } from '../../theme/admin/token.js';
import { tanpaGerak } from './gayaBersama.js';
import SidebarAdmin from './SidebarAdmin.jsx';
import BilahAtasAdmin from './BilahAtasAdmin.jsx';
import useMenuAdmin from './useMenuAdmin.js';
import JejakHalaman from './JejakHalaman.jsx';
import { toggleMobileSidebar } from '../../store/customizer/CustomizerSlice.js';

const Akar = styled('div')({ display: 'flex', minHeight: '100vh', width: '100%' });
// Anak flex: tanpa minWidth 0, isi yang lebar melewati layar dan memunculkan gulir mendatar.
const Utama = styled('div')({ display: 'flex', flexDirection: 'column', flexGrow: 1, minWidth: 0, width: '100%', zIndex: 1 });

// Halaman berdesain baru (hal 2 dan 13): kertas putih, padding 32/32/48 di desktop, 20/16/32 di ponsel.
const gayaIsiDesain = (boxed) => (theme) => ({
  maxWidth: boxed ? `${theme.breakpoints.values.xl}px !important` : '100% !important',
  padding: '32px 32px 48px !important',
  fontFamily: theme.typography.fontFamily,
  color: theme.admin.warna.tinta900,
  [`@media ${MEDIA.ponsel}`]: { padding: '20px 16px 32px !important' },
  '& a:focus-visible': { outline: `2px solid ${theme.admin.warna.fokus}`, outlineOffset: 2 },
  ...tanpaGerak,
});

const KerangkaAdmin = ({ halaman }) => {
  const customizer = useSelector((state) => state.customizer);
  const { pathname } = useLocation();
  const generasiSesi = useGenerasiSesi();
  // Satu pemanggil untuk sidebar dan pencarian.
  const menuItems = useMenuAdmin();
  const temaAplikasi = useTheme();
  const gelap = temaAplikasi.palette.mode === 'dark';
  const { activeTheme, borderRadius, isLanguage } = customizer;
  const temaLuar = useMemo(() => (gelap
    ? susunTema({
      mode: 'light', namaTema: activeTheme, borderRadius, direction: temaAplikasi.direction, locale: locales[isLanguage],
    })
    : temaAplikasi), [gelap, temaAplikasi, activeTheme, borderRadius, isLanguage]);
  const kurangiGerak = useMediaQuery(MEDIA.kurangiGerak, { noSsr: true });
  const desktop = useMediaQuery(MEDIA.sidebarTetap, { noSsr: true });
  const ponsel = useMediaQuery(MEDIA.ponsel, { noSsr: true });
  const tema = useMemo(() => susunTemaAdmin(temaLuar, { kurangiGerak }), [temaLuar, kurangiGerak]);
  const desain = pakaiIsiDesain(pathname);
  const dispatch = useDispatch();
  // Induk yang diklik di jejak halaman, dilayani oleh menu samping.
  const [minta, setMinta] = useState(null);
  const bukaInduk = (id) => {
    setMinta({ id });
    // Di laci, menu baru terlihat sesudah dibuka.
    if (!desktop && !customizer.isMobileSidebar) dispatch(toggleMobileSidebar());
  };

  return (
    <Akar className="mainwrapper">
      {/* Gaya global (latar dan teks body) ikut terang selama portal ini terpasang. */}
      {gelap && <ThemeProvider theme={temaLuar}><CssBaseline /></ThemeProvider>}
      <Helmet>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={TAUTAN_HURUF} />
      </Helmet>
      <ThemeProvider theme={tema}>
        <SidebarAdmin desktop={desktop} menuItems={menuItems} minta={minta} onMintaSelesai={() => setMinta(null)} />
      </ThemeProvider>
      <Utama className="page-wrapper" style={{ backgroundColor: desain ? tema.admin.warna.latarHalaman : temaLuar.palette.background.default }}>
        <ThemeProvider theme={tema}>
          {/* Kata kunci dan hasil milik lingkup sesi lama dibuang bersama pemasangan ulang. */}
          <BilahAtasAdmin key={generasiSesi} desktop={desktop} ponsel={ponsel} menuItems={menuItems} />
        </ThemeProvider>
        {/* Halaman yang belum berdesain menerima tema luar apa adanya: tampilannya tidak berubah. */}
        <ThemeProvider theme={desain ? tema : temaLuar}>
          <Container
            component="main"
            sx={desain
              ? gayaIsiDesain(customizer.isLayout === 'boxed')
              : { maxWidth: customizer.isLayout === 'boxed' ? 'lg' : '100%!important', marginTop: '5px' }}
          >
            <Box sx={desain ? undefined : { minHeight: 'calc(100vh - 200px)', mt: 3 }}>
              <ThemeProvider theme={tema}>
                <JejakHalaman menuItems={menuItems} jalur={pathname} onBukaInduk={bukaInduk} />
              </ThemeProvider>
              <Fragment key={kunciHalaman(pathname)}>{halaman}</Fragment>
            </Box>
          </Container>
        </ThemeProvider>
      </Utama>
    </Akar>
  );
};

KerangkaAdmin.propTypes = { halaman: PropTypes.node.isRequired };

export default KerangkaAdmin;
