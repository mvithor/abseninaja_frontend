// Kerangka portal Orang Tua / Wali: memakai kerangka admin (sidebar 270 px, bilah atas, laci di bawah 1101 px) dengan menu,
// lencana, dan bilah atas milik orang tua. Hanya Beranda yang isinya berdesain baru; halaman lain tampil seperti semula.
import { Outlet, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Box, useMediaQuery } from '@mui/material';
import KerangkaAdmin from 'src/layouts/admin-sekolah/KerangkaAdmin';
import { URL_WALI } from 'src/apps/wali/navWali';
import { rapikanJalur } from 'src/theme/admin/rute';
import { MEDIA, UKURAN } from 'src/theme/admin/token';
import BilahAtasWali from './BilahAtasWali.jsx';
import { useHitunganWali, useMenuWali } from './useMenuWali';

const adalahBeranda = (jalur) => rapikanJalur(jalur) === URL_WALI;
const labelAkun = () => 'Orang tua';

// Jarak isi Beranda menurut rancangan (berbeda dari portal pegawai).
const JARAK_BERANDA = {
  padding: '32px 32px 64px !important',
  '@media (max-width:1100px)': { padding: '24px 20px 48px !important' },
  '@media (max-width:720px)': { padding: '20px 14px 40px !important' },
};

const PORTAL_WALI = Object.freeze({
  akar: URL_WALI,
  useMenu: useMenuWali,
  useHitungan: useHitunganWali,
  labelAkun,
  labelMenu: 'Menu orang tua',
  isiDesain: adalahBeranda,
  jarakDesain: JARAK_BERANDA,
  tanpaJejak: true,
  Bilah: BilahAtasWali,
});

const LayoutWali = () => {
  const { pathname } = useLocation();
  const desktop = useMediaQuery(MEDIA.sidebarTetap, { noSsr: true });
  const ciut = useSelector((state) => Boolean(state.customizer?.isCollapse));
  // Halaman isian punya bilah Simpan yang menempel di bawah layar; lebar sidebar diberikan supaya tidak tertutup.
  const isian = pathname.includes(`${URL_WALI}/isi/`);
  const sisi = desktop ? (ciut ? UKURAN.sidebarCiut : UKURAN.sidebar) : 0;

  return (
    <KerangkaAdmin
      portal={PORTAL_WALI}
      halaman={adalahBeranda(pathname) ? <Outlet /> : (
        <Box
          sx={{
            maxWidth: { xs: 560, lg: 1200 }, mx: 'auto', width: '100%', '--sisi-wali': `${sisi}px`,
            pb: isian ? { xs: 'calc(env(safe-area-inset-bottom) + 120px)', lg: 6 } : 6,
          }}
        >
          <Outlet />
        </Box>
      )}
    />
  );
};

export default LayoutWali;
