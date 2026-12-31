// Pengaturan KerangkaAdmin untuk akun yang hanya mengisi presensi pegawai: menu Presensi dan Unduh. Sesi presensi terbatas
// hanya boleh memanggil rute /api/v1/presensi-pegawai, jadi tidak ada sumber pencarian, hitungan, lonceng, atau kueri menu.
import {
  AKAR_PRESENSI_PEGAWAI, RUTE_UNDUH_PRESENSI, pakaiIsiDesainPresensi,
} from '../../theme/admin/rute.js';
import { IkonPresensiHariIni, IkonUnduh } from './ikonMenu.jsx';

export const MENU_PRESENSI_SAJA = Object.freeze([
  Object.freeze({ navlabel: true, subheader: 'Presensi Pegawai' }),
  Object.freeze({ id: 'presensi-saya', title: 'Presensi', icon: IkonPresensiHariIni, href: AKAR_PRESENSI_PEGAWAI }),
  Object.freeze({ id: 'presensi-unduh', title: 'Unduh', icon: IkonUnduh, href: RUTE_UNDUH_PRESENSI }),
]);

const TANPA_HITUNGAN = Object.freeze({});
const TANPA_SUMBER = Object.freeze({ kataTertunda: '', sumber: Object.freeze({}) });

export const PORTAL_PRESENSI_SAJA = Object.freeze({
  akar: AKAR_PRESENSI_PEGAWAI,
  useMenu: () => MENU_PRESENSI_SAJA,
  useHitungan: () => TANPA_HITUNGAN,
  useSumber: () => TANPA_SUMBER,
  hanyaMenu: true,
  teksCari: 'Cari menu',
  labelMenu: 'Menu presensi',
  labelAkun: () => 'Pegawai',
  isiDesain: pakaiIsiDesainPresensi,
  kertasPenuh: false,
  tanpaJejak: true,
});
