// Kerangka portal Orang Tua / Wali: memakai kerangka admin (sidebar 270 px, bilah atas, laci di bawah 1101 px) dengan menu,
// lencana, dan bilah atas milik orang tua. Semua halaman memakai tema desain (terang, huruf, latar kertas) dan jarak isi
// rancangan, selebar ruang yang ada.
import { Outlet } from 'react-router-dom';
import KerangkaAdmin from 'src/layouts/admin-sekolah/KerangkaAdmin';
import { URL_WALI } from 'src/apps/wali/navWali';
import BilahAtasWali from './BilahAtasWali.jsx';
import { jalurMenuWali, useHitunganWali, useMenuWali } from './useMenuWali';

const semuaHalaman = () => true;
const labelAkun = () => 'Orang tua';

// Jarak isi menurut rancangan (berbeda dari portal pegawai).
const JARAK_WALI = {
  padding: '32px 32px 64px !important',
  '@media (max-width:1100px)': { padding: '24px 20px 48px !important' },
  '@media (max-width:720px)': { padding: '20px 14px 40px !important' },
};

const PORTAL_WALI = Object.freeze({
  akar: URL_WALI,
  useMenu: useMenuWali,
  useHitungan: useHitunganWali,
  jalurMenu: jalurMenuWali,
  labelAkun,
  labelMenu: 'Menu orang tua',
  isiDesain: semuaHalaman,
  jarakDesain: JARAK_WALI,
  tanpaJejak: true,
  Bilah: BilahAtasWali,
});

const LayoutWali = () => <KerangkaAdmin portal={PORTAL_WALI} halaman={<Outlet />} />;

export default LayoutWali;
