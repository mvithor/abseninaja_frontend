// SATU-SATUNYA tempat pemanggilan API Laporan Kalender portal kepala sekolah. `klien` adalah axiosInstance (di uji: tiruan).
// Semua rute di bawah /api/v1/kepala-sekolah; tidak pernah memanggil rute portal lain dan tidak mengirim id sekolah.
// Satu permintaan kalender-harian untuk satu pilihan semester dan tingkat (bukan per hari atau per kelas). Batas laju laporan
// kalender (60 per menit, bersama pekan efektif, realisasi, dan kehadiran) memakai tenggat yang sama dengan modul bersama:
// tanpa pengulangan otomatis, jawaban berisi nama hanya di memori.
//
// Pekan efektif, realisasi, kehadiran, dan daftar tingkat dipakai ulang dari modul bersama (hanya diimpor, tidak diubah).

import { penyimpanKunciHasilTidakPasti, teksServerAman } from '../../utils/hasilTidakPasti.js';
import {
  PESAN_BENTUK_ASING, ambilDaftarTingkat, ambilKehadiran, ambilPekanEfektif, ambilRealisasi, klasifikasiGalatLaporan, pesanBatasLaju,
} from '../agenda-akademik/apiLaporanKalender.js';
import { PERAN } from '../agenda-akademik/aturanLaporanKalender.js';
import { susunKalender, susunPilihanSemesterKartu } from './aturanLaporanKalender.js';
import { CAKUPAN, penyimpanTenggat } from './tenggat.js';

export { OPSI_KUERI_LAPORAN_KALENDER, pesanBatasLaju } from '../agenda-akademik/apiLaporanKalender.js';

export const PERAN_KEPSEK = 'kepala-sekolah';
const AKAR = 'laporan-kalender';

export const kunciSemesterKepsek = (userId) => [AKAR, userId, PERAN_KEPSEK, 'semester-kartu'];
export const kunciTingkatKepsek = (userId) => [AKAR, userId, PERAN_KEPSEK, 'tingkat'];
export const kunciKalenderHarian = (userId, p) => [AKAR, userId, PERAN_KEPSEK, 'harian', p.semesterId ?? null, p.tingkatId ?? null];
export const kunciPekanKepsek = (userId, p) => [AKAR, userId, PERAN_KEPSEK, 'pekan', p.semesterId ?? null, p.tingkatId ?? null];
export const kunciRealisasiKepsek = (userId, p) => [AKAR, userId, PERAN_KEPSEK, 'realisasi', p.semesterId ?? null, p.tingkatId ?? null];
export const kunciKehadiranKepsek = (userId, p) => [
  AKAR, userId, PERAN_KEPSEK, 'kehadiran', p.semesterId ?? null, p.tingkatId ?? null, p.rincian, p.kelasId ?? null, p.halaman ?? null,
];

const PESAN_KALENDER_BELUM_DIATUR = 'Kalender semester belum diatur. Minta admin sekolah mengatur tanggal semester dan agendanya.';

const info = (jenis, pesan, lain = {}) => ({
  jenis, pesan, bisaCobaLagi: true, ...lain,
});
const bungkus = (keterangan) => Object.assign(new Error(keterangan.pesan), { pesanPengguna: keterangan.pesan, info: keterangan });
const dibatalkan = (err) => err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || err?.name === 'AbortError';

function klasifikasi(err, peran) {
  const status = err?.response?.status ?? null;
  const data = err?.response?.data;
  if (status === 409 && data?.kode === 'SEMESTER_BELUM_DIATUR') {
    return info('kalender_belum_diatur', teksServerAman(data?.msg) ?? PESAN_KALENDER_BELUM_DIATUR, { bisaCobaLagi: false });
  }
  return klasifikasiGalatLaporan(err, peran);
}

const tanpaKosong = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== ''));

/**
 * GET /{portal}/laporan/kalender-harian: satu permintaan per pilihan semester dan tingkat. Bawaan portal kepala sekolah; portal guru
 * memberi `peran` dan penyusun jawabannya sendiri (jawabannya menambah kelas wali).
 */
export async function ambilKalenderHarian(klien, { semesterId, tingkatId } = {}, signal, { peran = PERAN_KEPSEK, susun = susunKalender } = {}) {
  const sisa = penyimpanTenggat.sisaDetik(CAKUPAN.laporanKalender);
  if (sisa > 0) throw bungkus(info('batas_laju', pesanBatasLaju(sisa), { tunggu: sisa }));
  const sesiKirim = penyimpanKunciHasilTidakPasti.sesi();
  let badan;
  try {
    badan = (await klien.get(`${PERAN[peran].dasar}/kalender-harian`, {
      params: tanpaKosong({ semester_id: semesterId, tingkat_id: tingkatId }), ...(signal ? { signal } : {}),
    }))?.data;
  } catch (err) {
    if (dibatalkan(err)) throw err;
    const keterangan = klasifikasi(err, peran);
    if (keterangan.jenis === 'batas_laju') penyimpanTenggat.catat(CAKUPAN.laporanKalender, keterangan.tunggu, sesiKirim);
    throw bungkus(keterangan);
  }
  const kalender = susun(badan);
  if (!kalender) throw bungkus(info('bentuk_asing', PESAN_BENTUK_ASING));
  return kalender;
}

async function ambilDaftar(klien, jalur, signal, peran = PERAN_KEPSEK) {
  let badan;
  try {
    badan = (await klien.get(jalur, { params: {}, ...(signal ? { signal } : {}) }))?.data;
  } catch (err) {
    if (dibatalkan(err)) throw err;
    throw bungkus(klasifikasiGalatLaporan(err, peran));
  }
  if (!Array.isArray(badan?.data)) throw bungkus(info('bentuk_asing', PESAN_BENTUK_ASING));
  return badan.data;
}

/** Semester dikelompokkan menurut tahun ajaran, dengan tanggal mulai dan selesai. Bukan bagian jatah laporan. */
export const ambilDaftarSemesterKepsek = async (klien, signal, peran = PERAN_KEPSEK) => (
  susunPilihanSemesterKartu(await ambilDaftar(klien, PERAN[peran].semester, signal, peran))
);
export const ambilDaftarTingkatKepsek = (klien, signal) => ambilDaftarTingkat(klien, PERAN_KEPSEK, signal);

export const ambilPekanKepsek = (klien, p, signal) => ambilPekanEfektif(klien, PERAN_KEPSEK, p, signal);
export const ambilRealisasiKepsek = (klien, p, signal) => ambilRealisasi(klien, PERAN_KEPSEK, p, signal);
export const ambilKehadiranKepsek = (klien, p, signal) => ambilKehadiran(klien, PERAN_KEPSEK, p, signal);
