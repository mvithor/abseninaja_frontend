// Pengaturan KerangkaAdmin untuk portal Waka Kurikulum. Sumber data admin tidak boleh dipanggil dari portal ini. Nilainya
// tetap, karena hook di dalamnya dipanggil langsung.
import { AKAR_WAKA, pakaiIsiDesainPresensi, pakaiIsiDesainWaka } from '../../theme/admin/rute.js';
import { MEDIA } from '../../theme/admin/token.js';
import useHitunganWaka from './useHitunganWaka.js';
import useMenuWaka from './useMenuWaka.js';
import LoncengNotifikasi from '../../apps/guru-sekolah/notifikasi/LoncengNotifikasi.jsx';

const LEBAR_SEDANG = '@media (max-width:1100px)';
const PONSEL = `@media ${MEDIA.ponsel}`;

// Jarak isi rancangan (.ct): 32/32/64, sedang 24/20/48, ponsel 20/14/40.
const jarakDesain = {
  padding: '32px 32px 64px !important',
  [LEBAR_SEDANG]: { padding: '24px 20px 48px !important' },
  [PONSEL]: { padding: '20px 14px 40px !important' },
};

// Bilah atas rancangan (.tb): jarak antar tombol 8 (ponsel 4), tepi 32, sedang 16, ponsel 4.
const gayaBilah = {
  gap: '8px',
  [LEBAR_SEDANG]: { paddingLeft: '16px', paddingRight: '16px' },
  [PONSEL]: { gap: '4px', paddingLeft: '4px', paddingRight: '4px' },
};

export const PORTAL_KERANGKA_WAKA = Object.freeze({
  akar: AKAR_WAKA,
  useMenu: useMenuWaka,
  useHitungan: useHitunganWaka,
  labelMenu: 'Menu Waka Kurikulum',
  labelAkun: () => 'Waka Kurikulum',
  isiDesain: pakaiIsiDesainWaka,
  jarakDesain,
  Lonceng: LoncengNotifikasi,
  // Rancangan Waka tidak memuat pencarian di bilah atas maupun jejak halaman di atas judul.
  tanpaCari: true,
  gayaBilah,
  tanpaJejak: true,
});

/** Presensi dan Unduh di kerangka Waka: menu dan bilah tetap; latar, jarak, dan tema isinya sama dengan di kerangka guru. */
export const PORTAL_WAKA_PRESENSI = Object.freeze({
  ...PORTAL_KERANGKA_WAKA, isiDesain: pakaiIsiDesainPresensi, jarakDesain: undefined,
});
