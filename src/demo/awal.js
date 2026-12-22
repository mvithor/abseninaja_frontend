// HARUS menjadi impor pertama di `src/index.jsx`: jam demo terpasang sebelum modul aplikasi dievaluasi.
// Di build tanpa `VITE_DEMO=1` kondisi ini bernilai false, sehingga blok dan modul yang diimpor terbuang.
import { pasangJam } from './jam.js';
import { pasangMeta, pasangPenjagaJaringan } from './penjaga.js';

if (import.meta.env.VITE_DEMO === '1') {
  pasangJam();
  pasangPenjagaJaringan();
  pasangMeta(document);
}
