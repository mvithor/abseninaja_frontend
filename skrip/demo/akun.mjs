// Pembaca akun.txt data contoh. Isinya hanya hidup di memori proses perekam: tidak dicetak dan tidak ditulis ke hasil.
// Bentuk (scripts/coba-lokal/tanam/demo-smp-data.js backend): satu baris `sandi: ...`, lalu blok per akun berisi `email : ...`.

import { POLA_JWT } from './saring.mjs';

export function uraiAkun(teks) {
  const sandi = /^sandi:\s*(\S+)\s*$/m.exec(teks)?.[1] || '';
  if (!sandi) throw new Error('Baris "sandi:" tidak ditemukan di berkas akun.');
  const surel = new Map();
  for (const [alamat] of String(teks).matchAll(/[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+/g)) {
    const lokal = alamat.split('@')[0].toLowerCase();
    if (!surel.has(lokal)) surel.set(lokal, alamat);
  }
  return { sandi, surel };
}

/** Surel untuk isian `akun` di peran.json (bagian sebelum @, atau surel lengkap). null bila akun belum ada. */
export function cariSurel(akun, nama) {
  const bersih = String(nama || '').trim().toLowerCase();
  if (!bersih) return null;
  if (bersih.includes('@')) return [...akun.surel.values()].find((s) => s.toLowerCase() === bersih) || null;
  return akun.surel.get(bersih) || null;
}

/** Penyunting pesan sebelum dicetak: rahasia dan token tidak boleh sampai ke log. */
export function buatPenyunting(rahasia = []) {
  return (teks) => {
    let hasil = String(teks);
    for (const r of rahasia) {
      if (r) hasil = hasil.split(r).join('***').split(encodeURIComponent(r)).join('***');
    }
    return hasil.replace(POLA_JWT, '***');
  };
}
