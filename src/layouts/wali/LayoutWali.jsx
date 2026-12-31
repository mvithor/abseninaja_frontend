// Kerangka portal Orang Tua / Wali: memakai kerangka admin (sidebar 270 px, bilah atas, laci di bawah 1101 px) dengan menu,
// lencana, dan bilah atas milik orang tua. Semua halaman memakai tema desain (terang, huruf, latar kertas) dan jarak isi
// rancangan, selebar ruang yang ada.
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import KerangkaAdmin from 'src/layouts/admin-sekolah/KerangkaAdmin';
import { URL_WALI } from 'src/apps/wali/navWali';
import { rapikanJalur } from 'src/theme/admin/rute';
import PenyediaKantinWali from 'src/apps/kantin-gerbang/PenyediaKantinWali';
import BilahAtasWali from './BilahAtasWali.jsx';
import { jalurMenuWali, useHitunganWali, useMenuWali } from './useMenuWali';

const semuaHalaman = () => true;
const labelAkun = () => 'Orang tua';
const URL_KANTIN_WALI = `${URL_WALI}/kantin`;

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
  Penyedia: PenyediaKantinWali,
});

const LayoutWali = () => {
  const terbatasRefund = useSelector((state) => Boolean(state.user?.aksesTerbatasRefund));
  const { pathname } = useLocation();
  // Web #1: akun wali alumni mode akses terbatas hanya boleh mengakses halaman Pengembalian Saldo Kantin.
  if (terbatasRefund && rapikanJalur(pathname) !== URL_KANTIN_WALI) {
    return <Navigate to={URL_KANTIN_WALI} replace />;
  }
  return <KerangkaAdmin portal={PORTAL_WALI} halaman={<Outlet />} />;
};

export default LayoutWali;
