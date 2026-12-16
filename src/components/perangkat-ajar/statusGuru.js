// Kamus keadaan dokumen untuk portal guru. Label empat status dasar selalu diambil dari STATUS_CONFIG (satu sumber
// dengan Waka). Keadaan tambahan (terkunci, kunci dibuka, draf) hanya ada di sisi guru dan tidak mengubah arti kamus Waka.

import {
  formatTanggalWaktu, isKunciDibuka, statusUnggah, STATUS_CONFIG, STATUS_PERANGKAT,
} from './perangkatAjarConfig.js';

export const KATEGORI = Object.freeze({
  DISETUJUI: 'disetujui',
  MENUNGGU: 'menunggu_validasi',
  PERLU_REVISI: 'perlu_revisi',
  BELUM_UNGGAH: 'belum_unggah',
  TERKUNCI: 'terkunci',
  KUNCI_DIBUKA: 'kunci_dibuka',
  DRAF_BELUM_DIKIRIM: 'draf_belum_dikirim',
  DRAF_PERBAIKAN: 'draf_perbaikan',
});

export const LABEL_KATEGORI = Object.freeze({
  [KATEGORI.DISETUJUI]: STATUS_CONFIG[STATUS_PERANGKAT.DISETUJUI].label,
  [KATEGORI.MENUNGGU]: STATUS_CONFIG[STATUS_PERANGKAT.MENUNGGU_VALIDASI].label,
  [KATEGORI.PERLU_REVISI]: STATUS_CONFIG[STATUS_PERANGKAT.PERLU_REVISI].label,
  [KATEGORI.BELUM_UNGGAH]: STATUS_CONFIG[STATUS_PERANGKAT.BELUM_UNGGAH].label,
  [KATEGORI.TERKUNCI]: 'Terkunci',
  [KATEGORI.KUNCI_DIBUKA]: 'Kunci dibuka',
  [KATEGORI.DRAF_BELUM_DIKIRIM]: 'Belum dikirim',
  [KATEGORI.DRAF_PERBAIKAN]: 'Perbaikan belum dikirim',
});

/** Status permintaan buka kunci guru (K11, operasional.MD 69.1). */
export const LABEL_PERMINTAAN = Object.freeze({
  MENUNGGU: 'Permintaan dikirim',
  DIBUKA: 'Kunci dibuka',
  DITOLAK: 'Permintaan ditolak',
  DIBATALKAN: 'Permintaan dibatalkan',
});

/**
 * Keadaan yang ditampilkan untuk satu dokumen. Urutan: draf (versi tertinggi belum dikirim), status yang sudah dikirim,
 * terkunci, lalu kunci yang dibuka Waka. Bidang `draf` tidak ada pada backend lama dan dibaca sebagai tanpa draf.
 */
export const kategoriDokumen = (dokumen, now = new Date()) => {
  const status = dokumen?.status || STATUS_PERANGKAT.BELUM_UNGGAH;
  if (status === STATUS_PERANGKAT.DISETUJUI) return KATEGORI.DISETUJUI;
  if (status === STATUS_PERANGKAT.MENUNGGU_VALIDASI) return KATEGORI.MENUNGGU;
  if (dokumen?.draf) {
    return status === STATUS_PERANGKAT.PERLU_REVISI ? KATEGORI.DRAF_PERBAIKAN : KATEGORI.DRAF_BELUM_DIKIRIM;
  }
  if (statusUnggah(dokumen, now).terkunci) return KATEGORI.TERKUNCI;
  if (isKunciDibuka(dokumen, now)) return KATEGORI.KUNCI_DIBUKA;
  return status === STATUS_PERANGKAT.PERLU_REVISI ? KATEGORI.PERLU_REVISI : KATEGORI.BELUM_UNGGAH;
};

/** "Kunci dibuka Waka sampai 18 Des 2026, 12.00" (zona sekolah); kosong bila kunci tidak berlaku. */
export const teksKunciDibuka = (dokumen, timezone, now = new Date()) => (
  isKunciDibuka(dokumen, now) ? `Kunci dibuka Waka sampai ${formatTanggalWaktu(dokumen.kunci_dibuka.sampai, timezone)}` : ''
);
