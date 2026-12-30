// Pengaturan KerangkaAdmin untuk portal Admin Kantin: pencarian hanya menu kantin, tanpa hitungan izin admin sekolah,
// dan seluruh halaman di bawah /dashboard/admin-kantin memakai tema desain terbaru (terang, flat, Poppins/Open Sans).
import { AKAR_KANTIN, pakaiIsiDesainKantin } from '../../theme/admin/rute.js';
import useMenuKantin from './useMenuKantin.js';

const TANPA_HITUNGAN = Object.freeze({});
const TANPA_SUMBER = Object.freeze({ kataTertunda: '', sumber: Object.freeze({}) });

export const PORTAL_KANTIN = Object.freeze({
  akar: AKAR_KANTIN,
  useMenu: useMenuKantin,
  useHitungan: () => TANPA_HITUNGAN,
  useSumber: () => TANPA_SUMBER,
  hanyaMenu: true,
  teksCari: 'Cari menu kantin',
  labelMenu: 'Menu admin kantin',
  labelAkun: () => 'Admin Kantin',
  isiDesain: pakaiIsiDesainKantin,
  kertasPenuh: true,
  tanpaJejak: true,
});
