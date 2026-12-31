// Aturan murni menu Tugas guru: label, isian formulir, pemeriksaan, badan kirim (kontrak bagian 2, 5, dan 10).
// Label mengikuti aplikasi ponsel. Tenggat selalu "YYYY-MM-DD"; server menaruhnya di akhir hari menurut zona sekolah.
import { hariIniDiZona } from '../../agenda-akademik/aturanAgenda.js';

export const KATEGORI_TUGAS = Object.freeze([['HARIAN', 'Harian'], ['PROYEK', 'Proyek'], ['PTS', 'PTS'], ['PAS', 'PAS']]);
export const SIFAT_TUGAS = Object.freeze([['', 'Tidak ditentukan'], ['INDIVIDU', 'Individu'], ['KELOMPOK', 'Kelompok']]);
export const MODE_PENGUMPULAN = Object.freeze([['FILE', 'Berkas'], ['LINK', 'Tautan'], ['TEXT', 'Di luar aplikasi'], ['MIXED', 'Campuran']]);
export const JENIS_SOAL = Object.freeze([
  ['PILIHAN_GANDA', 'Pilihan Ganda', 'Satu jawaban benar dari beberapa pilihan.'],
  ['PILIHAN_GANDA_KOMPLEKS', 'Pilihan Ganda Kompleks', 'Lebih dari satu jawaban benar.'],
  ['BENAR_SALAH', 'Benar-Salah', 'Menentukan pernyataan benar atau salah.'],
  ['MENJODOHKAN', 'Menjodohkan', 'Memasangkan dua kelompok butir.'],
  ['ISIAN_SINGKAT', 'Isian Singkat', 'Mengisi kata, angka, atau frasa pendek.'],
  ['URAIAN_BEBAS', 'Uraian Bebas', 'Jawaban panjang dengan susunan sendiri.'],
  ['URAIAN_SINGKAT', 'Uraian Singkat', 'Jawaban beberapa kalimat.'],
  ['PENUGASAN_PROYEK', 'Penugasan Proyek', 'Pekerjaan bertahap dengan hasil akhir.'],
  ['PORTOFOLIO', 'Portofolio', 'Kumpulan karya dalam satu periode.'],
  ['PRAKTIK', 'Praktik', 'Unjuk kerja atau keterampilan langsung.'],
]);
export const STATUS_TUGAS = Object.freeze({
  DRAFT: { teks: 'Draf', nada: null },
  PUBLISHED: { teks: 'Terbit', nada: 'm' },
  ARCHIVED: { teks: 'Diarsipkan', nada: 'ms' },
});
export const labelDari = (daftar, kunci) => daftar.find(([k]) => k === kunci)?.[1] ?? kunci ?? '';

export const MAKS_LAMPIRAN = 10;
export const MAKS_MURID_SASARAN = 200;

export const ISIAN_TUGAS_AWAL = Object.freeze({
  offeringIds: Object.freeze([]), judul: '', instruksi: '', kategori: 'HARIAN', sifat: '', kkm: '', jenisSoal: '', mode: 'FILE',
  maksLampiran: '3', tenggat: '', terlambat: false, batasTerlambat: '', nilaiMaks: '', sasaran: 'FULL_CLASS', murid: Object.freeze([]),
});

/** PTS dan PAS pada tugas berarti susulan: murid wajib dipilih. */
export const wajibMuridTertentu = (kategori) => kategori === 'PTS' || kategori === 'PAS';
export const sasaranAkhir = (isian) => (wajibMuridTertentu(isian.kategori) ? 'SELECTED' : isian.sasaran);

export const tanggalDiZona = (iso, zona) => (iso ? hariIniDiZona(zona, new Date(iso)) : '');

/** "15 Des, 19.51" menurut zona sekolah. */
export const waktuDiZona = (iso, zona) => (iso
  ? new Intl.DateTimeFormat('id-ID', { timeZone: zona, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
  : '');

/** Kelas yang dapat diberi tugas dari `list-jadwal`, satu per offering (satu offering dapat punya beberapa jadwal). */
export function kelasDariJadwal(groups = []) {
  const peta = new Map();
  groups.forEach((g) => (g.slots ?? []).forEach((s) => {
    if (s.offering_id && !peta.has(s.offering_id)) {
      peta.set(s.offering_id, { offeringId: s.offering_id, kelas: s.kelas, mapelId: String(g.mapel_id), mapel: g.label });
    }
  }));
  return [...peta.values()].sort((a, b) => a.mapel.localeCompare(b.mapel, 'id') || a.kelas.localeCompare(b.kelas, 'id', { numeric: true }));
}

const teks = (n) => (n === null || n === undefined ? '' : String(n));
const angka = (t) => (String(t).trim() === '' ? null : Number(t));

/** Isian formulir dari rincian atau prefill tugas. */
export function isianDari(data, zona) {
  return {
    offeringIds: data.offering_id ? [data.offering_id] : [],
    judul: data.judul ?? '',
    instruksi: data.instruksi ?? '',
    kategori: data.kategori_tugas ?? 'HARIAN',
    sifat: data.metadata?.jenis_tugas ?? '',
    kkm: teks(data.kkm),
    jenisSoal: data.jenis_soal ?? '',
    mode: data.submission_mode ?? 'FILE',
    maksLampiran: teks(data.max_attachments ?? 3),
    tenggat: data.due_date ?? tanggalDiZona(data.due_at, zona),
    terlambat: Boolean(data.allow_late),
    batasTerlambat: data.late_until_date ?? tanggalDiZona(data.late_until, zona),
    nilaiMaks: teks(data.max_score),
    sasaran: data.target_mode ?? 'FULL_CLASS',
    murid: data.target_siswa_ids ?? [],
  };
}

const ANGKA_PENDEK = /^\d{1,3}$/;

/**
 * @param {object} opsi `hariIni` (zona sekolah), `awal` isian semula saat mengubah, `terbitkan` bila akan diterbitkan,
 *   `sudahTerbit` bila tugas sudah terbit (hanya bidang yang masih boleh diubah yang diperiksa)
 * @returns {Record<string, string>} pesan per bidang; kosong berarti sah
 */
export function periksaTugas(isian, { hariIni, awal = null, terbitkan = false, sudahTerbit = false }) {
  const galat = {};
  const judul = isian.judul.trim();
  if (isian.offeringIds.length === 0) galat.kelas = 'Pilih kelas.';
  if (judul.length < 3 || judul.length > 255) galat.judul = 'Judul 3 sampai 255 huruf.';
  if (!isian.tenggat) galat.tenggat = 'Isi batas pengumpulan.';
  else if (isian.tenggat < hariIni && (!awal || awal.tenggat !== isian.tenggat)) galat.tenggat = 'Batas pengumpulan paling awal hari ini.';
  else if (isian.tenggat < hariIni && terbitkan) galat.tenggat = 'Batas pengumpulan sudah lewat. Ganti tanggalnya sebelum terbit.';
  if (isian.terlambat) {
    if (!isian.batasTerlambat) galat.batasTerlambat = 'Isi batas pengumpulan terlambat.';
    else if (isian.batasTerlambat < isian.tenggat) galat.batasTerlambat = 'Tidak boleh sebelum batas pengumpulan.';
  }
  // Server menerima 0 sampai 100 untuk isian baru atau yang diubah; tugas lama di atas 100 tidak dikirim bila tidak diubah.
  if (isian.nilaiMaks !== '' && awal?.nilaiMaks !== isian.nilaiMaks
    && !(ANGKA_PENDEK.test(isian.nilaiMaks) && Number(isian.nilaiMaks) <= 100)) galat.nilaiMaks = 'Isi bilangan bulat 0 sampai 100.';
  if (sudahTerbit) return galat;

  if (isian.kkm !== '' && !ANGKA_PENDEK.test(isian.kkm)) galat.kkm = 'Isi bilangan bulat, paling banyak 3 digit.';
  if (!ANGKA_PENDEK.test(isian.maksLampiran) || Number(isian.maksLampiran) > MAKS_LAMPIRAN) galat.maksLampiran = `Isi 0 sampai ${MAKS_LAMPIRAN}.`;
  if (sasaranAkhir(isian) === 'SELECTED') {
    if (isian.murid.length === 0) galat.murid = 'Pilih paling sedikit satu murid.';
    else if (isian.murid.length > MAKS_MURID_SASARAN) galat.murid = `Paling banyak ${MAKS_MURID_SASARAN} murid.`;
  }
  return galat;
}

/** Seluruh isi tugas (tanpa offering dan kunci buat). `metadataLama` digabung karena server menggantinya seluruhnya. */
export function badanIsi(isian, metadataLama = null) {
  const sasaran = sasaranAkhir(isian);
  return {
    judul: isian.judul.trim(),
    instruksi: isian.instruksi.trim() || null,
    kategori_tugas: isian.kategori,
    kkm: angka(isian.kkm),
    jenis_soal: isian.jenisSoal || null,
    submission_mode: isian.mode,
    max_attachments: Number(isian.maksLampiran),
    due_at: isian.tenggat,
    allow_late: isian.terlambat,
    late_until: isian.terlambat ? isian.batasTerlambat : null,
    max_score: angka(isian.nilaiMaks),
    target_mode: sasaran,
    target_siswa_ids: sasaran === 'SELECTED' ? [...isian.murid].sort() : null,
    metadata: { ...metadataLama, jenis_tugas: isian.sifat || null, kategori_tugas: isian.kategori },
  };
}

export const badanBuat = (isian, offeringId, kunciBuat) => ({ offering_id: offeringId, ...badanIsi(isian), kunci_buat: kunciBuat });

const BOLEH_SESUDAH_TERBIT = ['judul', 'instruksi', 'due_at', 'allow_late', 'late_until', 'max_score'];
// Server menuntut pasangan ini datang dalam permintaan yang sama.
const PASANGAN = [['allow_late', 'late_until'], ['target_mode', 'target_siswa_ids']];
const beda = (a, b) => JSON.stringify(a) !== JSON.stringify(b);

/**
 * Hanya bidang yang berubah (kontrak 10.2); tenggat lama yang sudah lewat ditolak server walau tidak berubah. `dikirim`:
 * bidang yang sudah pernah dikirim pada percobaan sebelumnya. Isinya di server tidak lagi sama dengan `awal`, jadi tetap
 * ditulis walau guru mengembalikannya.
 */
export function badanUbah(isian, awal, { sudahTerbit = false, metadata = null, dikirim = new Set() } = {}) {
  const lama = badanIsi(awal, metadata);
  const baru = badanIsi(isian, metadata);
  const bidang = sudahTerbit ? BOLEH_SESUDAH_TERBIT : Object.keys(baru);
  const berubah = new Set(bidang.filter((k) => dikirim.has(k) || beda(lama[k], baru[k])));
  PASANGAN.forEach((pasang) => {
    if (pasang.some((k) => berubah.has(k))) pasang.forEach((k) => berubah.add(k));
  });
  const hasil = Object.fromEntries([...berubah].map((k) => [k, baru[k]]));
  if (!sudahTerbit && (dikirim.has('offering_id') || awal.offeringIds[0] !== isian.offeringIds[0])) {
    hasil.offering_id = isian.offeringIds[0];
  }
  return hasil;
}
