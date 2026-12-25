// Aturan antrean menilai satu murid. Daftar murid satu kelas diminta saat antrean sampai ke kelas itu, tidak di muka.
import { statusNilai } from '../desain/aturanKotakNilai.js';
import { barisUtama, perluBaris, urutkanTugas } from './kelompokTugas.js';

const kosong = (x) => x === null || x === undefined;

/**
 * Urutan id tugas kelas: kelas yang dibuka, lalu yang menurut hitungan daftar masih menunggu, lalu sisanya yang punya
 * pengumpulan (hitungan daftar bisa terlalu kecil karena ikut menghitung nilai murid yang tidak mengumpulkan).
 */
export function urutanKelas(grup, tugasId) {
  const lain = (grup?.baris ?? []).filter((t) => t.id !== tugasId);
  const menunggu = lain.filter((t) => perluBaris(t) > 0);
  const sisa = lain.filter((t) => perluBaris(t) === 0 && (t.metrics?.submissions_submitted ?? 0) > 0);
  return [tugasId, ...[...menunggu, ...sisa].map((t) => t.id)];
}

/** Murid yang mengumpulkan dan belum bernilai; `awal` (dibuka dari rincian) paling depan walau sudah bernilai. */
export function antreanKelas(murid, awal = null) {
  const ids = murid.filter((m) => m.submitted_at && kosong(m.angka)).map((m) => String(m.id));
  if (!awal || !murid.some((m) => String(m.id) === awal)) return ids;
  return [awal, ...ids.filter((id) => id !== awal)];
}

/** Keterangan di bawah kotak nilai besar. `bawah` = perlu ditandai. */
export function keteranganNilai(teks, { kkm = null, maks = 100 } = {}) {
  if (String(teks ?? '').trim() === '') return { teks: `Bebas diisi, 0 sampai ${maks}.`, bawah: false };
  const s = statusNilai(teks, { kktp: kkm, maks });
  if (!s.sah) return { teks: `Isi bilangan 0 sampai ${maks}.`, bawah: true };
  if (kkm === null || kkm === undefined) return { teks: '', bawah: false };
  return { teks: s.bawah ? `Di bawah KKTP ${kkm}.` : `Sudah mencapai KKTP ${kkm}.`, bawah: s.bawah };
}

/** Galat saat "Simpan dan lanjut"; kosong bila boleh lanjut. */
export function galatLanjut(teks, maks = 100) {
  if (String(teks ?? '').trim() === '') return 'Isi nilainya dulu, atau tekan Lewati.';
  return statusNilai(teks, { maks }).sah ? '' : `Isi bilangan 0 sampai ${maks}.`;
}

/** Tugas lain yang masih menunggu dinilai, menurut daftar; `null` bila tidak ada. */
export function tugasBerikutnya(grup, tugasId) {
  const g = urutkanTugas(grup).find((x) => x.status === 'PUBLISHED' && x.perlu > 0 && !x.baris.some((t) => t.id === tugasId));
  return g ? { judul: g.judul, perlu: g.perlu, mode: g.mode, id: barisUtama(g).id } : null;
}
