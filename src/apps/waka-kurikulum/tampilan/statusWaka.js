// Rupa status dokumen perangkat ajar pada rancangan: teks dan kelas warna (.wtg.d/.m/.r/.b/.l). Aturan murni.
import { STATUS_PERANGKAT } from '../../../components/perangkat-ajar/perangkatAjarConfig.js';

export const RUPA_STATUS = Object.freeze({
  [STATUS_PERANGKAT.DISETUJUI]: Object.freeze({ kelas: 'd', teks: 'Disetujui' }),
  [STATUS_PERANGKAT.MENUNGGU_VALIDASI]: Object.freeze({ kelas: 'm', teks: 'Menunggu validasi' }),
  [STATUS_PERANGKAT.PERLU_REVISI]: Object.freeze({ kelas: 'r', teks: 'Perlu revisi' }),
  [STATUS_PERANGKAT.BELUM_UNGGAH]: Object.freeze({ kelas: 'b', teks: 'Belum diunggah' }),
  // Bukan status server: penanda dari `terlambat`.
  lewat: Object.freeze({ kelas: 'l', teks: 'Lewat tenggat' }),
});

/** Status tak dikenal diperlakukan sebagai belum diunggah, sama dengan StatusPerangkatChip. */
export const rupaStatus = (status) => RUPA_STATUS[status] ?? RUPA_STATUS[STATUS_PERANGKAT.BELUM_UNGGAH];
