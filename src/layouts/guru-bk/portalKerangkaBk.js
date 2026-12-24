// Pengaturan KerangkaAdmin untuk portal Guru BK. Sumber data admin tidak boleh dipanggil dari portal ini. Nilainya tetap,
// karena hook di dalamnya dipanggil langsung.
import { PERSONA, hasPersona } from '../../portals/registry.js';
import { AKAR_BK, pakaiIsiDesainBk, pakaiIsiDesainPresensi } from '../../theme/admin/rute.js';
import { MEDIA } from '../../theme/admin/token.js';
import BilahAtasBk from './BilahAtasBk.jsx';
import LoncengNotifikasi from '../../apps/guru-sekolah/notifikasi/LoncengNotifikasi.jsx';
import { gayaPanelCari, susunHasilBk, teksCariKosong } from './pencarianBk.js';
import useHitunganBk from './useHitunganBk.js';
import useMenuBk from './useMenuBk.js';
import useSumberPencarianBk from './useSumberPencarianBk.js';

const LEBAR_SEDANG = '@media (max-width:1100px)';
const PONSEL = `@media ${MEDIA.ponsel}`;

// Jarak isi rancangan (.ct): 32/32/48, sedang 24/20/48, ponsel mengikuti lebar layar.
const jarakDesain = {
  padding: '32px 32px 48px !important',
  [LEBAR_SEDANG]: { padding: '24px 20px 48px !important' },
  [PONSEL]: { padding: 'clamp(20px,6vw,28px) clamp(14px,4.2vw,18px) 40px !important' },
};

export const PORTAL_KERANGKA_BK = Object.freeze({
  akar: AKAR_BK,
  useMenu: useMenuBk,
  useHitungan: useHitunganBk,
  useSumber: useSumberPencarianBk,
  susunHasil: susunHasilBk,
  // Rancangan menampilkan pintasan begitu kolom cari difokuskan, sebelum ada kata kunci.
  bukaKosong: true,
  judulKosong: 'Pintasan',
  teksKosong: teksCariKosong,
  // Guru dan pegawai tidak punya endpoint pencarian untuk BK, jadi tidak disebut.
  teksCari: 'Cari murid, kelas, atau menu',
  gayaPanel: gayaPanelCari,
  labelMenu: 'Menu Guru BK',
  labelAkun: (user) => (hasPersona(user, PERSONA.KOORDINATOR_BK) ? 'Koordinator BK' : 'Guru BK'),
  isiDesain: pakaiIsiDesainBk,
  jarakDesain,
  Bilah: BilahAtasBk,
  Lonceng: LoncengNotifikasi,
  // Rancangan BK tidak memuat jejak halaman di atas judul.
  tanpaJejak: true,
});

/** Presensi dan Unduh di kerangka BK: menu, bilah, dan pencarian tetap; latar, jarak, dan tema isinya sama dengan di kerangka guru. */
export const PORTAL_BK_PRESENSI = Object.freeze({
  ...PORTAL_KERANGKA_BK, isiDesain: pakaiIsiDesainPresensi, jarakDesain: undefined,
});
