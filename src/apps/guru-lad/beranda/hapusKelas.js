// Penyusun teks dialog "Hapus kelas" dan label pola di tabel Kelas Saya. Fungsi murni tanpa impor selain modul murni
// lain (lihat hapusKelas.test.js), supaya dapat diuji dengan `node --test` tanpa Vite.
//
// Semua ANGKA berasal dari server: DELETE /lad/kelas/:id tanpa ?konfirmasi=hapus selalu dibalas 409 beserta
// `isian_terhapus` (pratinjau tanpa menghapus). Berkas ini hanya menyusun kalimatnya.

import { URUTAN_PRIORITAS, POLA_INFO } from '../evaluasi/penjelasan.js';
import { pesanDariRespons } from '../galat.js';

const n = (x) => Number(x) || 0;

// Hitungan pratinjau yang disebut dialog, menurut kontrak 28.7.1 (operasional.MD): kunci `isian_terhapus` dan sebutannya.
// Urutannya mengikuti kalimat contoh kontrak (nilai SAS sebelum tautan penilaian). Kunci yang tidak dikenal diabaikan
// (server boleh menambah kunci), kunci yang tidak ada dianggap 0 (backend lama belum mengirim kunci baru).
const SEBUTAN_ISIAN = Object.freeze([
  ['siswa', 'murid'],
  ['lingkup_materi', 'bab'],
  ['tp', 'tujuan pembelajaran (TP)'],
  ['proyek', 'proyek'],
  ['nilai_tp', 'nilai TP'],
  ['nilai_proyek', 'nilai proyek'],
  ['pertemuan', 'pertemuan'],
  ['kehadiran', 'catatan kehadiran'],
  ['remedial', 'remedial'],
  ['keputusan_saran', 'keputusan saran'],
  ['nilai_sas', 'nilai SAS'],
  ['tautan_penilaian', 'tautan penilaian'],
]);

const jumlah = (x) => {
  const v = Number(x);
  return Number.isFinite(v) && v > 0 ? Math.trunc(v) : 0;
};

/**
 * Hitungan yang lebih dari 0 menurut urutan kontrak. `pengaturan_nilai` bernilai 1 bila kelas punya pengaturan nilai
 * sendiri, jadi disebut tanpa angka. Tidak pernah menghitung sendiri: semua angka berasal dari server.
 */
export function barisIsian(isian) {
  const i = isian ?? {};
  const baris = SEBUTAN_ISIAN
    .filter(([kunci]) => jumlah(i[kunci]) > 0)
    .map(([kunci, sebutan]) => ({ kunci, teks: `${jumlah(i[kunci])} ${sebutan}` }));
  if (jumlah(i.pengaturan_nilai) > 0) baris.push({ kunci: 'pengaturan_nilai', teks: 'pengaturan nilai kelas' });
  return baris;
}

/** "a", "a dan b", "a, b, dan c". */
const gabung = (butir) => {
  if (butir.length <= 2) return butir.join(' dan ');
  return `${butir.slice(0, -1).join(', ')}, dan ${butir.at(-1)}`;
};

/**
 * Nama dan mapel yang disebut dialog: dari `kelas` jawaban pratinjau bila ada (server yang menyebutnya, tanpa menebak),
 * jatuh ke kelas dari daftar. Backend lama tidak mengirim `kelas`.
 */
export function kelasDialog(dariPratinjau, dariDaftar) {
  const teks = (x, cadangan) => (typeof x === 'string' && x.trim() ? x : cadangan);
  return {
    nama_kelas: teks(dariPratinjau?.nama_kelas, dariDaftar?.nama_kelas),
    mapel: teks(dariPratinjau?.mapel, dariDaftar?.mapel),
  };
}

/** Judul dialog, kalimat pertama kontrak: "Hapus kelas VII Lepas (Fikih)?". */
export const judulHapusKelas = (k) => `Hapus kelas ${k.nama_kelas} (${k.mapel})?`;

/** Kalimat isi: apa yang hilang selamanya, atau kalimat kelas kosong. Keduanya menyebut bahwa data tidak dapat dikembalikan. */
export function kalimatHilang(isian) {
  const baris = barisIsian(isian);
  if (baris.length === 0) return 'Kelas ini belum berisi apa pun, tetapi tetap tidak dapat dikembalikan.';
  return `Yang akan hilang selamanya: ${gabung(baris.map((b) => b.teks))}. Data yang sudah dihapus tidak dapat dikembalikan.`;
}

/** Ajakan konfirmasi, kalimat terakhir kontrak. */
export const kalimatKetik = (nama) => `Ketik ${nama} untuk melanjutkan.`;

/** Seluruh kalimat kontrak menjadi satu teks (judul, isi, ajakan), untuk pembacaan dan uji kata per kata. */
export const kalimatPeringatan = (k, isian) => [judulHapusKelas(k), kalimatHilang(isian), kalimatKetik(k.nama_kelas)].join(' ');

/** Tambahan bagi kelas dari jadwal Abseninaja yang lepas (`sambungan.lepas_pada` bukan null). */
export const kalimatLepas = (kelas) => (kelas?.sambungan?.lepas_pada
  ? 'Bila Bapak atau Ibu kelak kembali mengajar kelas ini, kelas yang muncul lagi dari Abseninaja berisi murid saja, tanpa nilai dan struktur yang dihapus ini.'
  : null);

/** Tambahan bagi akun sekolah bila ada murid (hitungan seluruh baris murid kelas itu menurut server). */
export const kalimatMuridSekolah = (akunSekolah, isian) => (akunSekolah && jumlah(isian?.siswa) > 0
  ? 'Murid di kelas ini juga ikut terhapus dari LAD (data di Abseninaja tidak berubah).'
  : null);

/** Nama kelas yang diketik cocok dengan nama kelas: spasi di tepi dan huruf besar-kecil tidak dipersoalkan. */
export function namaCocok(diketik, namaKelas) {
  const a = String(diketik ?? '').trim().toLowerCase();
  const b = String(namaKelas ?? '').trim().toLowerCase();
  return a.length > 0 && a === b;
}

/**
 * Kalimat sukses setelah kelas terhapus: "Kelas 8A · Bahasa Arab dihapus." Jawaban 200 memuat `dihapus` (bentuk sama
 * dengan `isian_terhapus`): itulah yang benar-benar terhapus. Bila berbeda dari pratinjau (guru atau sinkron mengubah
 * kelas di antaranya), angka dari 200 ikut ditampilkan; bila sama atau tidak ada, pesannya biasa.
 */
export function pesanKelasDihapus(k, dihapus, pratinjau) {
  const dasar = `Kelas ${k.nama_kelas} · ${k.mapel} dihapus.`;
  if (!selisihHapus(dihapus, pratinjau)) return dasar;
  const baris = barisIsian(dihapus);
  const isi = baris.length ? gabung(baris.map((b) => b.teks)) : 'tidak ada isian';
  return `${dasar} Angka yang benar-benar terhapus, berbeda dari pratinjau karena kelas berubah di antaranya: ${isi}.`;
}

/** Benar bila angka `dihapus` dari jawaban 200 berbeda dari pratinjau, sehingga pesan sukses memuat angka dan tidak boleh lenyap sendiri. */
export function selisihHapus(dihapus, pratinjau) {
  if (!dihapus || !pratinjau || typeof dihapus !== 'object') return false;
  return [...SEBUTAN_ISIAN.map(([kunci]) => kunci), 'pengaturan_nilai']
    .some((kunci) => jumlah(dihapus[kunci]) !== jumlah(pratinjau[kunci]));
}

/**
 * Galat 404 saat menghapus berarti server tidak menemukan kelas itu: terhapus dari tab lain, atau permintaan
 * sebelumnya sampai ke server tetapi balasannya hilang. Tampilan TIDAK boleh menyebutnya "berhasil dihapus":
 * 404 juga muncul bila server belum memuat rute hapus kelas. Ia hanya memperbarui daftar dan memberi tahu guru.
 */
export const kelasTidakDitemukan = (error) => error?.response?.status === 404;

export const pesanKelasTidakDitemukan = (k) => `Kelas ${k.nama_kelas} · ${k.mapel} tidak ditemukan di server. Daftar kelas sudah diperbarui.`;

const pesanGalatHapus = (error) => (error?.response?.data
  ? pesanDariRespons(error.response.data)
  : (error?.message === 'Network Error' ? 'Tidak dapat terhubung ke server.' : 'Terjadi kesalahan. Coba lagi.'));
// Pesan server (msg kontrak 28.7) boleh tanpa titik akhir; kalimat berikutnya tidak boleh menempel padanya.
const akhiriKalimat = (teks) => { const t = String(teks).trim(); return /[.!?]$/.test(t) ? t : `${t}.`; };
const PESAN_KELAS_CONTOH = 'Kelas contoh tidak dapat dihapus.';
const terkunciAbsenin = (error) => error?.response?.status === 409 && error.response.data?.kode === 'TERKUNCI_ABSENIN';

/**
 * Arti galat pada langkah PRATINJAU (DELETE tanpa konfirmasi). Pratinjau yang berhasil justru 409 beserta
 * `isian_terhapus` (dan `kelas` pada backend baru); 409 tanpa itu adalah penolakan (kelas contoh, atau terkunci).
 */
export function tafsirPratinjau(error) {
  const r = error?.response;
  if (r?.status === 404) return { jenis: 'tidak_ada' };
  if (r?.status === 409 && r.data?.isian_terhapus && typeof r.data.isian_terhapus === 'object') {
    return { jenis: 'isian', isian: r.data.isian_terhapus, kelas: r.data.kelas ?? null };
  }
  // `tolak`: penolakan dengan pesan sendiri, bukan galat saat menghitung isi kelas.
  if (terkunciAbsenin(error)) return { jenis: 'terkunci', pesan: pesanGalatHapus(error), tolak: true };
  if (r?.status === 409) return { jenis: 'galat', pesan: r.data?.msg || PESAN_KELAS_CONTOH, tolak: true };
  return { jenis: 'galat', pesan: pesanGalatHapus(error) };
}

/**
 * Arti galat pada langkah HAPUS (DELETE?konfirmasi=hapus). `muatUlang`: daftar kelas perlu dimuat ulang. 403
 * `DIKELOLA_ABSENINAJA` tidak berlaku pada hapus kelas (28.7.1), jadi tidak dibedakan di sini.
 * Tanpa jawaban atau 5xx berarti hasil belum pasti: permintaan bisa saja sudah sampai dan menghapus kelas.
 */
export function tafsirHapus(error) {
  const r = error?.response;
  if (r?.status === 404) return { jenis: 'tidak_ada', muatUlang: true };
  if (terkunciAbsenin(error)) {
    return { jenis: 'terkunci', pesan: `${akhiriKalimat(pesanGalatHapus(error))} Daftar kelas diperbarui.`, muatUlang: true };
  }
  if (r?.status === 409) return { jenis: 'galat', pesan: r.data?.msg || PESAN_KELAS_CONTOH, muatUlang: false };
  if (!r || typeof r.status !== 'number' || r.status >= 500) {
    return {
      jenis: 'belum_pasti',
      pesan: 'Hasil penghapusan belum pasti: permintaan mungkin sudah sampai ke server. Daftar kelas dimuat ulang; bila kelas ini masih ada, Hapus kelas boleh dicoba lagi.',
      muatUlang: true,
    };
  }
  return { jenis: 'galat', pesan: pesanGalatHapus(error), muatUlang: false };
}

// Nama pola yang dipendekkan untuk kolom "Pola yang muncul" di Beranda. Tab Perlu Perhatian tetap memakai nama penuh
// (POLA_INFO), karena di sana ada ruang dan pembaca memerlukan arti lengkapnya.
const NAMA_POLA_BERANDA = Object.freeze({
  P1: 'Kesulitan pada TP',
  P3: 'Proyek tidak dikumpulkan',
});

/**
 * Isi kolom "Pola yang muncul": satu entri per pola yang jumlah siswa utamanya lebih dari 0, menurut urutan
 * prioritas tampilan. Hanya pola jenis perhatian yang dihitung (pengayaan bukan peringatan), sama dengan
 * kartu "Perlu perhatian" di sebelahnya, sehingga jumlah semua chip sama dengan angka perhatian kelas.
 */
export function polaMuncul(kartu) {
  const per = kartu?.perhatian_per_pola_utama ?? {};
  return URUTAN_PRIORITAS
    .filter((kode) => POLA_INFO[kode].jenis === 'perhatian' && n(per[kode]) > 0)
    .map((kode) => ({ kode, teks: NAMA_POLA_BERANDA[kode] ?? POLA_INFO[kode].judul, jumlah: n(per[kode]) }));
}
