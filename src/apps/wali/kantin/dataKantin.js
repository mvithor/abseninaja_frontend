// Logika murni halaman Kantin orang tua (tanpa React), agar dapat diuji dengan node:test. Kontrak: backend
// src/kantin/layanan-wali.js (`/api/v1/wali/kantin`). Pemformat rupiah, waktu, dan batas tanggal dipakai bersama portal
// Admin Kantin.
import { formatRupiah, rentangTanggalQuery } from '../../admin-kantin/kantin.js';
import { adalahHasilTidakPasti } from '../../../utils/hasilTidakPasti.js';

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

const JUDUL_JENIS = { BELANJA: 'Belanja', TOPUP: 'Isi saldo', REVERSAL: 'Pembatalan belanja' };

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
