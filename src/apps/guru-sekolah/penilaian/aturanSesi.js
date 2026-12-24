// Aturan murni menu Penilaian: jenis, isian formulir sesi, status, dan bentuk data murid untuk DaftarNilaiMurid.
import { tanggalPanjang } from '../dasbor/ringkasDasbor.js';
import { PESAN_GALAT } from '../penilaian-bersama/galatPenilaian.js';
import { adalahUrlWarisanAman } from '../../../utils/berkas.js';
import { tanggalDiSekolah } from '../../../utils/waktuSekolah.js';

export const JENIS_HARIAN = Object.freeze(['PRAKTIK', 'TES_LISAN', 'TES_TERTULIS']);
export const LABEL_JENIS = Object.freeze({
  PRAKTIK: 'Praktik', TES_LISAN: 'Tes Lisan', TES_TERTULIS: 'Tes Tertulis', PTS: 'Mid Semester', PAS: 'Ujian Semester',
});
export const SARINGAN_JENIS = Object.freeze([
  ['HARIAN', 'Semua harian'], ['PRAKTIK', 'Praktik'], ['TES_LISAN', 'Tes Lisan'], ['TES_TERTULIS', 'Tes Tertulis'],
  ['PTS', 'PTS'], ['PAS', 'PAS'],
]);
export const LABEL_KATEGORI_TUGAS = Object.freeze({ HARIAN: 'Harian', PTS: 'PTS', PAS: 'PAS', PROYEK: 'Proyek' });
export const STATUS_SESI = Object.freeze({
  BELUM_DIBUAT: 'Belum dibuat', BELUM_DINILAI: 'Belum dinilai', SEBAGIAN: 'Sebagian', SELESAI: 'Selesai',
});
export const STATUS_TUGAS = Object.freeze({
  BERLANGSUNG: 'Berlangsung', TANPA_PENGUMPULAN: 'Tanpa pengumpulan', PERLU_DINILAI: 'Perlu dinilai', SELESAI: 'Selesai',
});
export const MAKS_HURUF_JUDUL = 255;
export const BATAS_DAFTAR = 20;

/** PTS dan PAS hanya satu sesi per kelas dan mapel; daftarnya per kelas, bukan per sesi. */
export const satuPerKelas = (jenis) => jenis === 'PTS' || jenis === 'PAS';
export const bacaSaringanJenis = (nilai) => (SARINGAN_JENIS.some(([k]) => k === nilai) ? nilai : 'HARIAN');
export const jenisDiminta = (saringan) => (saringan === 'HARIAN' ? JENIS_HARIAN.join(',') : saringan);

/** Pesan galat untuk layar. Penolakan akses memakai kalimat sendiri karena pesan server menyapa pembaca. */
export const pesanLayar = (u) => (u.jenis === 'akses' ? PESAN_GALAT.akses : u.pesan);

export const judulBawaan = (jenis, offering) => (offering
  ? `${LABEL_JENIS[jenis]} - ${offering.mapel?.nama_mapel ?? '-'} - ${offering.kelas?.nama_kelas ?? '-'}`
  : '');

/** Angka batas tuntas: kosong boleh, selain itu bulat 0..100. */
export const kkmSah = (teks) => teks === '' || (/^\d{1,3}$/.test(teks) && Number(teks) <= 100);

/** @returns {Record<string, string>} galat per isian; kosong = boleh dikirim. */
export function periksaSesi({ jenis, offeringId, judul, kkm, tanggal }, hariIni) {
  const galat = {};
  if (!offeringId) galat.offeringId = 'Pilih kelas dan mata pelajaran.';
  const rapi = judul.trim();
  if (!rapi) galat.judul = 'Isi judul penilaian.';
  else if (rapi.length > MAKS_HURUF_JUDUL) galat.judul = `Judul paling panjang ${MAKS_HURUF_JUDUL} huruf.`;
  if (!kkmSah(kkm.trim())) galat.kkm = 'Isi dengan bilangan bulat 0 sampai 100.';
  if (!satuPerKelas(jenis)) {
    if (!tanggal) galat.tanggal = 'Isi tanggal pelaksanaan.';
    else if (tanggal > hariIni) galat.tanggal = 'Tanggal paling lambat hari ini.';
  }
  return galat;
}

export function badanSesi({ jenis, offeringId, judul, kkm, tanggal, deskripsi }, kunci) {
  const badan = { offering_id: offeringId, jenis, judul: judul.trim(), kunci_buat: kunci };
  if (kkm.trim() !== '') badan.kkm = Number(kkm.trim());
  if (!satuPerKelas(jenis)) {
    badan.tanggal = tanggal;
    if (deskripsi.trim()) badan.deskripsi = deskripsi.trim();
  }
  return badan;
}

/** Hanya bidang yang berubah; `null` bila tidak ada. Tanggal kosong tidak dikirim. */
export function ubahanSesi(lama, { judul, tanggal }) {
  const ubah = {};
  if (judul.trim() !== (lama.judul ?? '')) ubah.judul = judul.trim();
  if (tanggal && tanggal !== (lama.tanggal ?? '')) ubah.tanggal = tanggal;
  return Object.keys(ubah).length ? ubah : null;
}

export const bisaHapus = (sesi) => Boolean(sesi.penilaian_id) && sesi.metrics?.sudah_dinilai === 0;

export const teksKemajuan = (metrics) => (metrics
  ? `${metrics.sudah_dinilai ?? 0} dari ${metrics.total_siswa ?? 0} murid dinilai`
  : '');

export const tanggalTampil = (nilai, zona) => {
  const ymd = tanggalDiSekolah(nilai, zona);
  return ymd ? tanggalPanjang(ymd) : '';
};

export function alasanBacaSaja({ terkunci, status, bisaDiisi }) {
  if (terkunci) return 'Semester ini sudah dikunci, nilai hanya bisa dibaca.';
  if (status === 'ARCHIVED') return 'Tugas ini sudah diarsipkan, nilainya hanya bisa dibaca.';
  if (status === 'DRAFT') return 'Tugas ini masih draf, belum bisa dinilai.';
  if (bisaDiisi === false) return 'Penilaian ini hanya bisa dibaca.';
  return '';
}

export const muridTugas = (roster) => (roster ?? []).map((r) => ({
  id: r.siswa_id,
  nama: r.nama,
  angka: r.score ?? null,
  catatan: r.feedback ?? null,
  submitted_at: r.submitted_at ?? null,
  is_late: Boolean(r.is_late),
  jawaban_text: r.jawaban_text ?? null,
  jawaban_link: r.jawaban_link ?? null,
  lampiran: r.lampiran ?? [],
}));

export const muridSesi = (data) => (data ?? []).map((r) => ({
  id: r.siswa_id, nama: r.nama, angka: r.nilai ?? null, catatan: r.catatan ?? null,
}));

/** Sesudah nilai pertama, server mengunci tenggat, judul, dan nilai maksimal tugas (kontrak 10.8). */
export const belumAdaNilai = (roster) => !(roster ?? []).some((r) => r.score !== null && r.score !== undefined);

export const adaJawaban = (m) => Boolean(m.jawaban_text || m.jawaban_link || m.lampiran?.length);

/** Data lama bisa berisi apa saja: hanya http dan https yang boleh menjadi tautan (kontrak bagian 7). */
export const tautanAman = (teks) => (adalahUrlWarisanAman(teks) ? teks.trim() : null);

/** "Sudah mengumpulkan" berarti `submitted_at` terisi, bukan sekadar ada barisnya (kontrak 10.5). */
export function statusKumpul(m, zona) {
  if (!m.submitted_at) return 'Belum mengumpulkan';
  const tanggal = tanggalTampil(m.submitted_at, zona);
  return `Mengumpulkan ${tanggal}${m.is_late ? ' (terlambat)' : ''}`;
}

/** Galat isian dialog ubah; kosong bila boleh disimpan. Tanggal lama yang tidak disentuh tidak diperiksa ulang. */
export function periksaUbah(sesi, { judul, tanggal }, hariIni) {
  if (!String(judul).trim()) return 'Isi judul penilaian.';
  if (sesi.tanggal && !tanggal) return 'Isi tanggal pelaksanaan.';
  if (tanggal && tanggal !== sesi.tanggal && tanggal > hariIni) return 'Tanggal pelaksanaan tidak boleh sesudah hari ini.';
  return '';
}

/**
 * UUID v4 untuk `kunci_buat` (server menolak bentuk lain). `randomUUID` hanya ada di konteks aman (HTTPS atau localhost);
 * `getRandomValues` tersedia juga di luar itu.
 */
export function kunciBuat(kripto = globalThis.crypto) {
  if (typeof kripto?.randomUUID === 'function') return kripto.randomUUID();
  const b = kripto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] % 16) + 64;
  b[8] = (b[8] % 64) + 128;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
