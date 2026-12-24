// Tempel dari Excel ke tabel Nilai: aturan murni untuk pratinjau. Nilai hanya masuk ke isian; menyimpan tetap per kolom.
// Cocokkan nama bila kolom pertama salinan berisi nama murid, selain itu menurut urutan baris daftar. Sel kosong
// dilewati (tidak menghapus nilai).
import { terapkanTempel, uraiTempel } from '../../guru-lad/nilai/tempel.js';
import { bacaAngka } from '../penilaian-bersama/aturanNilai.js';

const kunciNama = (teks) => String(teks ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * @param {object} opsi
 * @param {string} opsi.teks hasil salin Excel
 * @param {Array} opsi.baris baris `GET /nilai/roster` (urutan daftar)
 * @param {Array} opsi.kolom `{ id, nama, maks }`
 * @param {string} opsi.mulai id kolom pertama yang diisi
 * @returns `{ pakaiNama, isi: [{ muridId, nama, kolomId, kolom, lama, baru }], salah: [string], terkunci, terpotong }`
 */
export function susunTempel({ teks, baris, kolom, mulai }) {
  let data = uraiTempel(teks);
  const perNama = new Map();
  baris.forEach((m, i) => {
    const k = kunciNama(m.nama);
    perNama.set(k, perNama.has(k) ? null : i); // null: dua murid senama, tidak ditebak
  });
  const pakaiNama = data.some((b) => perNama.has(kunciNama(b[0])));
  const salah = [];
  let tujuan = data.map((_, i) => i);
  if (pakaiNama) {
    const terpakai = new Set();
    tujuan = data.map((b) => {
      const nama = String(b[0] ?? '').trim();
      const i = perNama.get(kunciNama(nama));
      if (i === undefined) { if (nama !== '') salah.push(`${nama}: tidak ada di daftar murid`); return -1; }
      if (i === null) { salah.push(`${nama}: ada lebih dari satu murid bernama ini`); return -1; }
      if (terpakai.has(i)) { salah.push(`${nama}: muncul dua kali, baris kedua dilewati`); return -1; }
      terpakai.add(i);
      return i;
    });
    data = data.map((b) => b.slice(1));
  }

  const awal = Math.max(0, kolom.findIndex((k) => k.id === mulai));
  const isi = [];
  let terkunci = 0;
  let terpotong = 0;
  data.forEach((sel, n) => {
    if (tujuan[n] < 0) return;
    const hasil = terapkanTempel({
      data: [sel], mulaiBaris: tujuan[n], mulaiKolom: awal, jumlahBaris: baris.length, jumlahKolom: kolom.length,
    });
    terpotong += hasil.terpotong;
    hasil.perubahan.forEach((p) => {
      if (p.teks === '') return;
      const m = baris[p.baris];
      const k = kolom[p.kolom];
      if (m.bisa_diisi?.[k.id] !== true) { terkunci += 1; return; }
      const { angka: nilai, galat } = bacaAngka(p.teks, k.maks);
      if (galat) { salah.push(`${m.nama}, ${k.nama}: "${p.teks}" bukan angka bulat 0 sampai ${k.maks}`); return; }
      isi.push({
        muridId: m.siswa_id, nama: m.nama, kolomId: k.id, kolom: k.nama, lama: m.nilai_per_sesi?.[k.id] ?? null, baru: nilai,
      });
    });
  });
  return { pakaiNama, isi, salah, terkunci, terpotong };
}
