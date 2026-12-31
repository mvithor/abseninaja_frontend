// Aturan murni tiga Laporan Kalender (pekan efektif, realisasi mengajar, kehadiran semester). Tanpa React dan axios.
// Kontrak: operasional.MD backend bagian 53 dan 57. Semua angka dan "hari ini" berasal dari server; web tidak menghitung
// ulang dan tidak memakai jam perangkat.

import { JALUR_TINGKAT } from '../admin-sekolah/opsiDropdown.js';
import { formatTanggal, labelBulan } from './aturanAgenda.js';

export const TAB = Object.freeze({ pekan: 'pekan', realisasi: 'realisasi', kehadiran: 'kehadiran' });

export const LABEL_TAB = Object.freeze({
  [TAB.pekan]: 'Pekan efektif',
  [TAB.realisasi]: 'Realisasi mengajar',
  [TAB.kehadiran]: 'Kehadiran semester',
});

const SEMUA_TAB = Object.freeze([TAB.pekan, TAB.realisasi, TAB.kehadiran]);

/**
 * Hak tiap portal, mengikuti rute backend. `semester` dan `tingkat`: alamat daftar pemilihnya. `tabWali`: tab kehadiran
 * hanya muncul bila rute kehadiran wali kelas menjawab (server yang memutuskan, web tidak menebak).
 */
export const PERAN = Object.freeze({
  'admin-sekolah': Object.freeze({
    dasar: '/api/v1/admin-sekolah/laporan',
    semester: '/api/v1/admin-sekolah/semester-ajaran',
    tingkat: JALUR_TINGKAT,
    tab: SEMUA_TAB,
  }),
  'waka-kurikulum': Object.freeze({
    dasar: '/api/v1/waka-kurikulum/laporan',
    semester: '/api/v1/waka-kurikulum/referensi/semester',
    tingkat: '/api/v1/waka-kurikulum/referensi/tingkat',
    tab: SEMUA_TAB,
  }),
  'kepala-sekolah': Object.freeze({
    dasar: '/api/v1/kepala-sekolah/laporan',
    semester: '/api/v1/kepala-sekolah/referensi/semester',
    tingkat: '/api/v1/kepala-sekolah/referensi/tingkat',
    tab: SEMUA_TAB,
  }),
  // Guru: pekan efektif dan realisasi miliknya; kehadiran hanya kelas walinya.
  guru: Object.freeze({
    dasar: '/api/v1/guru/laporan',
    semester: '/api/v1/guru/referensi/semester',
    tingkat: '/api/v1/guru/referensi/tingkat',
    tab: Object.freeze([TAB.pekan, TAB.realisasi]),
    tabWali: true,
  }),
});

/** Tab yang tampil; `wali` = server sudah menjawab rute kehadiran wali kelas. */
export const tabPeran = (peran, wali = false) => (wali && PERAN[peran].tabWali ? SEMUA_TAB : PERAN[peran].tab);
export const tabAman = (tab, tabs) => (tabs.includes(tab) ? tab : tabs[0]);

/** Daftar tingkat: rute referensi memakai `nama`, rute admin `nama_tingkat`. Urutan mengikuti server. */
export const susunPilihanTingkat = (daftar) => (Array.isArray(daftar) ? daftar : [])
  .filter((t) => t && Number.isInteger(t.id))
  .map((t) => ({ id: t.id, nama: t.nama ?? t.nama_tingkat ?? String(t.id) }));

const NAMA_SEMESTER = Object.freeze({ ganjil: 'Ganjil', genap: 'Genap' });

/** "Ganjil 2026/2027". Menerima bentuk referensi (label), daftar admin (TahunAjaran), dan bidang `semester` laporan. */
export function labelSemester(s) {
  if (!s) return '-';
  if (typeof s.label === 'string' && s.label.trim()) return s.label;
  const nama = NAMA_SEMESTER[String(s.semester ?? '').toLowerCase()] ?? s.semester;
  const tahun = s.TahunAjaran?.tahun_ajaran ?? (typeof s.tahun_ajaran === 'string' ? s.tahun_ajaran : s.tahun_ajaran?.nama);
  return [nama, tahun].filter(Boolean).join(' ') || '-';
}

/** Daftar semester dari kedua bentuk server menjadi `{ id, label, aktif }`. */
export const susunPilihanSemester = (daftar) => (Array.isArray(daftar) ? daftar : [])
  .filter((s) => s && typeof s.id === 'string' && s.id)
  .map((s) => ({ id: s.id, label: labelSemester(s), aktif: s.is_aktif === true }));

export const LABEL_PENGGUNAAN = Object.freeze({
  TATAP_MUKA: 'Tatap muka',
  UJIAN_AKHIR: 'Ujian akhir',
  ASESMEN_SUMATIF: 'Asesmen sumatif',
  PENILAIAN_HARIAN: 'Penilaian harian',
  KEGIATAN: 'Kegiatan sekolah',
  ADMINISTRASI: 'Administrasi',
});

/** Penggunaan sebuah pekan; pekan tidak efektif tidak punya penggunaan. */
export const labelPenggunaan = (pekan) => (
  pekan?.efektif ? (LABEL_PENGGUNAAN[pekan.penggunaan] ?? '-') : 'Tidak efektif'
);

export const labelRentangPekan = (pekan) => (
  `${formatTanggal(pekan.mulai, { denganHari: false })} sampai ${formatTanggal(pekan.selesai, { denganHari: false })}`
);

/** true bila pekan terpotong awal atau akhir semester. */
export const pekanTerpotong = (pekan) => pekan.dari !== pekan.mulai || pekan.sampai !== pekan.selesai;

export const labelBulanLaporan = (bulan) => (/^\d{4}-\d{2}$/.test(bulan ?? '') ? labelBulan(bulan) : (bulan ?? '-'));

const bilangan = (n) => (typeof n === 'number' && Number.isFinite(n) ? n : null);

/**
 * Hadir tepat waktu satu baris hitungan kehadiran-semester (murid, kelas, atau total). Kunci `hadir_tepat_waktu` dari server dipakai
 * apa adanya; bila tidak ada atau bukan angka (server lama), diturunkan dari `hadir - terlambat` (`hadir` sudah termasuk terlambat)
 * dan tidak pernah negatif (terlambat negatif dianggap nol, jadi hasil tidak pernah melebihi `hadir`). Tanpa baris atau tanpa `hadir` yang dapat dibaca, hasilnya null. Satu-satunya tempat penurunan ini.
 */
export function hadirTepatWaktu(baris) {
  if (baris === null || typeof baris !== 'object') return null;
  const langsung = bilangan(baris.hadir_tepat_waktu);
  if (langsung !== null) return Math.max(0, langsung);
  const hadir = bilangan(baris.hadir);
  return hadir === null ? null : Math.max(0, hadir - Math.max(0, bilangan(baris.terlambat) ?? 0));
}

/** ", 3 tanpa pemindaian" untuk keterangan hari sekolah kehadiran-semester; kosong bila 0 atau server lama. */
export const keteranganTanpaPemindaian = (data) => (
  data?.hari_tanpa_pemindaian > 0 ? `, ${data.hari_tanpa_pemindaian} tanpa pemindaian` : ''
);

/** Jawaban dengan `hari_ini_menunggu`: persen rentang belum memuat hari ini. */
export const KETERANGAN_HARI_INI_MENUNGGU = 'Hari ini dihitung sesudah jam pulang.';

const ANGKA_PERSEN = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });

/** "87,5%"; null (penyebut nol) menjadi "Belum ada". Angka di bawah 100 tidak pernah dibulatkan menjadi 100. */
export function formatPersen(persen) {
  if (typeof persen !== 'number' || !Number.isFinite(persen)) return 'Belum ada';
  const dibulatkan = Math.round(persen * 10) / 10;
  return `${ANGKA_PERSEN.format(persen < 100 && dibulatkan >= 100 ? 99.9 : dibulatkan)}%`;
}

const PERINGATAN_POLA = 'Pola hari masuk dan libur mingguan belum diatur dengan lengkap, jadi angka dapat keliru. '
  + 'Minta admin sekolah memeriksanya di menu Hari.';

const TEKS_PERINGATAN = Object.freeze({
  SEMESTER_AKTIF_TIDAK_ADA: 'Belum ada semester aktif. Minta admin sekolah mengaktifkan semester.',
  SEMESTER_TANPA_TANGGAL: 'Tanggal semester belum diatur. Minta admin sekolah mengisi tanggal mulai dan selesai semester.',
  SEMESTER_DI_LUAR_BATAS: 'Tanggal semester di luar batas yang dapat dihitung. Minta admin sekolah memeriksa tanggalnya.',
  SEMESTER_TERLALU_PANJANG: 'Semester lebih dari 400 hari, jadi tidak dapat dihitung. Minta admin sekolah memeriksa tanggalnya.',
  SEMESTER_TIDAK_AKTIF: 'Semester ini tidak aktif dan belum selesai, jadi belum ada laporannya.',
  CATATAN_PADA_HARI_TIDAK_WAJIB_KELAS: 'Ada catatan kehadiran pada hari yang tidak wajib bagi kelas itu. Catatan tersebut tidak ikut dihitung.',
  POLA_BELUM_DIATUR: PERINGATAN_POLA,
  POLA_TIDAK_LENGKAP: PERINGATAN_POLA,
  POLA_BERTENTANGAN: PERINGATAN_POLA,
  NAMA_HARI_TIDAK_DIKENAL: PERINGATAN_POLA,
  CATATAN_PADA_SLOT_SESUDAH_JAM_PULANG: 'Ada jam pelajaran sesudah jam pulang pada hari pulang cepat yang tetap diisi guru. '
    + 'Isiannya tersimpan, tetapi jam itu tidak dihitung sebagai jam wajib mengajar.',
});

export const PESAN_CAKUPAN_SEKOLAH = 'Angka ini hanya menghitung agenda untuk seluruh sekolah. Agenda yang khusus satu tingkat '
  + 'atau kelas, seperti ujian kelas akhir, tidak ikut. Pilih tingkat untuk menghitung agenda tingkat itu.';

/**
 * Cakupan pekan efektif. Server tidak memberi tahu apakah ada agenda yang dikecualikan (jawabannya hanya memuat agenda
 * yang dihitung), jadi keterangannya selalu tampil. Agenda satu kelas tetap tidak ikut walau tingkat dipilih.
 */
export function cakupanPekan(tingkatId, namaTingkat) {
  if (tingkatId === null || tingkatId === undefined) return { lencana: 'Seluruh sekolah', pesan: PESAN_CAKUPAN_SEKOLAH };
  const sebutan = namaTingkat ? `tingkat ${namaTingkat}` : 'tingkat yang dipilih';
  return {
    lencana: namaTingkat ? `Tingkat ${namaTingkat}` : 'Tingkat yang dipilih',
    pesan: `Menghitung agenda seluruh sekolah dan agenda ${sebutan}. Agenda yang khusus satu kelas tidak ikut.`,
  };
}

/** Murid mana yang dirangkum laporan kehadiran: kelas wali, satu tingkat, atau seluruh sekolah. */
export function cakupanMurid({ wali, kelasWali, tingkatId, namaTingkat }) {
  if (wali) {
    const kelas = `kelas ${namaKelas(kelasWali)}`;
    return { judul: `Ringkasan ${kelas}`, murid: `seluruh murid ${kelas}` };
  }
  if (tingkatId === null || tingkatId === undefined) return { judul: 'Ringkasan seluruh sekolah', murid: 'seluruh murid' };
  const tingkat = namaTingkat ? `tingkat ${namaTingkat}` : 'tingkat yang dipilih';
  return { judul: `Ringkasan ${tingkat}`, murid: `seluruh murid ${tingkat}` };
}

export const PESAN_RENCANA = 'Semester ini belum dimulai. Angka di bawah adalah rencana dari agenda, libur, dan pola hari yang '
  + 'sudah diisi, jadi masih dapat berubah.';
export const PESAN_BELUM_BERJALAN = 'Semester ini belum dimulai, jadi belum ada angka.';
export const PESAN_ARSIP = 'Semester ini sudah selesai. Angkanya disimpan sebagai arsip.';

/**
 * Kalimat peringatan untuk ditampilkan, tanpa kalimat ganda. `adaAngka` (`total` terisi) membedakan semester belum mulai
 * yang tetap dihitung (rencana) dari yang tanpa angka. Kode yang belum dikenal diabaikan.
 */
export function kalimatPeringatan(peringatan, { adaAngka }) {
  if (!Array.isArray(peringatan)) return [];
  const teks = peringatan.map((kode) => {
    if (kode === 'SEMESTER_BELUM_BERJALAN') return adaAngka ? PESAN_RENCANA : PESAN_BELUM_BERJALAN;
    return TEKS_PERINGATAN[kode] ?? null;
  });
  return [...new Set(teks.filter(Boolean))];
}

export const PESAN_RENTANG_PASANGAN = 'Isi tanggal awal dan tanggal akhir, atau kosongkan keduanya.';
export const PESAN_RENTANG_TERBALIK = 'Tanggal awal tidak boleh sesudah tanggal akhir.';
export const PESAN_RENTANG_LUAR = 'Tanggal harus berada di dalam semester.';

/** Pesan galat rentang realisasi, atau null. Kedua kosong berarti seluruh semester. */
export function pesanRentang({ dari, sampai }, semester) {
  if (!dari && !sampai) return null;
  if (!dari || !sampai) return PESAN_RENTANG_PASANGAN;
  if (dari > sampai) return PESAN_RENTANG_TERBALIK;
  const { tanggal_mulai: mulai, tanggal_selesai: selesai } = semester ?? {};
  if ((mulai && dari < mulai) || (selesai && sampai > selesai)) return PESAN_RENTANG_LUAR;
  return null;
}

export const namaGuru = (baris) => baris?.nama_guru || 'Guru tidak aktif';
export const namaKelas = (baris) => baris?.nama_kelas || 'Tanpa kelas';

/** Pilihan kelas untuk rincian murid, dari baris rekap per kelas (urutan server: tingkat lalu nama). */
export const pilihanKelas = (kelas) => (Array.isArray(kelas) ? kelas : [])
  .filter((k) => k.kelas_id !== null && k.kelas_id !== undefined)
  .map((k) => ({ id: k.kelas_id, nama: namaKelas(k) }));
