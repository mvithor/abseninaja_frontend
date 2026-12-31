// Susunan sidebar portal kepala sekolah menurut rancangan. Butirnya tetap dari MenuItemsKepalaSekolah (sudah disaring
// gerbang fitur); di sini hanya kelompok, urutan, dan ikonnya. Sidebar lama di halaman peran lain tidak berubah.
// "Laporan" tidak ada di rancangan, tetapi menunya wajib tetap ada (keputusan pemilik).
import {
  IconBuildingSkyscraper, IconCalendarCheck, IconCalendarStats, IconDashboard, IconFileAnalytics, IconHelp, IconUserX, IconUsers,
} from '@tabler/icons-react';
import { AKAR_KEPSEK } from '../../theme/admin/rute.js';
import { punyaRute } from '../../layouts/admin-sekolah/kelompokMenu.js';
import { IkonKinerjaGuru, IkonSesiMengajar } from '../../layouts/kepala-sekolah/ikonMenu.jsx';

const KELOMPOK = [
  ['Dasbor', [[AKAR_KEPSEK, IconDashboard]]],
  ['Pantauan', [
    [`${AKAR_KEPSEK}/kehadiran-murid`, IconCalendarCheck],
    [`${AKAR_KEPSEK}/sesi`, IkonSesiMengajar],
    [`${AKAR_KEPSEK}/murid-perlu-perhatian`, IconUserX],
    [`${AKAR_KEPSEK}/kinerja-guru`, IkonKinerjaGuru],
    [`${AKAR_KEPSEK}/kehadiran-pegawai`, IconUsers],
    [`${AKAR_KEPSEK}/pmb`, IconBuildingSkyscraper],
  ]],
  ['Laporan', [
    [`${AKAR_KEPSEK}/laporan-bulanan`, IconFileAnalytics],
    [`${AKAR_KEPSEK}/laporan-kalender`, IconCalendarStats],
  ]],
  ['Bantuan', [[`${AKAR_KEPSEK}/bantuan`, IconHelp]]],
];

/** Menu kepala sekolah berkelompok menurut rancangan; kelompok tanpa butir tidak diberi judul. */
export function kelompokRancangan(menu) {
  const perHref = new Map(menu.filter((item) => item.href).map((item) => [item.href, item]));
  return KELOMPOK.flatMap(([label, butir]) => {
    const isi = butir.flatMap(([href, icon]) => (perHref.has(href) ? [{ ...perHref.get(href), icon }] : []));
    return isi.length ? [{ navlabel: true, subheader: label }, ...isi] : [];
  });
}

/** Membuang butir tanpa halaman, dan induk yang tidak punya anak berhalaman. */
export const hanyaBerhalaman = (menu) => menu.flatMap((item) => {
  if (item.subheader) return [item];
  if (!item.children) return punyaRute(item) ? [item] : [];
  const children = hanyaBerhalaman(item.children);
  return children.length ? [{ ...item, children }] : [];
});
