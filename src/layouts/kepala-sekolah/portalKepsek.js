// Pengaturan KerangkaAdmin untuk portal kepala sekolah. Pencarian hanya menu, tanpa hitungan izin: sumber admin tidak
// boleh dipanggil dari portal ini. Nilainya tetap, karena hook di dalamnya dipanggil langsung.
import { AKAR_KEPSEK, pakaiIsiDesainKepsek } from '../../theme/admin/rute.js';
import { labelJabatanKepala } from '../../utils/sekolahSesi.js';
import useMenuKepsek from './useMenuKepsek.js';
import LoncengNotifikasi from '../../apps/guru-sekolah/notifikasi/LoncengNotifikasi.jsx';

const TANPA_HITUNGAN = Object.freeze({});
const TANPA_SUMBER = Object.freeze({ kataTertunda: '', sumber: Object.freeze({}) });

export const PORTAL_KEPSEK = Object.freeze({
  akar: AKAR_KEPSEK,
  useMenu: useMenuKepsek,
  useHitungan: () => TANPA_HITUNGAN,
  useSumber: () => TANPA_SUMBER,
  hanyaMenu: true,
  teksCari: 'Cari menu',
  labelMenu: 'Menu kepala sekolah',
  labelAkun: (user) => labelJabatanKepala(user?.bentukPendidikan),
  isiDesain: pakaiIsiDesainKepsek,
  kertasPenuh: true,
  // Rancangan kepala sekolah tidak memuat jejak halaman di atas judul.
  tanpaJejak: true,
  Lonceng: LoncengNotifikasi,
});

/** Halaman di luar portal kepala sekolah (Analitik Pembelajaran, Kepala Jurusan, akun): kerangka dan menu sama, isi seperti semula. */
export const PORTAL_KEPSEK_LUAR = Object.freeze({ ...PORTAL_KEPSEK, kertasPenuh: false });
