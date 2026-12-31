// Penolakan jabat tangan Socket.IO oleh backend: `connect_error` membawa `err.data.kode`. Galat jaringan biasa tidak membawanya.

const PESAN_PER_KODE = Object.freeze({
  SESI_TIDAK_SAH: 'Sesi masuk tidak berlaku lagi. Keluar, lalu masuk kembali untuk menghubungkan WhatsApp.',
  TIDAK_DIIZINKAN: 'Kode QR dan status sambungan WhatsApp hanya tersedia untuk admin sekolah.',
  LAYANAN_SEMENTARA: 'Pembaruan langsung WhatsApp sedang terganggu. Coba hubungkan lagi beberapa saat lagi.',
});

const PESAN_KODE_LAIN = 'Pembaruan langsung WhatsApp ditolak server. Coba hubungkan lagi beberapa saat lagi.';

/** @returns {string|null} kalimat untuk admin; null bila galat bukan penolakan server (tanpa `data.kode`) */
export function pesanPenolakanSoket(galat) {
  const kode = galat?.data?.kode;
  if (typeof kode !== 'string' || kode === '') return null;
  return Object.hasOwn(PESAN_PER_KODE, kode) ? PESAN_PER_KODE[kode] : PESAN_KODE_LAIN;
}
