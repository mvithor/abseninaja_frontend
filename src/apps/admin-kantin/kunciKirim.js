// Kunci idempoten mutasi uang kantin sesudah hasil belum pasti (tanpa React, dapat diuji dengan node:test).
// Kunci disimpan per ISI kiriman pada penyimpan hasil belum pasti: isi yang sama memakai kunci yang sama walau dialog
// ditutup atau pindah murid, isi yang berubah mendapat kunci baru. Penyimpan hanya hidup di memori satu sesi.

import {
  klasifikasiHasilTidakPasti,
  penyimpanKunciHasilTidakPasti,
} from '../../utils/hasilTidakPasti.js';

export const sasaranBelanja = ({ siswa_id: siswaId, items }) => {
  const barang = (items || [])
    .map((it) => `${Number(it.menu_id)}x${Math.trunc(Number(it.jumlah))}`)
    .sort()
    .join(',');
  return `kantin:belanja:${siswaId}:${barang}`;
};

export const sasaranTopup = ({ siswa_id: siswaId, nominal }) => `kantin:topup:${siswaId}:${Number(nominal)}`;

export const sasaranReversal = (transaksiId) => `kantin:reversal:${transaksiId}`;

export const sasaranPencairan = (kantinId, nominal) => `kantin:pencairan:${Number(kantinId)}:${Number(nominal)}`;

export const sasaranPencairanMandiri = (kantinId, nominal) =>
  `kantin:pencairan-mandiri:${Number(kantinId || 0)}:${Number(nominal)}`;

export const sasaranRefundWali = (siswaId) => `wali:refund:${String(siswaId || '')}`;

export const PESAN_BELUM_PASTI = Object.freeze({
  belanja:
    'Hasil pembayaran belum pasti karena jawaban server tidak diterima. Periksa Riwayat Transaksi sebelum menyerahkan pesanan. Selama halaman belum dimuat ulang, mengirim ulang pesanan yang sama tidak memotong saldo dua kali.',
  topup:
    'Hasil isi saldo belum pasti karena jawaban server tidak diterima. Periksa riwayat transaksi sebelum menerima uang lagi. Selama halaman belum dimuat ulang, mengirim ulang nominal yang sama tidak menambah saldo dua kali.',
  reversal:
    'Hasil pembatalan belum pasti karena jawaban server tidak diterima. Periksa riwayat transaksi. Selama halaman belum dimuat ulang, mengirim ulang pembatalan ini tidak mengembalikan saldo dua kali.',
  pencairan:
    'Hasil pencairan belum pasti karena jawaban server tidak diterima. Periksa riwayat pencairan sebelum menyerahkan dana. Selama halaman belum dimuat ulang, mengirim ulang unit dan nominal yang sama tidak mencatat pencairan dua kali.',
  pencairanMandiri:
    'Hasil penarikan dana belum pasti karena jawaban server tidak diterima. Periksa riwayat pencairan sebelum mengajukan lagi. Selama halaman belum dimuat ulang, mengirim ulang nominal yang sama tidak menarik dana dua kali.',
});

export const PESAN_SUDAH_TERCATAT = Object.freeze({
  belanja:
    'Saldo murid tidak terpotong lagi: pesanan ini sudah tercatat pada percobaan sebelumnya. Bila ini pesanan baru, susun ulang lalu bayar.',
  topup:
    'Saldo murid tidak bertambah lagi: isi saldo ini sudah tercatat pada percobaan sebelumnya. Bila uang yang baru diterima adalah setoran lain, kirim sekali lagi.',
  reversal:
    'Saldo murid tidak bertambah lagi: pembatalan ini sudah tercatat pada percobaan sebelumnya.',
  pencairan:
    'Saldo mengendap unit tidak berkurang lagi: pencairan ini sudah tercatat pada percobaan sebelumnya. Bila ada pencairan baru, kirim sekali lagi.',
  pencairanMandiri:
    'Penarikan dana ini sudah tercatat pada percobaan sebelumnya sehingga saldo tidak berkurang dua kali.',
});

// Jawaban yang dikirim sebelum server memeriksa kunci tidak menyatakan apa pun tentang percobaan terdahulu,
// jadi kunci yang tersimpan dipertahankan.
const STATUS_BUKAN_PUTUSAN = new Set([401, 408, 429]);
const KODE_BUKAN_PUTUSAN = new Set(['KONFLIK_DATA', 'KANTIN_NONAKTIF', 'ADMIN_KANTIN_TIDAK_AKTIF']);

export const kunciTersimpan = (sasaran, penyimpan = penyimpanKunciHasilTidakPasti) =>
  penyimpan.ambil(sasaran)?.konteks?.kunciIdem || null;

/** Menyalin variabel mutasi dengan kunci tersimpan, pada muatannya sendiri atau pada `payload`. */
export const denganKunci = (variabel, kunciIdem) => {
  if (!kunciIdem) return variabel;
  return variabel.payload
    ? { ...variabel, payload: { ...variabel.payload, idempotency_key: kunciIdem } }
    : { ...variabel, idempotency_key: kunciIdem };
};

/**
 * Mencatat jawaban satu kiriman. Tanpa `galat` berarti berhasil.
 * @returns {boolean} true bila hasilnya belum pasti dan kuncinya disimpan
 */
export const catatJawabanKirim = ({
  sasaran,
  variabel,
  galat = null,
  pesan = '',
  penyimpan = penyimpanKunciHasilTidakPasti,
}) => {
  if (galat) {
    const { hasilTidakPasti, status, kode } = klasifikasiHasilTidakPasti(galat);
    if (hasilTidakPasti) {
      const kunciIdem = (variabel.payload || variabel).idempotency_key;
      penyimpan.pasang(sasaran, { pesan, konteks: { kunciIdem } });
      return true;
    }
    if (galat.tanpaKirim || STATUS_BUKAN_PUTUSAN.has(status) || KODE_BUKAN_PUTUSAN.has(kode)) return false;
  }
  penyimpan.lepas(sasaran);
  return false;
};
