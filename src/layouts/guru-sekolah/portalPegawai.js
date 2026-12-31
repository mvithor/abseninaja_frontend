// Pengaturan KerangkaAdmin untuk KerangkaPegawai: sama dengan kerangka akun khusus presensi (tanpa hitungan, lonceng, atau
// sumber pencarian; isi seperti di kerangka guru), tetapi menunya memuat juga portal lain akun ini.
import { PORTAL_PRESENSI_SAJA } from './portalPresensi.js';
import useMenuPegawai from './useMenuPegawai.js';

export const PORTAL_PEGAWAI = Object.freeze({ ...PORTAL_PRESENSI_SAJA, useMenu: useMenuPegawai, labelMenu: 'Menu pegawai' });
