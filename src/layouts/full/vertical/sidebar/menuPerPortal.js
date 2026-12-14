import MenuitemsSuperAdmin from './MenuItemsSuperAdmin';
import MenuitemsAdminSekolah from './MenuItemsAdminSekolah';
import MenuitemsKepalaJurusan from './MenuItemsKepalaJurusan';
import MenuitemsAdminMitraIndustri from './MenuItemsAdminMitraIndustri';
import MenuitemsGuruSekolah from './MenuItemsGuruSekolah';
import MenuitemsGuruLad from './MenuItemsGuruLad';
import MenuitemsGuruArsip from './MenuItemsGuruArsip';
import MenuitemsKepalaSekolah from './MenuItemsKepalaSekolah';
import MenuitemsWakaKurikulum from './MenuItemsWakaKurikulum';
import MenuitemsGuruBk from './MenuItemsGuruBk';
import MenuitemsAdminKantin from './MenuItemsAdminKantin';
import MenuitemsPresensiPegawai from './MenuItemsPresensiPegawai';

// Peta portal (key di src/portals/registry.js) ke daftar menunya.
// Menu tetap di folder ini; registri sengaja tidak mengimpor menu agar halaman login ringan. Terpisah dari SidebarItems
// supaya kerangka kepala sekolah bisa memakainya tanpa komponen sidebar lama.
export const MENU_BY_PORTAL = {
  'super-admin': MenuitemsSuperAdmin,
  'admin-sekolah': MenuitemsAdminSekolah,
  'kepala-jurusan': MenuitemsKepalaJurusan,
  'guru': MenuitemsGuruSekolah,
  'guru-lad': MenuitemsGuruLad,
  'guru-arsip': MenuitemsGuruArsip,
  'admin-mitra-industri': MenuitemsAdminMitraIndustri,
  'kepala-sekolah': MenuitemsKepalaSekolah,
  'waka-kurikulum': MenuitemsWakaKurikulum,
  'guru-bk': MenuitemsGuruBk,
  'admin-kantin': MenuitemsAdminKantin,
  'presensi-pegawai': MenuitemsPresensiPegawai,
};
