// Logika murni halaman Kantin orang tua (tanpa React), agar dapat diuji dengan node:test. Kontrak: backend
// src/kantin/layanan-wali.js (`/api/v1/wali/kantin`). Pemformat rupiah, waktu, dan batas tanggal dipakai bersama portal
// Admin Kantin.
import { formatRupiah, rentangTanggalQuery } from '../../admin-kantin/kantin.js';
import { adalahHasilTidakPasti, teksServerAman } from '../../../utils/hasilTidakPasti.js';

export const KANTIN_WALI_API = '/api/v1/wali/kantin';
export const BATAS_HALAMAN = 20;

export const JENIS_SARINGAN = Object.freeze([
  { kode: '', label: 'Semua' },
  { kode: 'BELANJA', label: 'Belanja' },
  { kode: 'TOPUP', label: 'Isi saldo' },
  { kode: 'REVERSAL', label: 'Pembatalan' },
]);

/**
 * Jawaban milik anak lain (atau kosong) tidak pernah ditampilkan: server selalu menggemakan `siswa_id`. Galatnya ditandai
 * `anakLain` supaya tidak dibaca sebagai jaringan putus dan tidak diulang.
 */
export const milikAnak = (data, siswaId) => {
  if (String(data?.siswa_id ?? '').toLowerCase() !== String(siswaId).toLowerCase()) {
    throw Object.assign(new Error('Data bukan milik anak yang dipilih.'), { anakLain: true });
  }
  return data;
};

// ---------------- Kantin sekolah ----------------

/**
 * Keadaan `daftar_kantin` pada jawaban dompet (termasuk kantin yang sudah tutup). Server lama tidak mengirimnya: tidak ada
 * saringan maupun keterangan.
 */
export const keadaanKantin = (daftar) => {
  if (!Array.isArray(daftar)) return { adaSaringan: false, belumPakai: false, semuaTutup: false };
  return {
    adaSaringan: daftar.length > 1,
    belumPakai: daftar.length === 0,
    semuaTutup: daftar.length > 0 && !daftar.some((k) => k.is_aktif),
  };
};

// ---------------- Batas harian: null = tanpa batas, 0 = tidak boleh belanja sama sekali ----------------

export const isianDariBatas = (limit) => {
  if (limit === null || limit === undefined) return { mode: 'tanpa', nominal: '' };
  if (Number(limit) === 0) return { mode: 'tutup', nominal: '' };
  return { mode: 'nominal', nominal: String(limit) };
};

export const labelBatas = (limit) => {
  if (limit === null || limit === undefined) return 'Tanpa batas';
  return Number(limit) === 0 ? 'Tidak boleh belanja' : `${formatRupiah(limit)} per hari`;
};

export const badanBatas = ({ mode, nominal }) => ({
  limit_harian: mode === 'tanpa' ? null : mode === 'tutup' ? 0 : Number(nominal),
});

export const galatIsianBatas = ({ mode, nominal }) => {
  if (mode !== 'nominal') return '';
  const teks = String(nominal ?? '').trim();
  if (!teks) return 'Isi nominal batas harian.';
  if (!/^\d+$/.test(teks)) return 'Tulis angka bulat tanpa titik atau koma.';
  if (Number(teks) === 0) return 'Nominal harus lebih dari Rp 0. Untuk melarang belanja, pilih "Tidak boleh belanja".';
  if (!Number.isSafeInteger(Number(teks))) return 'Nominal terlalu besar.';
  return '';
};

export const keadaanHarian = ({ limit, terpakai, sisa }) => {
  const dipakai = Number(terpakai) || 0;
  if (limit === null || limit === undefined) return { jenis: 'tanpa', terpakai: dipakai };
  const batas = Number(limit);
  if (batas === 0) return { jenis: 'tutup', terpakai: dipakai };
  return {
    jenis: 'batas',
    terpakai: dipakai,
    batas,
    sisa: Number(sisa ?? Math.max(0, batas - dipakai)),
    persen: Math.min(100, Math.round((dipakai / batas) * 100)),
  };
};

// ---------------- Saringan riwayat ----------------

/** Tanggal lengkap berabad 21. Mengetik tahun di input tanggal sempat menghasilkan "0002", "0020", "0202". */
export const tanggalSah = (teks) => /^20\d{2}-\d{2}-\d{2}$/.test(String(teks ?? ''));

export const galatRentang = ({ dari, sampai }) =>
  tanggalSah(dari) && tanggalSah(sampai) && sampai < dari ? 'Tanggal "Sampai" tidak boleh sebelum tanggal "Dari".' : '';

/** Saringan yang dipakai meminta data hanya berganti bila draf kosong atau lengkap dan urut. */
export const terapkanTanggal = (terapan, draf) => {
  const siap = [draf.dari, draf.sampai].every((t) => !t || tanggalSah(t));
  return siap && !galatRentang(draf) ? { dari: draf.dari, sampai: draf.sampai } : terapan;
};

export const parameterRiwayat = ({ jenis, kantin, dari, sampai, page }, zona) => ({
  page,
  limit: BATAS_HALAMAN,
  ...(jenis ? { jenis_transaksi: jenis } : {}),
  ...(kantin ? { kantin_id: Number(kantin) } : {}),
  ...rentangTanggalQuery(dari, sampai, zona || 'Asia/Jakarta'),
});

// ---------------- Transaksi ----------------

const JUDUL_JENIS = {
  BELANJA: 'Belanja',
  TOPUP: 'Isi saldo',
  REVERSAL: 'Pembatalan belanja',
  REFUND: 'Pengembalian saldo',
};

export const judulTransaksi = (trx) => JUDUL_JENIS[trx?.jenis_transaksi] || 'Transaksi';

export const barisTransaksi = (trx) => {
  const masuk = trx.tipe_mutasi ? trx.tipe_mutasi === 'KREDIT' : trx.jenis_transaksi !== 'BELANJA';
  const kantin = trx.kantin?.nama_kantin;
  return {
    judul: trx.jenis_transaksi === 'BELANJA' && kantin ? `Belanja di ${kantin}` : judulTransaksi(trx),
    nominal: `${masuk ? '+' : '-'}${formatRupiah(trx.nominal)}`,
    masuk,
  };
};

export const jumlahBarang = (items) => (Array.isArray(items) ? items.reduce((n, it) => n + (Number(it.jumlah) || 0), 0) : 0);

// ---------------- Galat ----------------

const PESAN_ANAK_LEPAS = 'Data anak tidak ditemukan. Anak mungkin sudah tidak terhubung dengan akun ini.';

/** Pesan galat baca. Pesan server tidak diteruskan untuk 403 (memakai kata ganti). */
export const pesanBaca = (err, cadangan = 'Data gagal dimuat.') => {
  const status = err?.response?.status;
  const pesan = err?.response?.data?.msg;
  if (err?.anakLain) return 'Data yang diterima bukan milik anak yang dipilih.';
  if (!err?.response) return'Tidak dapat terhubung ke server. Periksa koneksi internet.';
  if (status === 429) return 'Terlalu banyak permintaan. Tunggu sebentar, lalu coba lagi.';
  if (status === 503) return 'Layanan sibuk. Coba lagi sebentar.';
  if (status === 404) return pesan === 'Data anak tidak ditemukan' ? PESAN_ANAK_LEPAS : 'Data tidak ditemukan.';
  if (status === 403) return 'Akun ini tidak diizinkan membuka data kantin.';
  if (status >= 500) return 'Server sedang bermasalah. Coba lagi nanti.';
  return cadangan;
};

const pasti = (pesan, isian = '') => ({ pesan, isian, takPasti: false });

/** Galat PUT batas harian. `takPasti`: permintaan mungkin sudah disimpan, jadi tidak disebut gagal atau berhasil. */
export const hasilSimpan = (err) => {
  const status = err?.response?.status;
  const data = err?.response?.data;
  if (status === 403 && data?.kode === 'BUKAN_WALI_UTAMA') return pasti('Hanya wali utama yang dapat mengubah batas harian.');
  if (status === 403 && data?.kode === 'DOMPET_NONAKTIF') return pasti('Dompet kantin dinonaktifkan sekolah, jadi batas harian tidak dapat diubah.');
  if (status === 403) return pasti('Akun ini tidak diizinkan mengubah batas harian.');
  if (status === 404) return pasti(PESAN_ANAK_LEPAS);
  if (status === 409 && data?.kode === 'KANTIN_BELUM_TERSEDIA') {
    return pasti('Belum ada kantin yang buka di sekolah ini, jadi batas harian belum dapat diatur.');
  }
  if (status === 409) return pasti('Data sedang diubah bersamaan. Periksa batas saat ini, lalu simpan lagi bila perlu.');
  if (status === 422) {
    const isian = data?.errors?.limit_harian || 'Nilai batas harian tidak diterima.';
    return pasti('Batas harian belum tersimpan. Periksa isian.', String(isian));
  }
  if (status === 429) return pasti('Terlalu banyak percobaan, batas belum diubah. Tunggu sebentar sebelum menyimpan lagi.');
  // 503 milik API wali dijawab sebelum atau dengan menggulung balik penulisan; 503 gerbang tidak dapat dipastikan.
  if (status === 503 && (data?.kode === 'LAYANAN_SEMENTARA' || data?.msg === 'Layanan sibuk, coba lagi')) {
    return pasti('Layanan sibuk, batas belum diubah. Coba lagi sebentar.');
  }
  if (adalahHasilTidakPasti(err)) {
    return {
      pesan: 'Belum dapat dipastikan apakah batas harian tersimpan. Periksa batas saat ini sebelum menyimpan lagi.',
      isian: '',
      takPasti: true,
    };
  }
  return pasti('Batas harian belum tersimpan.');
};

// ---------------- Top-up Payment Gateway (VA & QRIS) ----------------

export const MIN_TOPUP_PG = 1000;
export const MAKS_TOPUP_PG = 10_000_000;
export const PRESET_TOPUP_PG = Object.freeze([10000, 20000, 50000, 100000]);

export const METODE_TOPUP_PG = Object.freeze([
  { kode: 'QRIS', label: 'QRIS', deskripsi: 'Dompet digital dan m-banking' },
  { kode: 'VA', label: 'Virtual Account', deskripsi: 'Transfer bank otomatis' },
]);

export const KANAL_VA_PG = Object.freeze([
  { kode: 'VA_BCA', label: 'BCA' },
  { kode: 'VA_BNI', label: 'BNI' },
  { kode: 'VA_BRI', label: 'BRI' },
  { kode: 'VA_MANDIRI', label: 'Mandiri' },
  { kode: 'VA_BSI', label: 'BSI' },
  { kode: 'VA_PERMATA', label: 'Permata' },
]);

const KANAL_VA_SAH = new Set(KANAL_VA_PG.map((k) => k.kode));

export const STATUS_TAGIHAN_PG = Object.freeze({
  MENUNGGU: { label: 'Menunggu pembayaran', kelas: 'kntag-tunggu' },
  DIBAYAR: { label: 'Lunas', kelas: 'hadir' },
  PERLU_REFUND: { label: 'Perlu pengembalian dana', kelas: 'kntag-tunggu' },
  DIKEMBALIKAN: { label: 'Dikembalikan', kelas: 'alpa' },
  KEDALUWARSA: { label: 'Kedaluwarsa', kelas: '' },
  GAGAL: { label: 'Gagal', kelas: 'alpa' },
});

export const SARINGAN_TAGIHAN_PG = Object.freeze([
  { kode: 'MENUNGGU', label: 'Menunggu' },
  { kode: '', label: 'Semua' },
]);

const ORIGIN_QR_TERPERCAYA = Object.freeze([
  'https://api.sandbox.midtrans.com/',
  'https://api.midtrans.com/',
]);

/** Isi saldo online boleh dibuka bila dompet tidak dibekukan dan sekolah punya kantin aktif (atau dompet sudah ada). */
export const bisaIsiSaldo = (data) => {
  if (!data) return false;
  if (data.dompet?.is_aktif === false) return false;
  if (data.dompet) return true;
  const { belumPakai, semuaTutup } = keadaanKantin(data.daftar_kantin);
  return !belumPakai && !semuaTutup;
};

export const labelKanalPg = (metode, kanal) => {
  if (metode === 'QRIS' || kanal === 'QRIS') return 'QRIS';
  const bank = KANAL_VA_PG.find((k) => k.kode === kanal);
  return bank ? `VA ${bank.label}` : kanal || metode || 'Pembayaran';
};

export const infoStatusTagihan = (status) =>
  STATUS_TAGIHAN_PG[status] || { label: status || 'Tidak dikenal', kelas: '' };

export const buatIdempotencyKeyTopup = () => {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `wali-pg-${globalThis.crypto.randomUUID()}`;
  }
  const acak = Math.random().toString(16).slice(2, 10);
  return `wali-pg-${Date.now()}-${acak}`;
};

export const galatIsianTopup = ({ nominal, metode, kanal }) => {
  const teks = String(nominal ?? '').trim();
  if (!teks) return 'Isi nominal isi saldo.';
  if (!/^\d+$/.test(teks)) return 'Tulis angka bulat tanpa titik atau koma.';
  const angka = Number(teks);
  if (!Number.isSafeInteger(angka) || angka < MIN_TOPUP_PG) {
    return `Nominal isi saldo minimal ${formatRupiah(MIN_TOPUP_PG)}.`;
  }
  if (angka > MAKS_TOPUP_PG) {
    return `Nominal isi saldo maksimal ${formatRupiah(MAKS_TOPUP_PG)}.`;
  }
  if (metode !== 'QRIS' && metode !== 'VA') return 'Pilih metode pembayaran terlebih dahulu.';
  if (metode === 'VA' && !KANAL_VA_SAH.has(kanal)) return 'Pilih bank Virtual Account terlebih dahulu.';
  return '';
};

export const badanTagihanTopup = ({ nominal, metode, kanal, idempotencyKey }) => ({
  nominal: Number(nominal),
  metode,
  kanal: metode === 'QRIS' ? 'QRIS' : kanal,
  idempotency_key: idempotencyKey,
});

const namaBerkasQris = (tagihan) => {
  const kodeBersih = String(tagihan?.kode_tagihan || 'edupay').replace(/[^a-zA-Z0-9_-]/g, '');
  return `qris-${kodeBersih || 'edupay'}.png`;
};

/** Memecah `kode_bayar` / `qr_image_url` dari server menjadi tampilan VA biasa, Mandiri biller, atau gambar QRIS. */
export const rincianKodeBayar = (tagihan) => {
  const kode = String(tagihan?.kode_bayar ?? '').trim();
  const qrGambar = String(tagihan?.qr_image_url ?? '').trim();
  if (tagihan?.metode === 'QRIS' || tagihan?.kanal === 'QRIS') {
    if (qrGambar.startsWith('data:image/png;base64,')) {
      return {
        jenis: 'qris_gambar',
        url: qrGambar,
        dapatDiunduh: true,
        namaBerkas: namaBerkasQris(tagihan),
      };
    }
    if (kode && ORIGIN_QR_TERPERCAYA.some((prefix) => kode.startsWith(prefix))) {
      return {
        jenis: 'qris_url',
        url: kode,
        dapatDiunduh: false,
        namaBerkas: namaBerkasQris(tagihan),
      };
    }
    if (!kode) return { jenis: 'kosong', teksSalin: '' };
    return { jenis: 'qris_kode', kode };
  }
  if (!kode) return { jenis: 'kosong', teksSalin: '' };
  if (tagihan.kanal === 'VA_MANDIRI' && kode.includes(':')) {
    const [kodePerusahaan, kodeBayar] = kode.split(':');
    return {
      jenis: 'mandiri',
      kodePerusahaan: kodePerusahaan.trim(),
      kodeBayar: kodeBayar.trim(),
      teksSalin: kodeBayar.trim(),
    };
  }
  return { jenis: 'va', nomor: kode, teksSalin: kode };
};

export const milikTagihanAnak = (tagihan, siswaId) => {
  if (!tagihan || String(tagihan.siswa_id ?? '').toLowerCase() !== String(siswaId).toLowerCase()) {
    throw Object.assign(new Error('Data tagihan bukan milik anak yang dipilih.'), { anakLain: true });
  }
  return tagihan;
};

export const hasilBuatTagihan = (err) => {
  const status = err?.response?.status;
  const data = err?.response?.data;
  if (status === 403 && data?.kode === 'DOMPET_NONAKTIF') {
    return pasti('Dompet kantin sedang dinonaktifkan sekolah, jadi isi saldo tidak dapat diproses.');
  }
  if (status === 403) return pasti('Akun ini tidak diizinkan membuat tagihan isi saldo.');
  if (status === 404) return pasti(PESAN_ANAK_LEPAS);
  if (status === 409 && data?.kode === 'KANTIN_BELUM_TERSEDIA') {
    return pasti('Belum ada kantin yang buka di sekolah ini, jadi isi saldo belum dapat dibuat.');
  }
  if (status === 409 && data?.kode === 'IDEMPOTENCY_KONFLIK') {
    return pasti('Permintaan isi saldo bertabrakan dengan tagihan lain. Muat ulang daftar tagihan lalu coba lagi.');
  }
  if (status === 409) return pasti('Permintaan tagihan masih diproses. Periksa daftar tagihan sesaat lagi.');
  if (status === 422) {
    const galatObjek =
      data?.errors && !Array.isArray(data.errors) && typeof data.errors === 'object'
        ? Object.values(data.errors)[0]
        : '';
    const pesan = [data?.errors?.[0]?.message, galatObjek, data?.msg].map(teksServerAman).find(Boolean)
      || 'Nominal atau metode pembayaran tidak diterima.';
    return pasti('Tagihan belum dibuat. Periksa isian.', pesan);
  }
  if (status === 429) return pasti('Terlalu banyak percobaan membuat tagihan. Tunggu sebentar lalu coba lagi.');
  // Kode ini dipakai server untuk penolakan pasti maupun koneksi yang putus sesudah tagihan mungkin terbuat.
  if (status === 503 && data?.kode === 'PENYEDIA_PG_GALAT') {
    return {
      pesan: 'Penyedia pembayaran sedang bermasalah dan tagihan mungkin sudah terbuat. Periksa daftar tagihan, lalu coba lagi.',
      isian: '',
      takPasti: true,
    };
  }
  if (status === 503 && (data?.kode === 'LAYANAN_SEMENTARA' || data?.msg === 'Layanan sibuk, coba lagi')) {
    return pasti('Layanan sibuk, tagihan belum dibuat. Coba lagi sebentar.');
  }
  if (adalahHasilTidakPasti(err)) {
    return {
      pesan: 'Belum dapat dipastikan apakah tagihan sudah terbuat. Periksa daftar tagihan sebelum membuat ulang.',
      isian: '',
      takPasti: true,
    };
  }
  return pasti('Tagihan isi saldo belum dapat dibuat.');
};

export const hasilSinkronTagihan = (err) => {
  const status = err?.response?.status;
  const data = err?.response?.data;
  if (status === 404) return 'Tagihan pembayaran tidak ditemukan.';
  if (status === 409 && data?.kode === 'NOMINAL_TIDAK_COCOK') {
    return 'Nominal pembayaran tidak cocok dengan tagihan. Hubungi pengelola untuk pengecekan.';
  }
  if (status === 409) return 'Status tagihan sudah final dan tidak dapat diperbarui lagi.';
  if (status === 429) return 'Terlalu sering memeriksa status. Tunggu sebentar lalu coba lagi.';
  if (status === 503) return 'Penyedia pembayaran sedang sibuk. Coba periksa status lagi sebentar.';
  if (!err?.response) return 'Tidak dapat terhubung ke server. Periksa koneksi internet.';
  return 'Status tagihan gagal diperiksa. Coba lagi sebentar.';
};

// ---------------- Pengembalian saldo murid lulus / pindah ----------------

export const STATUS_REFUND_WALI = Object.freeze({
  MENUNGGU_SUPER_ADMIN: { label: 'Menunggu persetujuan Super Admin', kelas: 'kntag-tunggu' },
  DIPROSES: { label: 'Sedang diproses', kelas: 'kntag-tunggu' },
  SELESAI: { label: 'Selesai dicairkan', kelas: 'hadir' },
  DITOLAK: { label: 'Ditolak', kelas: 'alpa' },
  GAGAL: { label: 'Gagal transfer', kelas: 'alpa' },
});

export const infoStatusRefund = (status) =>
  STATUS_REFUND_WALI[status] || { label: status || 'Tidak dikenal', kelas: '' };

const normalisasiNamaWali = (teks) =>
  String(teks || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const cocokNamaWali = (namaRekening, namaWali) => {
  const a = normalisasiNamaWali(namaRekening);
  const b = normalisasiNamaWali(namaWali);
  return Boolean(a) && Boolean(b) && a === b;
};

export const galatIsianRefund = ({ kodeBank, nomorRekening, namaPemilik }) => {
  if (!String(kodeBank || '').trim()) return 'Pilih bank tujuan pengembalian.';
  const nomor = String(nomorRekening || '').replace(/[\s-]+/g, '').trim();
  if (!/^\d{6,25}$/.test(nomor)) return 'Nomor rekening harus berisi 6 sampai 25 digit angka.';
  if (String(namaPemilik || '').trim().length < 3) return 'Isi nama pemilik rekening minimal 3 karakter.';
  return '';
};

export const hasilAjukanRefund = (err) => {
  const status = err?.response?.status;
  const data = err?.response?.data;
  if (status === 403 && data?.kode === 'BUKAN_WALI_UTAMA') {
    return pasti('Pengembalian saldo murid hanya dapat diajukan oleh wali utama.');
  }
  if (status === 422 && data?.kode === 'MURID_MASIH_AKTIF') {
    return pasti('Pengembalian saldo baru dapat diajukan setelah sekolah menandai murid lulus atau pindah.');
  }
  if (status === 422 && data?.kode === 'SALDO_KOSONG') {
    return pasti(teksServerAman(data?.msg) || 'Saldo murid tidak mencukupi untuk dikembalikan.');
  }
  if (status === 409 && data?.kode === 'PENGEMBALIAN_SUDAH_DIAJUKAN') {
    return pasti('Pengajuan pengembalian saldo untuk murid ini sedang diproses.');
  }
  if (status === 429) return pasti('Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.');
  if (status === 503 && (data?.kode === 'LAYANAN_SEMENTARA' || data?.msg === 'Layanan sibuk, coba lagi')) {
    return pasti('Layanan sibuk, pengajuan belum diproses. Coba lagi sebentar.');
  }
  if (adalahHasilTidakPasti(err)) {
    return {
      pesan: 'Belum dapat dipastikan apakah pengajuan pengembalian saldo sudah tercatat. Periksa daftar pengembalian sebelum mengirim ulang.',
      isian: '',
      takPasti: true,
    };
  }
  return pasti(teksServerAman(data?.msg) || 'Pengajuan pengembalian saldo belum dapat dikirim.');
};
