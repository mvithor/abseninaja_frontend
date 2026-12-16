// Pemanggilan API Laporan Kalender portal guru untuk susunan kalender semester. Semua rute di bawah /api/v1/guru dan tidak
// mengirim id sekolah atau pegawai. Pekan efektif, realisasi, kehadiran wali, dan daftar tingkat memakai fungsi modul bersama;
// kalender-harian dan daftar semester bertanggal memakai pengambil portal kepala sekolah dengan peran guru (satu jatah laju).

import {
  ambilKehadiran, ambilPekanEfektif, ambilRealisasi, kunciSemesterLaporan,
} from '../../agenda-akademik/apiLaporanKalender.js';
import { ambilDaftarSemesterKepsek, ambilKalenderHarian } from '../../kepala-sekolah/apiLaporanKalender.js';
import { susunKalenderGuru } from './aturanLaporanGuru.js';

const PERAN_GURU = 'guru';

// Kunci sendiri: bentuk datanya (dikelompokkan per tahun ajaran) berbeda dari daftar semester halaman lama.
export const kunciSemesterGuru = (userId) => [...kunciSemesterLaporan(userId, PERAN_GURU), 'kartu'];
export const kunciKalenderGuru = (userId, p) => ['laporan-kalender', userId, PERAN_GURU, 'harian', p.semesterId ?? null, p.tingkatId ?? null];

export const ambilDaftarSemesterGuru = (klien, signal) => ambilDaftarSemesterKepsek(klien, signal, PERAN_GURU);
/** GET /guru/laporan/kalender-harian: satu permintaan per pilihan semester dan tingkat. */
export const ambilKalenderGuru = (klien, p, signal) => ambilKalenderHarian(klien, p, signal, { peran: PERAN_GURU, susun: susunKalenderGuru });
export const ambilPekanGuru = (klien, p, signal) => ambilPekanEfektif(klien, PERAN_GURU, p, signal);
export const ambilRealisasiGuru = (klien, p, signal) => ambilRealisasi(klien, PERAN_GURU, p, signal);
export const ambilKehadiranWali = (klien, p, signal) => ambilKehadiran(klien, PERAN_GURU, p, signal);
