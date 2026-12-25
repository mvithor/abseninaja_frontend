// Menu portal BK menurut rancangan (dasbor-guru-bk.html): butirnya tetap dari MenuItemsGuruBk (urutan rancangan sama), di sini
// hanya ikonnya. Sidebar lama di halaman peran lain tidak berubah.
import { AKAR_BK } from '../../theme/admin/rute.js';
import { IkonBk } from './ikonMenu.js';

const IKON = Object.freeze({
  [AKAR_BK]: IkonBk.dasbor,
  [`${AKAR_BK}/pemetaan-siswa`]: IkonBk.peta,
  [`${AKAR_BK}/perlu-perhatian`]: IkonBk.perhatian,
  [`${AKAR_BK}/pengaduan`]: IkonBk.pengaduan,
  [`${AKAR_BK}/jadwal`]: IkonBk.jadwal,
  [`${AKAR_BK}/jurnal`]: IkonBk.jurnal,
  [`${AKAR_BK}/riwayat-siswa`]: IkonBk.riwayat,
  [`${AKAR_BK}/tim-bk`]: IkonBk.tim,
});

export const susunMenuBk = (menu) => menu.map((item) => (
  item.href && IKON[item.href] ? { ...item, icon: IKON[item.href] } : item
));
