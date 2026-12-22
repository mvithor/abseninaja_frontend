// Domain portal Orang Tua / Wali: data pemetaan siswa yang diisi wali (dilihat Guru BK di dashboard BK).
// File ini MURNI (tanpa React/ikon) supaya dipakai bersama oleh UI, mock dev, dan uji unit.
//
// Kode bagian = kode dimensi pemetaan BK, agar isian wali langsung menjadi data dimensi yang sama:
//   ekonomi · geografis · kesehatan · kendaraan  (ekskul tidak diisi wali: diambil dari data sekolah).

export const WALI_API = '/api/v1/wali';
/** Saringan invalidasi ringkasan Beranda. Data null = server belum punya rutenya (404), jadi tidak ditanya lagi. */
export const SARINGAN_RINGKASAN = Object.freeze({ queryKey: ['wali-beranda'], predicate: (q) => q.state.data !== null });
/** Role akun wali di token. */
export const ROLE_WALI = 'wali siswa';

export const BAGIAN_KODE = ['ekonomi', 'geografis', 'kesehatan', 'kendaraan'];

/** Teks bagian dalam bahasa orang tua (bukan istilah "dimensi"). */
export const BAGIAN = {
  ekonomi: { judul: 'Ekonomi Keluarga', pendek: 'Ekonomi', tanya: 'Penghasilan dan pekerjaan orang tua', bantuan: 'Membantu sekolah menyalurkan bantuan yang tepat.' },
  geografis: { judul: 'Alamat & Jarak ke Sekolah', pendek: 'Alamat', tanya: 'Tempat tinggal dan jarak ke sekolah', bantuan: 'Membantu sekolah memahami perjalanan anak setiap hari.' },
  kesehatan: { judul: 'Kesehatan Anak', pendek: 'Kesehatan', tanya: 'Kondisi kesehatan yang perlu diketahui sekolah', bantuan: 'Agar sekolah siap bila anak membutuhkan penanganan.' },
  kendaraan: { judul: 'Transportasi ke Sekolah', pendek: 'Transportasi', tanya: 'Cara anak berangkat ke sekolah', bantuan: 'Untuk keselamatan anak di perjalanan.' },
};

export const PENGHASILAN = [
  { kode: 'lt1', label: 'Kurang dari Rp1 juta', ringkas: '< Rp1 juta' },
  { kode: '1_3', label: 'Rp1 juta – Rp3 juta', ringkas: 'Rp1–3 juta' },
  { kode: '3_5', label: 'Rp3 juta – Rp5 juta', ringkas: 'Rp3–5 juta' },
  { kode: 'gt5', label: 'Lebih dari Rp5 juta', ringkas: '> Rp5 juta' },
];

export const BANTUAN = [
  { kode: 'KIP', label: 'KIP', deskripsi: 'Kartu Indonesia Pintar' },
  { kode: 'PKH', label: 'PKH', deskripsi: 'Program Keluarga Harapan' },
  { kode: 'KKS', label: 'KKS', deskripsi: 'Kartu Keluarga Sejahtera' },
];

const PEKERJAAN_UMUM = ['Petani', 'Buruh harian', 'Pedagang', 'Wiraswasta', 'Karyawan swasta', 'PNS', 'Guru', 'Sopir', 'Nelayan', 'Tidak bekerja'];
export const PEKERJAAN_AYAH = [...PEKERJAAN_UMUM, 'Sudah meninggal / tidak ada'];
export const PEKERJAAN_IBU = ['Ibu rumah tangga', ...PEKERJAAN_UMUM.filter((p) => p !== 'Tidak bekerja'), 'Sudah meninggal / tidak ada'];

export const STATUS_KESEHATAN = [
  { kode: 'sehat', label: 'Sehat', deskripsi: 'Tidak ada kondisi kesehatan khusus' },
  { kode: 'perlu_perhatian', label: 'Ada yang perlu diperhatikan', deskripsi: 'Mis. asma, maag, atau alergi' },
  { kode: 'khusus', label: 'Kondisi khusus', deskripsi: 'Penyakit menahun atau kebutuhan khusus' },
];

export const KONDISI_UMUM = ['Asma', 'Maag', 'Anemia', 'Alergi debu', 'Migrain', 'Rabun jauh', 'Epilepsi', 'Gangguan pendengaran', 'Penyakit jantung bawaan', 'Diabetes tipe 1'];
export const GOLONGAN_DARAH = [
  { kode: 'A', label: 'A' },
  { kode: 'B', label: 'B' },
  { kode: 'AB', label: 'AB' },
  { kode: 'O', label: 'O' },
  { kode: 'tidak_tahu', label: 'Tidak tahu' },
];

export const MODA = [
  { kode: 'jalan_kaki', label: 'Jalan kaki' },
  { kode: 'sepeda', label: 'Sepeda' },
  { kode: 'motor', label: 'Naik motor sendiri' },
  { kode: 'diantar', label: 'Diantar keluarga' },
  { kode: 'angkutan_umum', label: 'Angkutan umum' },
  { kode: 'ojek', label: 'Ojek' },
];

const cari = (daftar, kode) => daftar.find((x) => x.kode === kode);
const adaTeks = (v) => typeof v === 'string' && v.trim().length > 0;
const angka = (v) => (v === '' || v === null || v === undefined ? NaN : Number(v));
// Server menyimpan jarak dengan satu desimal dan memeriksa rentang SESUDAH dibulatkan (backend src/wali/skema.js).
const satuDesimal = (n) => Math.round(n * 10) / 10;
/** Teks di-trim, yang kosong dan kembar dibuang, seperti server. */
const unik = (arr = []) => [...new Set(arr.map((x) => (typeof x === 'string' ? x.trim() : x)).filter(Boolean))];

/**
 * Validasi isian satu bagian. Mengembalikan { [field]: pesan }. Objek kosong = valid.
 * Aturan yang sama dipakai UI (inline) dan mock server; backend asli wajib menegakkan ulang.
 * Semua pertanyaan bisa dijawab (ada pilihan "Tidak tahu" / "Tidak ada"), supaya wali tidak buntu.
 */
export const validasiBagian = (kode, v = {}) => {
  const e = {};
  if (kode === 'ekonomi') {
    if (!cari(PENGHASILAN, v.penghasilan_rentang)) e.penghasilan_rentang = 'Pilih rentang penghasilan keluarga.';
    if (!Array.isArray(v.bantuan ?? []) || (v.bantuan ?? []).some((b) => !cari(BANTUAN, b))) e.bantuan = 'Pilihan bantuan tidak valid.';
    const t = angka(v.tanggungan);
    if (!Number.isInteger(t) || t < 1 || t > 15) e.tanggungan = 'Isi jumlah tanggungan keluarga (1–15 orang).';
    if (!adaTeks(v.pekerjaan_ayah)) e.pekerjaan_ayah = 'Pilih atau tulis pekerjaan ayah.';
    else if (v.pekerjaan_ayah.trim().length > 100) e.pekerjaan_ayah = 'Pekerjaan ayah maksimal 100 karakter.';
    if (!adaTeks(v.pekerjaan_ibu)) e.pekerjaan_ibu = 'Pilih atau tulis pekerjaan ibu.';
    else if (v.pekerjaan_ibu.trim().length > 100) e.pekerjaan_ibu = 'Pekerjaan ibu maksimal 100 karakter.';
  } else if (kode === 'geografis') {
    if (!adaTeks(v.kecamatan) || v.kecamatan.trim().length < 2) e.kecamatan = 'Isi nama kecamatan.';
    else if (v.kecamatan.trim().length > 100) e.kecamatan = 'Nama kecamatan maksimal 100 karakter.';
    if (!adaTeks(v.desa) || v.desa.trim().length < 2) e.desa = 'Isi nama desa / kelurahan.';
    else if (v.desa.trim().length > 100) e.desa = 'Nama desa maksimal 100 karakter.';
    const j = satuDesimal(angka(v.jarak_km));
    if (!(j > 0) || j > 200) e.jarak_km = 'Isi jarak rumah ke sekolah (0,1–200 km).';
    const w = angka(v.waktu_tempuh_menit);
    if (!Number.isInteger(w) || w < 1 || w > 300) e.waktu_tempuh_menit = 'Isi lama perjalanan (1–300 menit).';
  } else if (kode === 'kesehatan') {
    if (!cari(STATUS_KESEHATAN, v.status)) e.status = 'Pilih kondisi kesehatan anak.';
    if (!cari(GOLONGAN_DARAH, v.golongan_darah)) e.golongan_darah = 'Pilih golongan darah (atau "Tidak tahu").';
    // Seperti server: kondisi hanya diperiksa bila status sah dan bukan "sehat", sesudah trim dan buang kembar.
    if (!e.status && v.status !== 'sehat') {
      const mentah = v.kondisi ?? [];
      const kondisi = Array.isArray(mentah) && mentah.every((k) => typeof k === 'string') ? unik(mentah) : null;
      if (kondisi?.length === 0) e.kondisi = 'Sebutkan kondisinya, atau pilih "Sehat".';
      else if (!kondisi || kondisi.length > 10 || kondisi.some((k) => k.length > 60)) e.kondisi = 'Daftar kondisi tidak valid (maksimal 10, tiap kondisi maksimal 60 karakter).';
    }
    if ((v.alergi ?? '').trim().length > 200) e.alergi = 'Keterangan alergi maksimal 200 karakter.';
  } else if (kode === 'kendaraan') {
    if (!cari(MODA, v.moda)) e.moda = 'Pilih cara anak berangkat ke sekolah.';
    if (v.moda === 'motor' && typeof v.punya_sim !== 'boolean') e.punya_sim = 'Jawab apakah anak sudah punya SIM.';
  } else {
    e._bagian = 'Bagian tidak dikenal.';
  }
  return e;
};

/** 'lengkap' bila lolos validasi; selain itu 'kosong' (server hanya menyimpan bagian yang lengkap). */
export const statusBagian = (kode, v) => (v && Object.keys(validasiBagian(kode, v)).length === 0 ? 'lengkap' : 'kosong');

/** Bersihkan isian sebelum dikirim: trim teks, buang duplikat, bentuk bantuan/kondisi selalu larik. */
export const bersihkanBagian = (kode, v = {}) => {
  const teks = (x) => (typeof x === 'string' ? x.trim() : x);
  if (kode === 'ekonomi') {
    return { penghasilan_rentang: v.penghasilan_rentang, bantuan: unik(v.bantuan), tanggungan: angka(v.tanggungan), pekerjaan_ayah: teks(v.pekerjaan_ayah), pekerjaan_ibu: teks(v.pekerjaan_ibu) };
  }
  if (kode === 'geografis') {
    return { kecamatan: teks(v.kecamatan), desa: teks(v.desa), jarak_km: satuDesimal(angka(v.jarak_km)), waktu_tempuh_menit: angka(v.waktu_tempuh_menit) };
  }
  if (kode === 'kesehatan') {
    return { status: v.status, kondisi: v.status === 'sehat' ? [] : unik(v.kondisi), golongan_darah: v.golongan_darah, alergi: teks(v.alergi) || null };
  }
  if (kode === 'kendaraan') {
    return { moda: v.moda, punya_sim: v.moda === 'motor' ? v.punya_sim : null };
  }
  return {};
};

const fmtJarak = (km) => String(km).replace('.', ',');

/** Satu baris ringkasan isian (untuk kartu bagian). Kosong bila belum ada isian. */
export const ringkasBagian = (kode, v) => {
  if (!v) return '';
  if (kode === 'ekonomi') {
    const p = cari(PENGHASILAN, v.penghasilan_rentang)?.ringkas;
    const bantuan = (v.bantuan || []).length ? ` · ${(v.bantuan || []).join(', ')}` : '';
    return `${p || '-'} · ${v.tanggungan} tanggungan${bantuan}`;
  }
  if (kode === 'geografis') return `${fmtJarak(v.jarak_km)} km · ± ${v.waktu_tempuh_menit} menit · ${v.desa}`;
  if (kode === 'kesehatan') {
    const s = cari(STATUS_KESEHATAN, v.status)?.label || '-';
    const n = (v.kondisi || []).length;
    return n ? `${s} · ${n} kondisi` : s;
  }
  if (kode === 'kendaraan') {
    const m = cari(MODA, v.moda)?.label || '-';
    return v.moda === 'motor' ? `${m} · ${v.punya_sim ? 'sudah punya SIM' : 'belum punya SIM'}` : m;
  }
  return '';
};

/** Bagian pertama yang belum lengkap (urutan BAGIAN_KODE) dari peta status, atau null bila semua lengkap. */
export const bagianBerikutnya = (status = {}, setelah = null) => {
  const mulai = setelah ? BAGIAN_KODE.indexOf(setelah) + 1 : 0;
  const urut = [...BAGIAN_KODE.slice(mulai), ...BAGIAN_KODE.slice(0, mulai)];
  return urut.find((k) => status[k] !== 'lengkap' && k !== setelah) || null;
};

/** Nilai awal formulir saat belum ada isian tersimpan. */
export const isianKosong = (kode) =>
  ({
    ekonomi: { penghasilan_rentang: '', bantuan: [], tanggungan: 4, pekerjaan_ayah: '', pekerjaan_ibu: '' },
    geografis: { kecamatan: '', desa: '', jarak_km: 3, waktu_tempuh_menit: 15 },
    kesehatan: { status: '', kondisi: [], golongan_darah: '', alergi: '' },
    kendaraan: { moda: '', punya_sim: null },
  })[kode];

// ─── Galat API ───────────────────────────────────────────────────────────────
// Kontrak: docunentation/dashboard wali/PRD-Frontend-Integrasi-API-Portal-Wali.md §5–§7.

export const PESAN_ANAK_TIDAK_DITEMUKAN = 'Data anak tidak ditemukan';
/** 404 kedua pada PUT: `bagian` di path tidak dikenal. Ini bug frontend, BUKAN tanda anak sudah tidak tertaut. */
export const PESAN_BAGIAN_TIDAK_DITEMUKAN = 'Bagian data tidak ditemukan';

/** Lama tombol Simpan dinonaktifkan setelah 429 (batas 30 PUT/menit per akun). */
export const JEDA_429_DETIK = 15;

export const statusGalat = (err) => err?.response?.status ?? null;

/** Pesan dari server. 415 memakai kunci `message`, endpoint lain `msg` (PRD Portal Wali Web §9). */
const pesanServer = (err) => err?.response?.data?.msg || err?.response?.data?.message || '';

/**
 * 404 yang berarti anak tidak lagi tertaut/aktif (atau id tidak valid). PUT juga bisa menjawab 404
 * "Bagian data tidak ditemukan"; yang itu tidak boleh mengeluarkan wali dari halaman.
 */
export const anakTidakDitemukan = (err) => statusGalat(err) === 404 && pesanServer(err) !== PESAN_BAGIAN_TIDAK_DITEMUKAN;

/** 503 portal wali: basis data sedang sibuk; server menyertakan Retry-After (detik). */
export const PESAN_SIBUK = 'Layanan sibuk, coba lagi';
export const JEDA_SIBUK_DETIK = 2;
const JEDA_SIBUK_MAKS_DETIK = 10;

/** Detik menunggu menurut Retry-After, dibatasi; bawaan 2 bila header tidak ada atau bukan angka. */
export const jedaSibuk = (err) => {
  const n = Number(err?.response?.headers?.['retry-after']);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.ceil(n), JEDA_SIBUK_MAKS_DETIK) : JEDA_SIBUK_DETIK;
};

/** Jeda ulangan otomatis GET: 503 mengikuti Retry-After, selain itu naik bertahap. */
export const jedaUlang = (percobaan, err) => (statusGalat(err) === 503 ? jedaSibuk(err) * 1000 : Math.min(1000 * 2 ** percobaan, 30_000));

/** 409 kontrol versi: isian sudah diubah dari tab atau perangkat lain sejak formulir ini dimuat. */
export const PESAN_DATA_BERUBAH = 'Data sudah diubah dari tab atau perangkat lain. Muat ulang untuk melihat perubahan.';
export const dataBerubah = (err) => statusGalat(err) === 409 && err.response.data?.kode === 'DATA_BERUBAH';

/**
 * Versi satu bagian pada DataAnak (GET dan PUT): teks, null bila bagian belum pernah diisi, atau undefined bila server
 * tidak mengirim versi sama sekali (server tanpa kontrol versi).
 */
export const versiBagian = (dataAnak, bagian) => (dataAnak?.versi ? dataAnak.versi[bagian] ?? null : undefined);

/**
 * Query PUT. "Belum pernah diisi" WAJIB dikirim sebagai teks "null": tanpa query, server tidak memeriksa apa pun dan
 * isian pertama dari perangkat lain tertimpa.
 */
export const paramsVersi = (versi) => (versi === undefined ? undefined : { versi: versi ?? 'null' });

/** Kebijakan retry React Query: 4xx tidak diulang (jawabannya tidak akan berubah); jaringan/5xx maks 2x. */
export const bolehUlang = (jumlahGagal, err) => {
  const s = statusGalat(err);
  return (s === null || s >= 500) && jumlahGagal < 2;
};

/** Galat 422 → { field: pesan }. Server mengirim string; larik tetap diterima (ambil elemen pertama). */
export const petaGalatServer = (err) => {
  if (statusGalat(err) !== 422) return {};
  const e = err.response.data?.errors;
  if (!e || typeof e !== 'object') return {};
  return Object.fromEntries(Object.entries(e).map(([k, v]) => [k, Array.isArray(v) ? String(v[0]) : String(v)]));
};

/**
 * Pesan galat untuk toast. 403/413/429 memakai `msg` server apa adanya. 5xx dan galat jaringan diganti kalimat
 * yang dipahami orang tua ("Internal Server Error" tidak berarti apa-apa bagi mereka), dan menegaskan isian aman.
 */
export const pesanGalatWali = (err, cadangan = 'Terjadi kesalahan. Silakan coba lagi.') => {
  const s = statusGalat(err);
  if (s === null) return 'Tidak dapat terhubung. Periksa koneksi internet; isian tetap ada di tab ini.';
  if (s === 503) return PESAN_SIBUK;
  if (s >= 500) return 'Server sedang bermasalah. Isian tetap ada di tab ini, silakan coba lagi nanti.';
  return pesanServer(err) || cadangan;
};
