// Jam mode demo: `Date` dan `Date.now` digeser ke waktu rekaman lalu tetap berjalan. Data rekaman TIDAK digeser.
// Modul tanpa efek samping: hanya dipasang oleh `awal.js` saat build demo.

export const WAKTU_DEMO = '2026-12-16T10:30:00+07:00';

/**
 * Mengganti `lingkup.Date`. Konstruktor tanpa argumen dan `now()` digeser; bentuk lain diteruskan apa adanya.
 * Prototipe dipakai bersama `Date` asli, jadi `instanceof Date` tetap benar untuk nilai dari kedua konstruktor.
 * @returns {() => void} pemulih (untuk uji)
 */
export function pasangJam(lingkup = globalThis, waktu = WAKTU_DEMO) {
  const Asli = lingkup.Date;
  const selisih = Asli.parse(waktu) - Asli.now();
  const sekarang = () => Asli.now() + selisih;

  function DateDemo(...argumen) {
    // `Date()` tanpa `new` mengembalikan teks waktu sekarang.
    if (!new.target) return new Asli(sekarang()).toString();
    return Reflect.construct(Asli, argumen.length ? argumen : [sekarang()], new.target);
  }
  DateDemo.prototype = Asli.prototype;
  DateDemo.now = sekarang;
  DateDemo.parse = Asli.parse;
  DateDemo.UTC = Asli.UTC;
  // `new tanggal.constructor()` (dipakai pustaka tanggal) ikut memakai jam demo.
  const konstruktorAsli = Asli.prototype.constructor;
  Asli.prototype.constructor = DateDemo;
  lingkup.Date = DateDemo;

  return () => {
    Asli.prototype.constructor = konstruktorAsli;
    lingkup.Date = Asli;
  };
}
