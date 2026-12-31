// Penyimpanan sinkron dan kepemilikan kunci sesi milik tab ini. Dipisah dari `Store.js` supaya modul yang hanya perlu
// memeriksa kepemilikan (klien HTTP, keluar akun) tidak bergantung pada isi store.
import { buatKepemilikanSesi } from '../utils/kepemilikanSesi';
import { ambilPenyimpananSinkron } from './penyimpananBerpemilik';

export const penyimpananSinkron = ambilPenyimpananSinkron();
export const kepemilikanSesi = buatKepemilikanSesi();
