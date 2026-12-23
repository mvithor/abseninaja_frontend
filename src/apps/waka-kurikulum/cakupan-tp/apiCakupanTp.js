// SATU-SATUNYA tempat pemanggilan API Cakupan TP Waka Kurikulum. `klien` adalah axiosInstance (di uji: tiruan).
// Kontrak: operasional.MD backend bagian 56. Jawaban memuat nama guru: hanya di memori (opsi kueri Laporan Kalender:
// tanpa pengulangan otomatis, gcTime pendek). Tidak pernah mengirim `sekolah_id`.

import {
  PESAN_BENTUK_ASING, klasifikasiGalatLaporan,
} from '../../agenda-akademik/apiLaporanKalender.js';

export const JALUR_CAKUPAN = '/api/v1/waka-kurikulum/cakupan-tp';
export const PER_HALAMAN = 20;
export const PESAN_RINCIAN_TIDAK_ADA = 'Mapel kelas ini tidak ada lagi di daftar. Tutup lalu muat ulang halaman.';

const AKAR = 'waka-cakupan-tp';
export const kunciCakupan = (userId, p) => [AKAR, userId, 'daftar', p.semesterId ?? null, p.tingkatId ?? null, p.halaman];
export const kunciRincian = (userId, semesterId, offeringId) => [AKAR, userId, 'rincian', semesterId, offeringId];

const bungkus = (info) => Object.assign(new Error(info.pesan), { pesanPengguna: info.pesan, info });
const bentukAsing = () => bungkus({ jenis: 'bentuk_asing', pesan: PESAN_BENTUK_ASING, bisaCobaLagi: true });
const dibatalkan = (err) => err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || err?.name === 'AbortError';

async function ambil(klien, params, signal) {
  let badan;
  try {
    badan = (await klien.get(JALUR_CAKUPAN, { params, ...(signal ? { signal } : {}) }))?.data;
  } catch (err) {
    if (dibatalkan(err)) throw err;
    throw bungkus(klasifikasiGalatLaporan(err, 'waka-kurikulum'));
  }
  const sah = typeof badan?.meta === 'object' && badan.meta !== null && Array.isArray(badan.data)
    && badan.data.every((o) => Array.isArray(o?.pengampu));
  if (!sah) throw bentukAsing();
  return badan;
}

/** Satu halaman offering. `halaman` mulai dari 0; tanpa `semesterId` server memakai semester aktif. */
export const ambilCakupan = (klien, { semesterId, tingkatId, halaman }, signal) => ambil(klien, {
  ...(semesterId ? { semester_id: semesterId } : {}),
  ...(tingkatId ? { tingkat_id: tingkatId } : {}),
  page: halaman + 1,
  limit: PER_HALAMAN,
}, signal);

/**
 * Daftar TP satu offering. `semesterId` wajib diisi semester yang sedang tampil: tanpa itu server mencarinya di semester
 * aktif. Menjawab satu butir `data`.
 */
export async function ambilRincian(klien, { semesterId, offeringId }, signal) {
  let badan;
  try {
    badan = await ambil(klien, { semester_id: semesterId, offering_id: offeringId, rinci: 1 }, signal);
  } catch (err) {
    if (err.info?.jenis === 'tidak_ditemukan') throw bungkus({ ...err.info, pesan: PESAN_RINCIAN_TIDAK_ADA });
    throw err;
  }
  const butir = badan.data[0];
  if (!butir || !butir.pengampu.every((g) => Array.isArray(g.tp))) throw bentukAsing();
  return butir;
}
