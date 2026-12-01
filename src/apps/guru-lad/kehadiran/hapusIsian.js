// Hapus isian guru per sel pada kelas yang tersambung (operasional.MD 28.7, K3-6). Tanpa React dan tanpa axios.
// Yang dapat dihapus hanya catatan `MANUAL` atau `IMPOR`; tidak ada jalan mengubah atau membuat isian, dan salinan
// `ABSENIN` terkunci. Kalimat akibatnya ada di `KALIMAT_KEPUTUSAN` (sambungan/kehadiranSambung.js).

import { adalahHasilTidakPasti } from '../../../utils/hasilTidakPasti.js';

/** Sebutan asal catatan yang dapat dihapus. */
const ASAL_ISIAN_GURU = { MANUAL: 'isian manual', IMPOR: 'isian dari impor' };

export const sebutanIsian = (sumber) => (Object.hasOwn(ASAL_ISIAN_GURU, sumber) ? ASAL_ISIAN_GURU[sumber] : null);

export const isianGuru = (sumber) => sebutanIsian(sumber) !== null;

/** `sasaran`: `{ siswaId, pertemuanId, nama, nomor, tanggal, kode, asal }`. */
const sel = (s) => `${s.nama} pada P${s.nomor}`;

const peringatan = (teks) => ({ jenis: 'warning', tetap: true, teks });

const belumPasti = (s) => peringatan(
  `Belum pasti apakah isian ${sel(s)} terhapus. Data kelas dimuat ulang; hapus lagi bila isiannya masih tampil.`,
);

/** Pesan untuk jawaban 200. Tanpa hitungan `dihapus`, jawabannya bukan dari rute ini. */
export function hasilHapusIsian(sasaran, jawaban) {
  if (typeof jawaban?.dihapus !== 'number') return belumPasti(sasaran);
  if (jawaban.dihapus > 0) return { jenis: 'success', teks: `Isian ${sel(sasaran)} dihapus.` };
  return { jenis: 'info', tetap: true, teks: `Sel ${sel(sasaran)} sudah kosong. Tidak ada yang dihapus.` };
}

/** Pesan untuk permintaan yang gagal. `pesan`: kalimat dari jawaban server. Penolakan (4xx) tidak menghapus apa pun. */
export function galatHapusIsian(sasaran, error, pesan) {
  if (adalahHasilTidakPasti(error)) return belumPasti(sasaran);
  return peringatan(`${String(pesan).replace(/[.\s]+$/, '')}. Tidak ada yang terhapus.`);
}

/**
 * Mengapa konfirmasi yang sedang terbuka tidak berlaku lagi sesudah data dimuat ulang, atau `null`. `boleh`: hapus
 * masih ditawarkan pada kelas ini; `sumber`: asal catatan sel itu sekarang (`undefined` bila kosong).
 */
export function sasaranBerubah(sasaran, { boleh, sumber }) {
  if (!boleh) return 'Keadaan kehadiran kelas ini berubah, jadi konfirmasi hapus isian ditutup.';
  if (sumber === undefined) return `Sel ${sel(sasaran)} sudah kosong, jadi konfirmasi hapus ditutup.`;
  if (!isianGuru(sumber)) return `Isian ${sel(sasaran)} sekarang berasal dari Abseninaja, jadi tidak dapat dihapus di sini.`;
  return null;
}
