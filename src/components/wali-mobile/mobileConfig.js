// Konfigurasi & helper murni fitur pemantauan orang tua (PRD Frontend Mobile Wali).
// API-nya `/api/v1/mobile/wali-siswa`, berbeda dari isian data (`/api/v1/wali`). File ini tanpa React
// dan tanpa axios supaya bisa dites dengan `node --test`.

export const MOBILE_AUTH = '/api/v1/mobile/auth';
export const MOBILE_API = '/api/v1/mobile/wali-siswa';
/** Menyatakan klien mampu memilih anak (backend: src/murid/fitur-wali.js). Dipakai kueri Beranda saja. */
export const TAJUK_PILIH_ANAK = Object.freeze({ 'X-Client-Features': 'wali-pilih-anak-v1' });

// ─── Galat ───────────────────────────────────────────────────────────────────

// PRD §5.3: pesan galat ada di `msg` ATAU `message`, tergantung endpoint.
export const pesanMobile = (err, cadangan = 'Terjadi kesalahan. Silakan coba lagi.') => {
  if (err?.kode === 'TANPA_SESI') return 'Sesi pemantauan belum aktif.';
  const body = err?.response?.data;
  const status = err?.response?.status;
  if (!err?.response) return 'Tidak dapat terhubung ke server. Periksa koneksi internet.';
  if (status >= 500) return 'Server sedang bermasalah. Silakan coba lagi.';
  return (typeof body?.msg === 'string' && body.msg) || (typeof body?.message === 'string' && body.message) || cadangan;
};

const teks = (err) => {
  const b = err?.response?.data;
  return String(b?.msg ?? b?.message ?? '');
};

/**
 * Jenis galat untuk menentukan tampilan (PRD §6.3, §5.2, §8):
 * - `tanpa-sesi`  : token mobile tidak ada (login lama / login mobile gagal) → kartu aktifkan.
 * - `sesi`        : 401, atau 403 sesi habis → keluar ke halaman masuk.
 * - `peran`       : 403 INVALID_ROLE_FOR_MOBILE → pesan, JANGAN logout.
 * - `bukan-utama` : fitur khusus wali utama.
 * - `tanpa-anak`  : wali belum tertaut anak (404 di sebagian endpoint).
 * - `tanpa-kelas` : 422 anak belum punya kelas.
 * - `semester`    : semester aktif belum diatur / belum tersedia.
 * - `lainnya`
 */
export const jenisGalatMobile = (err) => {
  if (err?.kode === 'TANPA_SESI') return 'tanpa-sesi';
  const status = err?.response?.status;
  const body = err?.response?.data || {};
  const pesan = teks(err);
  if (status === 401) return 'sesi';
  if (status === 403) {
    if (body.code === 'INVALID_ROLE_FOR_MOBILE') return 'peran';
    if (/wali utama/i.test(pesan)) return 'bukan-utama';
    if (/login kembali|kadaluarsa|kedaluwarsa/i.test(pesan) || pesan.trim() === 'Akses Ditolak') return 'sesi';
    return 'lainnya';
  }
  if (status === 404) {
    if (/wali utama/i.test(pesan)) return 'bukan-utama';
    if (/tidak ada anak|data anak tidak ditemukan|belum memiliki data anak|belum terhubung dengan siswa/i.test(pesan)) return 'tanpa-anak';
    if (/semester/i.test(pesan)) return 'semester';
    if (/sekolah tidak valid/i.test(pesan)) return 'sesi';
    return 'lainnya';
  }
  if (status === 422 && /kelas/i.test(pesan)) return 'tanpa-kelas';
  if ((status === 400 || status === 500) && /semester/i.test(pesan)) return 'semester';
  return 'lainnya';
};

export const sesiMobileHabis = (err) => jenisGalatMobile(err) === 'sesi';

/** PRD §8 no. 9: sebagian endpoint menjawab 200 `{ anak: [] }` untuk wali tanpa anak. */
export const responsTanpaAnak = (data) => Array.isArray(data?.anak) && data.anak.length === 0 && !Array.isArray(data?.data);

export const PESAN_KEADAAN = {
  'tanpa-anak': 'Belum ada anak yang terhubung dengan akun ini. Silakan hubungi pihak sekolah.',
  'tanpa-kelas': 'Anak belum terdaftar di kelas mana pun. Silakan hubungi pihak sekolah.',
  semester: 'Semester aktif belum diatur oleh sekolah. Data akan muncul setelah semester dibuka.',
  'bukan-utama': 'Fitur ini hanya tersedia untuk wali utama. Bila Bapak/Ibu wali utama anak ini, hubungi sekolah.',
  peran: 'Akun ini tidak diizinkan memakai fitur pemantauan orang tua.',
};

/** "Semester ganjil 2026/2027"; sebagian jawaban tidak membawa tahun ajaran. Spasi bila semesternya tidak ada. */
// Profil perizinan mengirim angka Romawi, endpoint lain mengirim kata.
const SEMESTER_ROMAWI = { I: 'ganjil', II: 'genap' };
export const labelSemester = (s) => (s?.semester ? ['Semester', SEMESTER_ROMAWI[s.semester] || s.semester, s.tahun_ajaran].filter(Boolean).join(' ') : ' ');

// ─── Waktu & tanggal ─────────────────────────────────────────────────────────

/**
 * Satu pemformat jam (PRD §5.3, §8 no. 8). Menerima `07:00:00`, `07:00`, `07.00`, dan rentang
 * `07:00 - 08:30` / `07.00 - 08.30`. Keluaran bergaya Indonesia: `07.00` atau `07.00–08.30`.
 */
export const formatJam = (nilai) => {
  if (nilai == null || nilai === '') return '';
  const s = String(nilai).trim();
  const bagian = s.split(/\s*[-–]\s*/);
  if (bagian.length === 2) {
    const [a, b] = bagian.map(formatJam);
    return a && b ? `${a}–${b}` : s;
  }
  const m = /^(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?$/.exec(s);
  return m ? `${m[1].padStart(2, '0')}.${m[2]}` : s;
};

export const rentangJam = (mulai, selesai) => {
  const a = formatJam(mulai);
  const b = formatJam(selesai);
  return a && b ? `${a}–${b}` : a || b;
};

/** `YYYY-MM-DD`, `DD-MM-YYYY`, atau `DD/MM/YYYY` → `{ y, m, d }` (bulan 1–12). */
export const urai = (s) => {
  const str = String(s || '').trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
  if (m) return { y: +m[1], m: +m[2], d: +m[3] };
  m = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(str);
  if (m) return { y: +m[3], m: +m[2], d: +m[1] };
  return null;
};

export const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/** Tanggal murni (tanpa zona) → "Senin, 8 Des 2026" / "8 Desember 2026". */
export const formatTanggal = (s, { hari = false, panjang = false } = {}) => {
  const t = urai(s);
  if (!t) return s || '';
  const bulan = panjang ? NAMA_BULAN[t.m - 1] : NAMA_BULAN[t.m - 1].slice(0, 3);
  const dasar = `${t.d} ${bulan} ${t.y}`;
  if (!hari) return dasar;
  const idx = new Date(Date.UTC(t.y, t.m - 1, t.d)).getUTCDay();
  return `${NAMA_HARI[idx]}, ${dasar}`;
};

/** Waktu ISO (UTC) → tanggal & jam di zona sekolah. */
export const formatWaktu = (iso, timeZone = 'Asia/Jakarta', { jam = true } = {}) => {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', ...(jam ? { timeStyle: 'short' } : {}), timeZone }).format(d);
};

/** Bulan & tahun "sekarang" di zona sekolah (PRD §5.3: hari ini mengikuti `sekolahTimezone`). */
export const bulanIni = (timeZone = 'Asia/Jakarta', now = new Date()) => {
  const [y, m] = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit' }).format(now).split('-');
  return { year: Number(y), month: Number(m) };
};

/** Tanggal hari ini `YYYY-MM-DD` di zona sekolah. */
export const tanggalHariIni = (timeZone = 'Asia/Jakarta', now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

/** Nama hari Indonesia hari ini di zona sekolah, mis. "Rabu". */
export const hariIni = (timeZone = 'Asia/Jakarta', now = new Date()) => {
  const t = urai(tanggalHariIni(timeZone, now));
  return NAMA_HARI[new Date(Date.UTC(t.y, t.m - 1, t.d)).getUTCDay()];
};

/** Mundur/maju n bulan dari {year, month}. */
export const geserBulan = ({ year, month }, n) => {
  const total = year * 12 + (month - 1) + n;
  return { year: Math.floor(total / 12), month: (total % 12) + 1 };
};

// ─── Status & label ──────────────────────────────────────────────────────────

// Nada → warna di komponen ChipStatus. Satu sumber untuk seluruh layar.
// Status absensi hari ini (PRD §7.3 `label`).
export const NADA_STATUS_HARI_INI = {
  Masuk: 'hadir',
  Pulang: 'info',
  Terlambat: 'peringatan',
  Izin: 'info',
  Sakit: 'info',
  'Tanpa Keterangan': 'galat',
  'Belum Absen': 'netral',
  Libur: 'netral',
};

// Status kehadiran harian/rekap (Hadir, Terlambat, Izin, Sakit, Tanpa Keterangan), juga dipakai mapel.
export const STATUS_KEHADIRAN = [
  { kode: 'Hadir', nada: 'hadir' },
  { kode: 'Terlambat', nada: 'peringatan' },
  { kode: 'Izin', nada: 'info' },
  { kode: 'Sakit', nada: 'ungu' },
  { kode: 'Tanpa Keterangan', nada: 'galat' },
];

export const nadaKehadiran = (status) => {
  const s = String(status || '').trim().toLowerCase();
  if (!s) return 'netral';
  if (s === 'hadir' || s === 'masuk') return 'hadir';
  if (s === 'terlambat') return 'peringatan';
  if (s === 'izin') return 'info';
  if (s === 'sakit') return 'ungu';
  if (s === 'tanpa keterangan' || s === 'tanpa_keterangan' || s === 'alpa') return 'galat';
  return 'netral';
};

/** Label rapi dari `global[].keterangan` (SAKIT, IZIN, TANPA KETERANGAN). */
export const rapikanStatus = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

// Badge jadwal (PRD §7.4).
export const nadaBadge = (code) => {
  switch (code) {
    case 'BERLANGSUNG':
      return 'primer';
    case 'SEGERA':
      return 'peringatan';
    case 'HADIR':
      return 'hadir';
    case 'SELESAI':
      return 'sukses';
    case 'IZIN':
      return 'info';
    case 'SAKIT':
      return 'ungu';
    case 'TANPA_KETERANGAN':
      return 'galat';
    case 'DILIBURKAN':
      return 'netral';
    default:
      return 'netral';
  }
};

// Tugas (PRD §7.6).
export const STATUS_TUGAS = [
  { kode: 'BELUM_KUMPUL', label: 'Belum Dikumpulkan', nada: 'peringatan' },
  { kode: 'SUDAH_KUMPUL', label: 'Sudah Dikumpulkan', nada: 'info' },
  { kode: 'TERLAMBAT', label: 'Terlambat', nada: 'peringatan' },
  { kode: 'DINILAI', label: 'Dinilai', nada: 'sukses' },
  { kode: 'MELEWATI_DEADLINE', label: 'Melewati Tenggat', nada: 'galat' },
];
export const statusTugas = (kode) => STATUS_TUGAS.find((s) => s.kode === kode) || { kode, label: kode || '-', nada: 'netral' };

export const KATEGORI_NILAI = [
  { kode: 'TUGAS_HARIAN', label: 'Tugas Harian', berulang: true },
  { kode: 'TUGAS_PROYEK', label: 'Proyek', berulang: true },
  { kode: 'PRAKTIK', label: 'Praktik', berulang: true },
  { kode: 'TES_LISAN', label: 'Tes Lisan', berulang: true },
  { kode: 'TES_TERTULIS', label: 'Tes Tertulis', berulang: true },
  { kode: 'PTS', label: 'PTS', berulang: false },
  { kode: 'PAS', label: 'PAS', berulang: false },
  { kode: 'TUGAS_SUSULAN', label: 'Susulan', berulang: true },
];

export const nadaKeteranganNilai = (k) => (k === 'Lulus' ? 'sukses' : k === 'Tidak Lulus' ? 'galat' : 'netral');

export const TAB_NOTIF = [
  { kode: 'ALL', kunci: 'semua', label: 'Semua' },
  { kode: 'TASK', kunci: 'tugas', label: 'Tugas' },
  { kode: 'INFO', kunci: 'informasi', label: 'Informasi' },
];

/** PRD §8 no. 10: daftar notifikasi tanpa total → berhenti saat halaman lebih pendek dari `limit`. */
export const halamanNotifBerikutnya = (halamanTerakhir, semuaHalaman, limit) =>
  Array.isArray(halamanTerakhir) && halamanTerakhir.length >= limit ? semuaHalaman.length + 1 : undefined;

export const KATEGORI_IZIN = ['Urusan Keluarga', 'Dispensasi', 'Lainnya'];

// ─── Validasi klien ──────────────────────────────────────────────────────────

export const MAKS_FOTO = 1024 * 1024; // PRD §5.5: foto profil maks 1 MB
export const MAKS_LAMPIRAN = 5 * 1024 * 1024; // PRD §8 Q9: server tidak membatasi; batas klien 5 MB
export const TIPE_LAMPIRAN = ['application/pdf', 'image/jpeg', 'image/png'];
export const MAKS_ALASAN = 2000;

/** Formulir izin (PRD §7.7). Mengembalikan objek galat per field; kosong = valid. */
export const validasiIzin = ({ siswa_id, status_kehadiran_id, tanggal_mulai, tanggal_selesai, alasan, lampiran } = {}) => {
  const e = {};
  if (!siswa_id) e.siswa_id = 'Pilih anak.';
  if (!status_kehadiran_id) e.status_kehadiran_id = 'Pilih jenis: Izin atau Sakit.';
  if (!tanggal_mulai) e.tanggal_mulai = 'Isi tanggal mulai.';
  if (!tanggal_selesai) e.tanggal_selesai = 'Isi tanggal selesai.';
  else if (tanggal_mulai && tanggal_selesai < tanggal_mulai) e.tanggal_selesai = 'Tanggal selesai tidak boleh sebelum tanggal mulai.';
  if (alasan && alasan.length > MAKS_ALASAN) e.alasan = `Alasan maksimal ${MAKS_ALASAN} karakter.`;
  if (lampiran) {
    if (!TIPE_LAMPIRAN.includes(lampiran.type)) e.lampiran = 'Lampiran harus PDF, JPG, atau PNG.';
    else if (lampiran.size > MAKS_LAMPIRAN) e.lampiran = 'Ukuran lampiran maksimal 5 MB.';
  }
  return e;
};

/** Foto profil wali: gambar ≤ 1 MB (PRD §7.2, §8 no. 11). Mengembalikan pesan galat atau ''. */
export const validasiFoto = (file) => {
  if (!file) return '';
  if (!String(file.type || '').startsWith('image/')) return 'File harus berupa gambar (JPG atau PNG).';
  if (file.size > MAKS_FOTO) return 'Ukuran foto maksimal 1 MB.';
  return '';
};

/** Galat 400 formulir izin: `errors` berupa larik string (PRD §5.2). */
export const daftarGalatServer = (err) => {
  const errors = err?.response?.data?.errors;
  if (Array.isArray(errors)) return errors.filter((x) => typeof x === 'string');
  if (errors && typeof errors === 'object') return Object.values(errors).filter((x) => typeof x === 'string');
  return [];
};

/** Field teks kosong dikirim server sebagai "" (PRD §7.2, §7.5). */
export const ada = (v) => v != null && String(v).trim() !== '';
