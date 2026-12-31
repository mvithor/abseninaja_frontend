// Pengaturan KerangkaAdmin untuk portal guru. Pencarian hanya menu, tanpa hitungan izin: sumber admin tidak boleh
// dipanggil dari portal ini. Nilainya tetap, karena hook di dalamnya dipanggil langsung. Isi berdesain baru hanya
// Dashboard, Perangkat Ajar, Arsip, Presensi, dan Notifikasi; halaman lain (LAD, Pengumuman, Laporan Kalender) berisi lama.
import { AKAR_GURU, AKAR_GURU_ARSIP, pakaiIsiDesainGuru } from '../../theme/admin/rute.js';
import useMenuGuru from './useMenuGuru.js';
import LoncengNotifikasi from '../../apps/guru-sekolah/notifikasi/LoncengNotifikasi.jsx';

const TANPA_HITUNGAN = Object.freeze({});
const TANPA_SUMBER = Object.freeze({ kataTertunda: '', sumber: Object.freeze({}) });

const DASAR = {
  useMenu: useMenuGuru,
  useHitungan: () => TANPA_HITUNGAN,
  useSumber: () => TANPA_SUMBER,
  hanyaMenu: true,
  teksCari: 'Cari menu',
  labelMenu: 'Menu guru',
  isiDesain: pakaiIsiDesainGuru,
  // Halaman yang belum berdesain tampil seperti semula: latar, jarak, dan tema isinya tidak disentuh.
  kertasPenuh: false,
  tanpaJejak: true,
  Lonceng: LoncengNotifikasi,
};

export const PORTAL_GURU = Object.freeze({ ...DASAR, akar: AKAR_GURU, labelAkun: () => 'Guru' });
/** Akun yang hanya punya portal Arsip: beranda dan tautan logonya ke portal itu. */
export const PORTAL_GURU_ARSIP = Object.freeze({ ...DASAR, akar: AKAR_GURU_ARSIP, labelAkun: () => 'Guru Arsip' });
