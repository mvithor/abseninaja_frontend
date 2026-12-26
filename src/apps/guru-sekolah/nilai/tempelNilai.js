// Tempel dari Excel ke tabel Nilai: aturan murni untuk pratinjau. Nilai hanya masuk ke isian; menyimpan tetap per kolom.
// Cara mencocokkan DIPILIH guru, tidak ditebak: menurut nama di kolom pertama, atau angka saja menurut urutan daftar.
// Tempelan yang tidak cocok dengan cara itu ditolak dengan sebutan barisnya, tidak digeser ke murid atau kolom lain.
// Sel kosong dilewati (tidak menghapus nilai).
import { terapkanTempel, uraiTempel } from '../../guru-lad/nilai/tempel.js';
import { bacaAngka } from '../penilaian-bersama/aturanNilai.js';

export const CARA_COCOK = Object.freeze({ NAMA: 'nama', URUTAN: 'urutan' });

const kunciNama = (teks) => String(teks ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
const tampakAngka = (teks) => /^\d+([.,]\d+)?$/.test(teks);
const barisKosong = (sel) => sel.every((t) => t.trim() === '');

/** Sidik sasaran pratinjau: ID dan urutan kolom serta murid (juga daftar per kategori). Berubah berarti pilihan diulang. */
export const sidikSasaran = (kolom, baris) => JSON.stringify([kolom.map((k) => [k.id, k.daftarMurid]), baris.map((m) => m.siswa_id)]);

/** Cara urutan: seluruh blok ditolak bila ada tanda barisnya bergeser. */
function periksaUrutan(data, jumlahMurid) {
  const salah = [];
  if (data.length > jumlahMurid) salah.push(`Tempelan berisi ${data.length} baris, daftar hanya ${jumlahMurid} murid.`);
  data.forEach((sel, i) => {
    const teks = sel.map((t) => t.trim()).find((t) => t !== '' && !tampakAngka(t));
    if (teks !== undefined) salah.push(`Baris ${i + 1}: "${teks}" bukan angka. Salin angka saja, tanpa nama dan judul kolom.`);
  });
  if (data.length > 1 && data.every((sel, i) => sel.length > 1 && sel[0].trim() === String(i + 1))) {
    salah.push('Kolom pertama berisi nomor urut. Salin kolom nilainya saja.');
  }
  return salah;
}

/** Cara nama: tiap baris harus menunjuk tepat satu murid. Baris lain ditolak dengan sebutan. */
function tujuanPerNama(data, baris, salah) {
  const perNama = new Map();
  baris.forEach((m, i) => {
    const k = kunciNama(m.nama);
    perNama.set(k, perNama.has(k) ? null : i); // null: dua murid senama, tidak ditebak
  });
  const muncul = new Map();
  data.forEach((sel) => muncul.set(kunciNama(sel[0]), (muncul.get(kunciNama(sel[0])) ?? 0) + 1));
  const tujuan = data.map((sel, n) => {
    if (barisKosong(sel)) return -1;
    const nama = String(sel[0] ?? '').trim();
    const tolak = (alasan) => { salah.push(`Baris ${n + 1}${nama ? `, "${nama}"` : ''}: ${alasan}`); return -1; };
    if (nama === '') return tolak('nama kosong');
    const i = perNama.get(kunciNama(nama));
    if (i === undefined) return tolak('tidak ada di daftar murid');
    if (i === null) return tolak('ada lebih dari satu murid bernama ini, isi langsung di tabel');
    if (muncul.get(kunciNama(nama)) > 1) return tolak('ditempel lebih dari sekali');
    return i;
  });
  if (tujuan.every((i) => i < 0) && data.some((sel) => perNama.has(kunciNama(sel[1])))) {
    salah.push('Nama ada di kolom kedua. Salin mulai dari kolom nama, tanpa nomor urut.');
  }
  return tujuan;
}

/**
 * @param {object} opsi
 * @param {string} opsi.teks hasil salin Excel
 * @param {Array} opsi.baris baris `GET /nilai/roster` (urutan daftar)
 * @param {Array} opsi.kolom `{ id, nama, maks }`
 * @param {string} opsi.mulai id kolom pertama yang diisi
 * @param {'nama'|'urutan'|''} opsi.cara pilihan guru; kosong berarti belum dipilih
 * @param {(kolomId:string, muridId:string)=>{teks:string, berubah:boolean}} [opsi.sekarang] isian di layar, termasuk draf
 * @returns `{ isi: [{ muridId, nama, kolomId, kolom, lama, belumDisimpan, baru }], salah: [string], terkunci, terpotong }`
 */
export function susunTempel({ teks, baris, kolom, mulai, cara, sekarang }) {
  const hasil = { isi: [], salah: [], terkunci: 0, terpotong: 0 };
  let data = uraiTempel(teks);
  while (data.length > 0 && barisKosong(data[data.length - 1])) data.pop();
  // Kolom awal yang tidak ada di daftar tidak digantikan kolom lain: tidak ada yang masuk.
  const awal = kolom.findIndex((k) => k.id === mulai);
  if (!Object.values(CARA_COCOK).includes(cara) || data.length === 0 || awal < 0) return hasil;

  let tujuan = data.map((_, i) => i);
  if (cara === CARA_COCOK.URUTAN) {
    hasil.salah = periksaUrutan(data, baris.length);
    if (hasil.salah.length > 0) return hasil;
  } else {
    tujuan = tujuanPerNama(data, baris, hasil.salah);
    data = data.map((sel) => sel.slice(1));
  }

  data.forEach((sel, n) => {
    if (tujuan[n] < 0) return;
    const grid = terapkanTempel({
      data: [sel], mulaiBaris: tujuan[n], mulaiKolom: awal, jumlahBaris: baris.length, jumlahKolom: kolom.length,
    });
    hasil.terpotong += grid.terpotong;
    grid.perubahan.forEach((p) => {
      if (p.teks === '') return;
      const m = baris[p.baris];
      const k = kolom[p.kolom];
      if (m.bisa_diisi?.[k.id] !== true) { hasil.terkunci += 1; return; }
      const { angka, galat } = bacaAngka(p.teks, k.maks);
      if (galat) { hasil.salah.push(`${m.nama}, ${k.nama}: "${p.teks}" bukan angka bulat 0 sampai ${k.maks}`); return; }
      const layar = sekarang?.(k.id, m.siswa_id);
      const tersimpan = m.nilai_per_sesi?.[k.id] ?? null;
      let lama = tersimpan;
      if (layar) lama = layar.teks === '' ? null : layar.teks;
      hasil.isi.push({
        muridId: m.siswa_id, nama: m.nama, kolomId: k.id, kolom: k.nama, lama, belumDisimpan: Boolean(layar?.berubah), baru: angka,
      });
    });
  });
  return hasil;
}
