// Logika murni portal Admin Kantin (tanpa React), agar dapat diuji langsung dengan node:test
// serta menjaga aturan React Fast Refresh (pemisahan berkas .js dan .jsx).
// Validasi klien mencerminkan aturan abseninaja_backend/src/kantin/skema.js.

import { keIsoSekolah } from '../admin-sekolah/pengumuman/aturan.js';
import { teksServerAman } from '../../utils/hasilTidakPasti.js';
import {
  BATAS_GAMBAR_BYTE,
  deteksiJenisBerkasUnggah,
  validasiSatuBerkasUnggah,
} from '../../utils/galatUnggah.js';

export const KANTIN_API = '/api/v1/kantin';

export const FORMAT_FOTO_MENU = Object.freeze(['jpeg', 'png', 'webp', 'heic']);
export const ACCEPT_FOTO_MENU =
  'image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif';

export const KUNCI_KANTIN = Object.freeze({
  profil: 'kantin-profil',
  menu: 'kantin-menu',
  siswa: 'kantin-siswa',
  dompet: 'kantin-dompet',
  transaksi: 'kantin-transaksi',
  detailTransaksi: 'kantin-transaksi-detail',
  pencairan: 'kantin-pencairan',
  ringkasanPencairan: 'kantin-pencairan-ringkasan',
  rekening: 'kantin-rekening',
  rekonsiliasi: 'kantin-rekonsiliasi',
  qrKantin: 'kantin-qr-meja',
});

export const BATAS_KANTIN = Object.freeze({
  NAMA_MENU_MIN: 2,
  NAMA_MENU_MAX: 150,
  CATATAN_MAX: 500,
  ALASAN_REVERSAL_MIN: 5,
  ALASAN_REVERSAL_MAX: 500,
  PIN_PANJANG: 6,
  ITEM_BELANJA_MAX: 100,
  JUMLAH_PER_ITEM_MAX: 1000,
  NOMINAL_TOPUP_PRESET: Object.freeze([10000, 20000, 50000, 100000]),
});

export const KATEGORI_MENU = Object.freeze([
  { kode: 'makanan', label: 'Makanan' },
  { kode: 'minuman', label: 'Minuman' },
  { kode: 'snack', label: 'Snack' },
  { kode: 'lainnya', label: 'Lainnya' },
]);

const KATEGORI_SAH = new Set(KATEGORI_MENU.map((k) => k.kode));
const POLA_PIN = /^[0-9]{6}$/;
const POLA_TOKEN_QR_BAYAR = /^EDPQR1\.[A-Za-z0-9_-]{20,120}$/;
const POLA_QR_KANTIN = /^EDPKNT1\.\d{1,12}\.\d{1,12}\.[A-Za-z0-9_-]{22}$/;

export const apakahTokenQrBayar = (nilai) =>
  typeof nilai === 'string' && POLA_TOKEN_QR_BAYAR.test(nilai.trim());

export const apakahQrKantin = (nilai) =>
  typeof nilai === 'string' && POLA_QR_KANTIN.test(nilai.trim());

/** Memainkan bunyi notifikasi singkat (Web Audio API) saat pembayaran QR masuk ke kantin. */
export const putarBunyiMasuk = () => {
  try {
    const AudioCtx = globalThis?.AudioContext || globalThis?.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
    osc.onended = () => {
      ctx.close().catch(() => {});
    };
  } catch {
    // Abaikan bila autoplay audio dibatasi peramban.
  }
};

/** Memformat jam:menit:detik (zona waktu sekolah) untuk batas berlaku QR bayar 60 detik. */
export const formatJamDetik = (iso, timeZone = 'Asia/Jakarta') => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone,
    }).format(d);
  } catch {
    return d.toISOString();
  }
};

/** Memformat bilangan bulat rupiah ke tampilan lokal Indonesia. */
export const formatRupiah = (nilai) => {
  const angka = Number(nilai);
  if (!Number.isFinite(angka)) return 'Rp 0';
  return `Rp ${Math.trunc(angka).toLocaleString('id-ID')}`;
};

/** Memformat ISO timestamp server menggunakan zona waktu sekolah setempat. */
export const formatWaktu = (iso, timeZone = 'Asia/Jakarta') => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone,
    }).format(d);
  } catch {
    return d.toISOString();
  }
};

/** Mengubah input date YYYY-MM-DD ke batas awal/akhir hari di zona SEKOLAH dalam format ISO untuk filter API. */
export const rentangTanggalQuery = (dariTanggal, sampaiTanggal, zona = 'Asia/Jakarta') => {
  const hasil = {};
  const awal = keIsoSekolah(dariTanggal, '00:00', zona);
  if (awal) hasil.dari_tanggal = awal;
  const akhir = keIsoSekolah(sampaiTanggal, '23:59', zona);
  if (akhir) hasil.sampai_tanggal = new Date(Date.parse(akhir) + 59999).toISOString();
  return hasil;
};

/** Membuat kunci idempotensi baru per percobaan submit transaksi finansial. */
export const buatKunciIdempotensi = (awalan = 'knt') => {
  const prefix = String(awalan || 'knt')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 16) || 'knt';
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `${prefix}-${globalThis.crypto.randomUUID()}`.slice(0, 100);
  }
  const acak = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${acak}`.slice(0, 100);
};

export const metaStatusUnit = (isAktif) =>
  isAktif
    ? { label: 'Unit Aktif', color: 'success' }
    : { label: 'Unit Nonaktif', color: 'warning' };

export const metaKetersediaanMenu = (isTersedia) =>
  isTersedia
    ? { label: 'Tersedia', color: 'success' }
    : { label: 'Habis', color: 'default' };

export const metaKategoriMenu = (kategori) => {
  const ketemu = KATEGORI_MENU.find((k) => k.kode === kategori);
  return ketemu ? ketemu.label : kategori || '-';
};

export const metaJenisTransaksi = (jenis, tipeMutasi = null) => {
  if (jenis === 'BELANJA') return { label: 'Belanja Kasir', color: 'primary', tanda: '-' };
  if (jenis === 'TOPUP') return { label: 'Top-Up Saldo', color: 'success', tanda: '+' };
  if (jenis === 'REVERSAL') {
    return {
      label: 'Reversal / Koreksi',
      color: 'warning',
      tanda: tipeMutasi === 'DEBIT' ? '-' : '+',
    };
  }
  if (jenis === 'REFUND') return { label: 'Pengembalian Saldo', color: 'info', tanda: '-' };
  if (jenis === 'BAYAR_KEGIATAN') return { label: 'Bayar Kegiatan', color: 'secondary', tanda: '-' };
  return { label: jenis || '-', color: 'default', tanda: '' };
};

export const labelStatusMurid = (status) => {
  if (status === 'aktif') return 'Aktif';
  if (status === 'nonaktif') return 'Nonaktif';
  if (status === 'alumni') return 'Lulus';
  if (status === 'mutasi_keluar') return 'Pindah / Keluar';
  return status || '-';
};

/** Nilai `tahap_pg` yang ditulis backend (`layanan-keuangan.js`, `layanan-refund.js`, `kontrak-outbound.js`). */
const LABEL_TAHAP_PG = Object.freeze({
  SIAP_KIRIM: 'Siap dikirim ke PG',
  SEDANG_DIKIRIM_PG: 'Sedang dikirim ke PG',
  MENUNGGU_CEK_PG: 'Menunggu pengecekan di PG',
  MENUNGGU_APPROVE_PG: 'Menunggu persetujuan PG',
  SEDANG_APPROVE_PG: 'Sedang disetujui di PG',
  TERKIRIM: 'Terkirim ke PG',
  PERLU_VERIFIKASI_MANUAL: 'Perlu verifikasi manual',
  SELESAI_PG: 'Selesai lewat PG',
  SELESAI_MANUAL: 'Diselesaikan manual',
  TUNAI_SEKOLAH: 'Tunai oleh sekolah',
  DITAHAN_CHARGEBACK: 'Ditahan karena chargeback',
  DITOLAK_AUTH_PG_401: 'Kredensial PG ditolak (401)',
  DITOLAK_AUTH_PG_403: 'Akses PG ditolak (403)',
});

/** Kredensial ditolak sebelum transfer dibuat: satu-satunya baris tanpa referensi yang boleh diputuskan tanpa pernyataan. */
export const ditolakAuthPg = (tahap) => tahap === 'DITOLAK_AUTH_PG_401' || tahap === 'DITOLAK_AUTH_PG_403';

/** Tahap yang belum dikenal tidak ditampilkan sebagai kode mentah. */
export const labelTahapPg = (tahap) => (tahap ? LABEL_TAHAP_PG[tahap] || 'Tahap transfer lain' : '');

export const labelSumberUnitTransaksi = (trx) => {
  if (trx?.kantin?.nama_kantin) return trx.kantin.nama_kantin;
  if (trx?.jenis_transaksi === 'TOPUP') {
    const kode = String(trx.kode_transaksi || '');
    const kunci = String(trx.idempotency_key || '');
    const catatan = String(trx.catatan || '');
    if (kode.startsWith('TPG-') || kunci.startsWith('pg:') || /^Top-up\s+(QRIS|VA)\b/i.test(catatan)) {
      return 'Isi Saldo Daring (PG)';
    }
    return 'Loket Sekolah';
  }
  if (trx?.jenis_transaksi === 'REFUND') return 'Pengembalian Saldo';
  if (trx?.jenis_transaksi === 'BAYAR_KEGIATAN') return 'Program Kegiatan Sekolah';
  return '-';
};

export const metaStatusPencairan = (status) => {
  if (status === 'SELESAI') return { label: 'Selesai', color: 'success' };
  if (status === 'DIPROSES') return { label: 'Sedang Diproses Bank/PG', color: 'info' };
  if (status === 'MENUNGGU_SUPER_ADMIN') return { label: 'Menunggu Super Admin', color: 'info' };
  if (status === 'MENUNGGU') return { label: 'Menunggu', color: 'warning' };
  if (status === 'DIBATALKAN') return { label: 'Dibatalkan', color: 'error' };
  return { label: status || '-', color: 'default' };
};

export const metaStatusRekening = (status) => {
  if (status === 'DISETUJUI') return { label: 'Disetujui', color: 'success' };
  if (status === 'MENUNGGU_PERSETUJUAN') return { label: 'Menunggu Persetujuan', color: 'warning' };
  if (status === 'DITOLAK') return { label: 'Ditolak', color: 'error' };
  if (status === 'DIGANTI') return { label: 'Diganti', color: 'default' };
  return { label: status || '-', color: 'default' };
};

export const metaStatusPengembalian = (status) => {
  if (status === 'SELESAI') return { label: 'Selesai Dicairkan', color: 'success' };
  if (status === 'MENUNGGU_SUPER_ADMIN') return { label: 'Menunggu Super Admin', color: 'warning' };
  if (status === 'DIPROSES') return { label: 'Sedang Diproses', color: 'info' };
  if (status === 'DITOLAK') return { label: 'Ditolak', color: 'error' };
  if (status === 'GAGAL') return { label: 'Gagal Transfer', color: 'error' };
  return { label: status || '-', color: 'default' };
};

/** Mengubah status dompet siswa menjadi chip teks yang jelas (tidak bergantung pada warna saja). */
export const metaStatusDompet = (dompet, now = new Date()) => {
  if (!dompet) return { label: 'Belum Aktif', color: 'default', bisaBelanja: false };
  if (!dompet.is_aktif) return { label: 'Dinonaktifkan', color: 'error', bisaBelanja: false };
  if (dompet.terkunci_sampai && new Date(dompet.terkunci_sampai).getTime() > now.getTime()) {
    return { label: 'PIN Terkunci', color: 'error', bisaBelanja: false };
  }
  if (!dompet.punya_pin) return { label: 'Belum Ada PIN', color: 'warning', bisaBelanja: false };
  return { label: 'Siap Transaksi', color: 'success', bisaBelanja: true };
};

/** Menghitung sisa limit jajan harian siswa; mengembalikan null bila tidak dibatasi. */
export const sisaLimitHarian = (dompet, pemakaianHariIni = 0) => {
  if (!dompet || dompet.limit_harian === null || dompet.limit_harian === undefined) return null;
  const limit = Number(dompet.limit_harian);
  const terpakai = Math.max(0, Number(pemakaianHariIni) || 0);
  if (!Number.isFinite(limit)) return null;
  return Math.max(0, limit - terpakai);
};

// ---------------- Katalog Menu Kasir ----------------

/** Batas `limit` dan panjang `q` daftar menu di server (skema-rute.js). */
export const HALAMAN_MENU_KASIR = Object.freeze({ LIMIT: 100, Q_MAX: 100 });

export const halamanMenuBerikutnya = (terakhir) => {
  const p = terakhir?.pagination;
  return p && p.page < p.total_halaman ? p.page + 1 : undefined;
};

/** Menggabungkan halaman yang sudah dimuat; menu yang bergeser antarhalaman tidak tampil dua kali. */
export const gabungHalamanMenu = (halaman) => [
  ...new Map((halaman || []).flatMap((h) => h?.items || []).map((m) => [m.id, m])).values(),
];

// ---------------- Keranjang POS Kasir ----------------

export const tambahItemKeranjang = (keranjang, menu) => {
  const list = Array.isArray(keranjang) ? keranjang : [];
  if (!menu || !menu.id) return list;
  const ada = list.find((it) => it.menu_id === menu.id);
  if (ada) {
    return list.map((it) =>
      it.menu_id === menu.id
        ? {
            ...it,
            nama_menu: menu.nama_menu ?? it.nama_menu,
            harga: Number(menu.harga ?? it.harga),
            jumlah: it.jumlah + 1,
          }
        : it,
    );
  }
  return [
    ...list,
    {
      menu_id: Number(menu.id),
      nama_menu: menu.nama_menu || 'Menu',
      harga: Math.max(0, Math.trunc(Number(menu.harga) || 0)),
      jumlah: 1,
    },
  ];
};

export const ubahJumlahKeranjang = (keranjang, menuId, delta) => {
  const list = Array.isArray(keranjang) ? keranjang : [];
  return list
    .map((it) => (it.menu_id === menuId ? { ...it, jumlah: it.jumlah + delta } : it))
    .filter((it) => it.jumlah > 0);
};

export const hitungRingkasanKeranjang = (keranjang) => {
  const list = Array.isArray(keranjang) ? keranjang : [];
  let jumlahQty = 0;
  let totalNominal = 0;
  for (const it of list) {
    const qty = Math.max(0, Math.trunc(Number(it.jumlah) || 0));
    const harga = Math.max(0, Math.trunc(Number(it.harga) || 0));
    jumlahQty += qty;
    totalNominal += qty * harga;
  }
  return {
    jumlahItem: list.length,
    jumlahQty,
    totalNominal,
  };
};

// ---------------- Batas dari server ----------------

/** Server menolak transaksi dan pembatalan untuk murid berstatus selain `aktif`. */
export const muridTidakAktif = (siswa) => Boolean(siswa?.status) && siswa.status !== 'aktif';

/** `BATAS_REVERSAL_KASIR_JAM` di server; hanya berlaku bagi kasir, tidak bagi Admin Sekolah. */
export const BATAS_REVERSAL_KASIR_JAM = 24;

export const lewatBatasBatalKasir = (dibuatPada, now = new Date()) =>
  Boolean(dibuatPada) && now.getTime() - new Date(dibuatPada).getTime() >= BATAS_REVERSAL_KASIR_JAM * 3600 * 1000;

// ---------------- Validasi & Payload Builders ----------------

export const validasiBerkasFotoMenu = (berkas) => {
  // Pembantu bersama hanya menolak ukuran negatif; berkas kosong pasti ditolak server (BERKAS_RUSAK).
  if (berkas && berkas.size === 0) {
    return { valid: false, pesan: 'Berkas foto kosong (0 byte). Pilih berkas lain.' };
  }
  return validasiSatuBerkasUnggah(berkas, {
    kategoriDiizinkan: ['gambar'],
    formatDiizinkan: FORMAT_FOTO_MENU,
    batasGambarByte: BATAS_GAMBAR_BYTE,
    batasTotalByte: BATAS_GAMBAR_BYTE,
  });
};

export const bisaPratinjauFotoMenu = (berkas) => {
  const info = deteksiJenisBerkasUnggah(berkas);
  return Boolean(info && info.kategori === 'gambar' && info.format !== 'heic');
};

export const validasiMenu = ({ nama_menu, kategori, harga, foto_file }) => {
  const nama = String(nama_menu ?? '').trim();
  if (!nama) return 'Nama menu wajib diisi.';
  if (nama.length < BATAS_KANTIN.NAMA_MENU_MIN) {
    return `Nama menu minimal ${BATAS_KANTIN.NAMA_MENU_MIN} karakter.`;
  }
  if (nama.length > BATAS_KANTIN.NAMA_MENU_MAX) {
    return `Nama menu maksimal ${BATAS_KANTIN.NAMA_MENU_MAX} karakter.`;
  }
  if (!KATEGORI_SAH.has(kategori)) {
    return 'Kategori menu harus salah satu dari makanan, minuman, snack, atau lainnya.';
  }
  const hargaNum = Number(harga);
  if (harga === '' || harga === null || harga === undefined || !Number.isInteger(hargaNum) || hargaNum < 0) {
    return 'Harga menu harus berupa bilangan bulat rupiah minimal 0.';
  }
  if (foto_file) {
    const hasilFoto = validasiBerkasFotoMenu(foto_file);
    if (!hasilFoto.valid) {
      return hasilFoto.pesan || 'Berkas foto menu tidak valid.';
    }
  }
  return '';
};

export const bangunPayloadMenu = ({ nama_menu, kategori, harga, is_tersedia, hapus_foto = false }) => {
  const payload = {
    nama_menu: String(nama_menu ?? '').trim(),
    kategori,
    harga: Math.trunc(Number(harga)),
    is_tersedia: Boolean(is_tersedia),
  };
  if (hapus_foto) payload.hapus_foto = true;
  return payload;
};

export const bangunFormDataMenu = ({ nama_menu, kategori, harga, is_tersedia, foto_file = null, hapus_foto = false }) => {
  const payload = bangunPayloadMenu({
    nama_menu,
    kategori,
    harga,
    is_tersedia,
    hapus_foto: !foto_file && Boolean(hapus_foto),
  });
  const formData = new FormData();
  formData.append('nama_menu', payload.nama_menu);
  formData.append('kategori', payload.kategori);
  formData.append('harga', String(payload.harga));
  formData.append('is_tersedia', String(payload.is_tersedia));
  if (payload.hapus_foto) {
    formData.append('hapus_foto', 'true');
  }
  if (foto_file) {
    formData.append('foto', foto_file);
  }
  return formData;
};

// ---------------- Hasil kiriman menu yang belum pasti ----------------

/** Sasaran kunci kirim ulang (`useKunciHasilTidakPasti`): per akun, lalu "tambah" atau menu yang diubah. */
export const kunciSasaranMenu = (userId, mode, id) =>
  mode === 'ubah' ? `menu-kantin:${userId}:ubah:${id}` : `menu-kantin:${userId}:buat`;

/** Ringkasan kecil kiriman untuk dibandingkan dengan daftar sesudah muat ulang. */
export const konteksKirimMenu = ({ mode, id, payload, awal }) => ({
  mode,
  id,
  nama_menu: String(payload?.get('nama_menu') ?? ''),
  kategori: payload?.get('kategori'),
  harga: Number(payload?.get('harga')),
  is_tersedia: payload?.get('is_tersedia') === 'true',
  gantiFoto: Boolean(payload?.get('foto')),
  hapusFoto: payload?.get('hapus_foto') === 'true',
  awal: awal
    ? {
        nama_menu: awal.nama_menu,
        kategori: awal.kategori,
        harga: awal.harga,
        is_tersedia: awal.is_tersedia,
        foto_url: awal.foto_url,
      }
    : null,
});

const isianSama = (a, b) =>
  a.nama_menu === b.nama_menu &&
  a.kategori === b.kategori &&
  Number(a.harga) === Number(b.harga) &&
  Boolean(a.is_tersedia) === Boolean(b.is_tersedia);

/** Keterangan sesudah muat ulang. `items` hanya halaman daftar yang sedang tampil, jadi "tidak ada" tidak pasti. */
export const bandingkanKirimanMenu = (konteks, items = []) => {
  const { mode, id, nama_menu, gantiFoto, hapusFoto, awal } = konteks;
  if (mode !== 'ubah') {
    const nama = nama_menu.toLowerCase();
    return items.some((it) => String(it.nama_menu).trim().toLowerCase() === nama)
      ? `Menu bernama "${nama_menu}" sudah ada di daftar. Jangan simpan lagi bila itu menu yang baru dikirim.`
      : `Menu bernama "${nama_menu}" tidak terlihat pada daftar yang sedang tampil. Periksa daftar menu sebelum menyimpan lagi.`;
  }
  const server = items.find((it) => it.id === id);
  if (!server) {
    return 'Menu ini tidak terlihat pada daftar yang sedang tampil. Periksa daftar menu sebelum menyimpan lagi.';
  }
  const fotoBerubah = (server.foto_url || '') !== (awal?.foto_url || '');
  if (isianSama(server, konteks) && (!gantiFoto || fotoBerubah) && (!hapusFoto || !server.foto_url)) {
    return 'Data menu di server sudah sama dengan isian yang dikirim. Tutup dialog tanpa menyimpan lagi.';
  }
  if (awal && isianSama(server, awal) && !fotoBerubah) {
    return 'Data menu di server belum berubah. Simpan lagi bila masih diperlukan.';
  }
  return 'Data menu di server sudah berubah dan tidak sama dengan isian yang dikirim. Tutup dialog, lalu buka lagi menu ini dari daftar sebelum menyimpan.';
};

export const validasiPinForm = ({ pin_baru, pin_lama, punyaPin }) => {
  if (punyaPin) {
    if (!pin_lama || !POLA_PIN.test(String(pin_lama))) {
      return 'PIN lama wajib diisi berupa tepat 6 digit angka.';
    }
  }
  if (!pin_baru || !POLA_PIN.test(String(pin_baru))) {
    return 'PIN baru harus terdiri dari tepat 6 digit angka (0-9).';
  }
  return '';
};

export const bangunPayloadPin = ({ pin_baru, pin_lama, punyaPin }) => {
  const payload = { pin_baru: String(pin_baru) };
  if (punyaPin) payload.pin_lama = String(pin_lama);
  return payload;
};

export const validasiLimitForm = ({ tanpaBatas, limit_harian }) => {
  if (tanpaBatas) return '';
  const angka = Number(limit_harian);
  if (limit_harian === '' || limit_harian === null || limit_harian === undefined) {
    return 'Masukkan nominal limit harian atau pilih Tanpa Batas.';
  }
  if (!Number.isInteger(angka) || angka < 0) {
    return 'Limit belanja harian harus berupa bilangan bulat non-negatif.';
  }
  return '';
};

export const bangunPayloadLimit = ({ tanpaBatas, limit_harian }) => ({
  limit_harian: tanpaBatas ? null : Math.trunc(Number(limit_harian)),
});

export const validasiTopup = ({ siswa, nominal, catatan }) => {
  if (!siswa?.id) return 'Pilih murid penerima top-up terlebih dahulu.';
  const angka = Number(nominal);
  if (!Number.isInteger(angka) || angka <= 0) {
    return 'Nominal top-up harus berupa bilangan bulat lebih dari 0 rupiah.';
  }
  if (String(catatan ?? '').trim().length > BATAS_KANTIN.CATATAN_MAX) {
    return `Catatan maksimal ${BATAS_KANTIN.CATATAN_MAX} karakter.`;
  }
  return '';
};

export const bangunPayloadTopup = ({ siswaId, nominal, idempotencyKey, catatan }) => {
  const teks = String(catatan ?? '').trim();
  return {
    siswa_id: siswaId,
    nominal: Math.trunc(Number(nominal)),
    idempotency_key: idempotencyKey,
    ...(teks ? { catatan: teks } : {}),
  };
};

/**
 * `kirimUlang`: pesanan yang sama sedang berhasil-belum-pasti. Saldo dan sisa limit mungkin sudah terpotong oleh
 * percobaan itu, jadi keduanya diserahkan ke server (yang memutar ulang transaksi bila memang sudah tersimpan).
 */
export const validasiCheckout = ({
  siswa,
  dompet,
  pemakaianHariIni = 0,
  jenisUnit = 'KANTIN',
  sumberSaku = null,
  keranjang,
  pin,
  tokenQrBayar = '',
  tokenQrKedaluwarsaPada = null,
  catatan = '',
  unitAktif = true,
  now = new Date(),
  kirimUlang = false,
}) => {
  if (!unitAktif) return 'Unit kantin sedang dinonaktifkan sehingga transaksi kasir dikunci sementara.';
  if (!siswa?.id) return 'Pilih atau scan kartu murid terlebih dahulu.';
  if (muridTidakAktif(siswa)) return 'Status murid ini tidak aktif sehingga tidak dapat bertransaksi di kantin.';
  if (!dompet) return 'Murid ini belum memiliki dompet aktif. Silakan top-up atau atur PIN dompet terlebih dahulu.';
  if (!dompet.is_aktif) return 'Dompet murid sedang dinonaktifkan.';
  if (!dompet.punya_pin) return 'PIN dompet murid belum diatur. Atur PIN terlebih dahulu di menu Dompet Murid.';
  if (dompet.terkunci_sampai && new Date(dompet.terkunci_sampai).getTime() > now.getTime()) {
    return 'Dompet terkunci sementara akibat batas percobaan PIN salah.';
  }
  const adalahKoperasi = String(jenisUnit || 'KANTIN').trim().toUpperCase() === 'KOPERASI';
  if (sumberSaku) {
    if (!adalahKoperasi) return 'Saku Koperasi hanya dapat digunakan pada unit Koperasi Sekolah.';
    if (String(sumberSaku.kategori || '').toUpperCase() !== 'KOPERASI') {
      return 'Hanya saku berkategori Koperasi yang dapat dipakai sebagai sumber pembayaran Koperasi.';
    }
  }
  const { jumlahItem, totalNominal } = hitungRingkasanKeranjang(keranjang);
  if (jumlahItem === 0) return 'Keranjang belanja masih kosong.';
  if (jumlahItem > BATAS_KANTIN.ITEM_BELANJA_MAX) {
    return `Keranjang belanja maksimal berisi ${BATAS_KANTIN.ITEM_BELANJA_MAX} jenis menu.`;
  }
  if ((keranjang || []).some((it) => !Number.isInteger(Number(it.jumlah)) || Number(it.jumlah) < 1 || Number(it.jumlah) > BATAS_KANTIN.JUMLAH_PER_ITEM_MAX)) {
    return `Jumlah setiap item menu harus antara 1 sampai ${BATAS_KANTIN.JUMLAH_PER_ITEM_MAX}.`;
  }
  if (totalNominal <= 0) return 'Total belanja harus lebih dari Rp 0.';
  if (String(catatan ?? '').trim().length > BATAS_KANTIN.CATATAN_MAX) {
    return `Catatan maksimal ${BATAS_KANTIN.CATATAN_MAX} karakter.`;
  }
  if (!kirimUlang) {
    if (sumberSaku) {
      if (Number(sumberSaku.saldo || 0) < totalNominal) {
        return `Saldo Saku Koperasi (${formatRupiah(sumberSaku.saldo)}) tidak mencukupi total belanja (${formatRupiah(totalNominal)}).`;
      }
    } else if (Number(dompet.saldo) < totalNominal) {
      return `Saldo murid (${formatRupiah(dompet.saldo)}) tidak mencukupi total belanja (${formatRupiah(totalNominal)}).`;
    }
  }
  const sisa = kirimUlang || adalahKoperasi ? null : sisaLimitHarian(dompet, pemakaianHariIni);
  if (sisa !== null && totalNominal > sisa) {
    return `Total belanja melebihi sisa limit harian murid (${formatRupiah(sisa)}).`;
  }
  const tokenTrim = String(tokenQrBayar ?? '').trim();
  if (tokenTrim) {
    if (!apakahTokenQrBayar(tokenTrim)) {
      return 'Kode QR bayar tidak valid. Minta murid membuat kode QR bayar baru.';
    }
    if (!kirimUlang && tokenQrKedaluwarsaPada && new Date(tokenQrKedaluwarsaPada).getTime() <= now.getTime()) {
      return 'Kode QR bayar HP sudah kedaluwarsa. Minta murid membuat kode QR bayar baru.';
    }
    return '';
  }
  if (!POLA_PIN.test(String(pin ?? ''))) {
    return 'PIN murid wajib berupa 6 digit angka.';
  }
  return '';
};

export const bangunPayloadCheckout = ({
  siswaId,
  pin,
  tokenQrBayar = '',
  sumberSakuId = null,
  keranjang,
  idempotencyKey,
  catatan,
}) => {
  const teks = String(catatan ?? '').trim();
  const tokenTrim = String(tokenQrBayar ?? '').trim();
  return {
    siswa_id: siswaId,
    ...(tokenTrim ? { token_qr_bayar: tokenTrim } : { pin: String(pin) }),
    ...(sumberSakuId ? { sumber_saku_id: Number(sumberSakuId) } : {}),
    items: (keranjang || []).map((it) => ({
      menu_id: Number(it.menu_id),
      jumlah: Math.trunc(Number(it.jumlah)),
    })),
    idempotency_key: idempotencyKey,
    ...(teks ? { catatan: teks } : {}),
  };
};

export const validasiReversal = ({ transaksi, alasan }) => {
  if (!transaksi?.id) return 'Transaksi tidak valid.';
  if (transaksi.jenis_transaksi !== 'BELANJA') {
    return 'Hanya transaksi BELANJA yang dapat dilakukan reversal.';
  }
  if (transaksi.reversal) {
    return 'Transaksi ini sudah pernah direversal.';
  }
  const teks = String(alasan ?? '').trim();
  if (teks.length < BATAS_KANTIN.ALASAN_REVERSAL_MIN) {
    return `Alasan reversal minimal ${BATAS_KANTIN.ALASAN_REVERSAL_MIN} karakter.`;
  }
  if (teks.length > BATAS_KANTIN.ALASAN_REVERSAL_MAX) {
    return `Alasan reversal maksimal ${BATAS_KANTIN.ALASAN_REVERSAL_MAX} karakter.`;
  }
  return '';
};

export const bangunPayloadReversal = ({ alasan, idempotencyKey }) => ({
  alasan: String(alasan ?? '').trim(),
  idempotency_key: idempotencyKey,
});

// ---------------- Gerbang Konteks & Galat ----------------

export const pesanGalatKantin = (err, fallback = 'Terjadi kesalahan saat memproses permintaan.') => {
  const data = err?.response?.data;
  const galatIsian = Array.isArray(data?.errors) ? data.errors.map(teksServerAman).filter(Boolean) : [];
  if (galatIsian.length > 0) return galatIsian.join(', ');
  return teksServerAman(data?.msg) || teksServerAman(data?.message) || fallback;
};

/**
 * Pesan server untuk 503 `PENYEDIA_PG_GALAT`; `null` untuk galat lain. Kode ini dipakai sebelum saldo dipesan maupun sesudah
 * transfer yang hasilnya belum pasti, jadi hanya pesannya yang menjelaskan keadaan sebenarnya.
 */
export const pesanPenyediaPg = (err) => {
  const { status, data } = err?.response ?? {};
  return status === 503 && data?.kode === 'PENYEDIA_PG_GALAT' ? teksServerAman(data.msg) : null;
};

/** Menafsirkan status GET /api/v1/kantin/profil untuk GerbangKonteksKantin. */
export const bacaStatusGerbangKantin = ({ isError, error, profilData }) => {
  if (isError) {
    const httpStatus = error?.response?.status;
    const kode = error?.response?.data?.kode;
    if (httpStatus === 404 || kode === 'KANTIN_TIDAK_DITEMUKAN') {
      return {
        status: 'tautan_belum_ada',
        judul: 'Akun admin kantin belum ditautkan ke unit kantin',
        keterangan:
          teksServerAman(error?.response?.data?.msg) ||
          'Hubungi Admin Sekolah untuk menautkan akun ini ke unit kantin terlebih dahulu.',
        unitAktif: false,
      };
    }
    if (httpStatus === 403) {
      return {
        status: 'terlarang',
        judul: 'Akses Portal Admin Kantin ditolak',
        keterangan:
          teksServerAman(error?.response?.data?.msg) ||
          'Akun admin kantin sedang dinonaktifkan atau tidak memiliki akses ke portal ini.',
        unitAktif: false,
      };
    }
    return {
      status: 'galat',
      judul: 'Gagal memuat profil unit kantin',
      keterangan: pesanGalatKantin(error, 'Periksa koneksi internet lalu coba lagi.'),
      unitAktif: false,
    };
  }

  const unitAktif = Boolean(profilData?.kantin?.is_aktif);
  return {
    status: 'ok',
    judul: '',
    keterangan: unitAktif
      ? ''
      : 'Unit kantin sedang dinonaktifkan oleh Admin Sekolah. Profil, riwayat transaksi, dan laporan rekonsiliasi tetap dapat dilihat, namun kasir POS, kelola menu, pencairan, dan dompet murid dikunci sementara.',
    unitAktif,
  };
};
