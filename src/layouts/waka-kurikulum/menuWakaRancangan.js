// Susunan sidebar portal Waka menurut rancangan (dasbor-waka-kurikulum.html). Butirnya tetap dari menu Waka yang sudah
// disaring gerbang persona, fitur, dan dukungan server; di sini hanya urutan, judul grup, dan ikon. Butir yang tidak ada
// di rancangan wajib tetap ada, di bawah judul grupnya sendiri. Sidebar lama di halaman peran lain tidak berubah.
import { AKAR_WAKA } from '../../theme/admin/rute.js';
import { IkonDasbor, IkonLaporanKalender, IkonPerangkatAjar } from './ikonMenu.jsx';

const PERANGKAT = `${AKAR_WAKA}/perangkat-ajar`;
const ARSIP = `${AKAR_WAKA}/arsip`;
const LAPORAN = `${AKAR_WAKA}/laporan-kalender`;

export const GRUP_PANTAU = 'Pantau';
export const GRUP_TANPA_RANCANGAN = 'Beban dan Cakupan';

const grup = (judul) => ({ navlabel: true, subheader: judul });
const adalahPerangkat = (item) => Boolean(item.children?.some((anak) => anak.href === PERANGKAT));

/** `menu`: menu Waka hasil `susunMenuPortal` (subjudul, butir, lalu kelompok layar bersama). */
export function susunMenuKerangkaWaka(menu) {
  const daftar = Array.isArray(menu) ? menu : [];
  const batas = daftar.findIndex((item) => item.kelompokWaka);
  const utama = (batas < 0 ? daftar : daftar.slice(0, batas)).filter((item) => !item.subheader);
  const kelompok = batas < 0 ? [] : daftar.slice(batas);

  const dasbor = utama.find((item) => item.href === AKAR_WAKA);
  const perangkat = utama.find(adalahPerangkat);
  const arsip = utama.find((item) => item.href === ARSIP);
  const laporan = utama.find((item) => item.href === LAPORAN);
  const lain = utama.filter((item) => ![dasbor, perangkat, arsip, laporan].includes(item));

  const pantau = [
    dasbor && { ...dasbor, icon: IkonDasbor },
    perangkat && {
      ...perangkat, icon: IkonPerangkatAjar, children: arsip ? [...perangkat.children, arsip] : perangkat.children,
    },
    // Tanpa induknya, Arsip tetap tampil sebagai butir sendiri.
    !perangkat && arsip,
    laporan && { ...laporan, icon: IkonLaporanKalender },
  ].filter(Boolean);

  return [
    ...(pantau.length ? [grup(GRUP_PANTAU), ...pantau] : []),
    ...(lain.length ? [grup(GRUP_TANPA_RANCANGAN), ...lain] : []),
    ...kelompok,
  ];
}
