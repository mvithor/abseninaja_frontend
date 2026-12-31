// Susunan sidebar portal Waka menurut rancangan (waka.html). Butirnya tetap dari menu Waka yang sudah disaring gerbang
// persona, fitur, dan dukungan server; di sini hanya urutan, judul grup, dan ikon. Butir yang tidak ada di rancangan wajib
// tetap ada, di bawah judul grup Pantau sesudah butir rancangan. Sidebar lama di halaman peran lain tidak berubah.
import { AKAR_WAKA } from '../../theme/admin/rute.js';
import { IKON_MENU } from './ikonMenu.jsx';

const PERANGKAT = `${AKAR_WAKA}/perangkat-ajar`;
const ARSIP = `${AKAR_WAKA}/arsip`;
const LAPORAN = `${AKAR_WAKA}/laporan-kalender`;
const BEBAN = `${AKAR_WAKA}/beban-mengajar`;
const CAKUPAN = `${AKAR_WAKA}/cakupan-tp`;

export const GRUP_PANTAU = 'Pantau';

const IKON_LAYAR = Object.freeze({
  'mata-pelajaran': 'jsmp', 'guru-mapel': 'jsgm', waktu: 'jsjm', 'jadwal-mapel': 'jsjd', 'agenda-akademik': 'jsag',
  sesi: 'ssmon', 'guru-piket': 'sspk', 'guru-pengganti': 'ssgt', 'perizinan-pegawai': 'ssiz',
});
const IKON_INDUK = Object.freeze({ 'Kelas dan Jurusan': 'klsg', 'Kalender dan Waktu': 'klsk' });

const grup = (judul) => ({ navlabel: true, subheader: judul });
const adalahPerangkat = (item) => Boolean(item.children?.some((anak) => anak.href === PERANGKAT));
const berikon = (item, nama) => (item && nama ? { ...item, icon: IKON_MENU[nama] } : item);

/** `menu`: menu Waka hasil `susunMenuPortal` (subjudul, butir, lalu kelompok layar bersama). */
export function susunMenuKerangkaWaka(menu) {
  const daftar = Array.isArray(menu) ? menu : [];
  const batas = daftar.findIndex((item) => item.kelompokWaka);
  const utama = (batas < 0 ? daftar : daftar.slice(0, batas)).filter((item) => !item.subheader);
  const kelompok = (batas < 0 ? [] : daftar.slice(batas))
    .map((item) => berikon(item, IKON_LAYAR[item.layarWaka] ?? IKON_INDUK[item.title]));

  const ambil = (href) => utama.find((item) => item.href === href);
  const dasbor = ambil(AKAR_WAKA);
  const perangkat = utama.find(adalahPerangkat);
  const arsip = ambil(ARSIP);
  const beban = ambil(BEBAN);
  const cakupan = ambil(CAKUPAN);
  const laporan = ambil(LAPORAN);
  const lain = utama.filter((item) => ![dasbor, perangkat, arsip, beban, cakupan, laporan].includes(item));

  const pantau = [
    berikon(dasbor, 'home'),
    perangkat && berikon({ ...perangkat, children: arsip ? [...perangkat.children, arsip] : perangkat.children }, 'buku'),
    // Tanpa induknya, Arsip tetap tampil sebagai butir sendiri.
    !perangkat && arsip,
    berikon(beban, 'beban'),
    berikon(cakupan, 'cakup'),
    berikon(laporan, 'lapor'),
    ...lain,
  ].filter(Boolean);

  return [...(pantau.length ? [grup(GRUP_PANTAU), ...pantau] : []), ...kelompok];
}
