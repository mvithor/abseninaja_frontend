// Aturan murni tiga Laporan Kalender (pekan efektif, realisasi mengajar, kehadiran semester). Tanpa React dan axios.
// Kontrak: operasional.MD backend bagian 53 dan 57. Semua angka dan "hari ini" berasal dari server; web tidak menghitung
// ulang dan tidak memakai jam perangkat.

import { formatTanggal, labelBulan } from './aturanAgenda.js';

export const TAB = Object.freeze({ pekan: 'pekan', realisasi: 'realisasi', kehadiran: 'kehadiran' });

export const LABEL_TAB = Object.freeze({
  [TAB.pekan]: 'Pekan efektif',
  [TAB.realisasi]: 'Realisasi mengajar',
  [TAB.kehadiran]: 'Kehadiran semester',
});

const SEMUA_TAB = Object.freeze([TAB.pekan, TAB.realisasi, TAB.kehadiran]);

/**
 * Hak tiap portal, mengikuti rute backend. `semester`: alamat daftar semester portal itu; null = backend belum punya
 * daftar semester untuk portal ini, jadi hanya semester aktif. `tingkat`: hanya admin sekolah punya daftar tingkat.
 */
export const PERAN = Object.freeze({
  'admin-sekolah': Object.freeze({
    dasar: '/api/v1/admin-sekolah/laporan', semester: '/api/v1/admin-sekolah/semester-ajaran', tingkat: true, tab: SEMUA_TAB,
  }),
  'waka-kurikulum': Object.freeze({
    dasar: '/api/v1/waka-kurikulum/laporan', semester: '/api/v1/waka-kurikulum/referensi/semester', tingkat: false, tab: SEMUA_TAB,
  }),
  'kepala-sekolah': Object.freeze({
    dasar: '/api/v1/kepala-sekolah/laporan', semester: null, tingkat: false, tab: SEMUA_TAB,
  }),
  // Guru: hanya pekan efektif dan realisasi miliknya. Kehadiran murid satu sekolah tidak dibuka untuk guru.
  guru: Object.freeze({
    dasar: '/api/v1/guru/laporan', semester: '/api/v1/guru/referensi/semester', tingkat: false, tab: Object.freeze([TAB.pekan, TAB.realisasi]),
  }),
});

export const tabAman = (peran, tab) => (PERAN[peran].tab.includes(tab) ? tab : PERAN[peran].tab[0]);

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
});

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
