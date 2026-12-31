// Opsi kueri presensi: satu tempat untuk kunci, fungsi pengambil, dan waktu segar, dipakai layar DAN uji (pengamat
// TanStack nyata dengan klien HTTP tiruan). Tanpa `refetchInterval`: tidak ada polling ke server.
import {
  ambilHariIni, ambilJamKerja, ambilPengaturan, ambilRekap, ambilRiwayatPegawai, ambilRiwayatSaya, ambilTerlambat, ambilTrenPegawai,
  kunciHariIni, kunciJamKerja, kunciPengaturan, kunciRekap, kunciRiwayatPegawai, kunciRiwayatSaya, kunciTerlambat, kunciTrenPegawai, ulangiMuat,
} from './apiPresensiPegawai.js';
import {
  cakupanBacaAdminJamKerja, cakupanBacaAdminPengaturan, cakupanBacaPresensi, jalankanBacaDenganTenggat,
} from './tenggatPresensi.js';

const MENIT = 60 * 1000;

export const opsiHariIni = (klien, userId) => ({
  queryKey: kunciHariIni(userId),
  queryFn: () => jalankanBacaDenganTenggat(cakupanBacaPresensi(userId), () => ambilHariIni(klien)),
  retry: ulangiMuat,
  staleTime: 30 * 1000,
});

export const opsiRiwayatSaya = (klien, userId, bulan) => ({
  queryKey: kunciRiwayatSaya(userId, bulan),
  queryFn: () => jalankanBacaDenganTenggat(cakupanBacaPresensi(userId), () => ambilRiwayatSaya(klien, bulan)),
  retry: ulangiMuat,
  staleTime: 2 * MENIT,
});

// Data kehadiran pegawai dibaca kepala sekolah: cache singkat dan dibuang saat layar ditinggalkan.
export const opsiRekap = (klien, userId, tanggal) => ({
  queryKey: kunciRekap(userId, tanggal),
  queryFn: () => jalankanBacaDenganTenggat(cakupanBacaPresensi(userId), () => ambilRekap(klien, tanggal)),
  retry: ulangiMuat,
  staleTime: 30 * 1000,
  gcTime: 5 * MENIT,
});

export const HARI_TERLAMBAT = 14;
export const HARI_TREN_PEGAWAI = 7;

// Bacaan ringkasan berat: 4xx, 429, dan 503 tidak diulang otomatis (tenggat Retry-After dihormati lewat tombol Coba lagi);
// putus jaringan atau 500 diulang sekali saja.
export const ulangiMuatRingkasan = (jumlahGagal, galat) => (
  !galat?.tanpaUlang && galat?.status !== 429 && galat?.status !== 503 && jumlahGagal < 1
);

// Terlambat 14 hari dan tren 7 hari: dua bacaan ringkasan (bukan per pegawai), di bawah tenggat baca presensi yang sama.
// Hanya jalan untuk pengguna yang dikenal, tanpa pengambilan ulang saat jendela kembali fokus, dan dapat dibatalkan.
export const opsiTerlambat = (klien, userId) => ({
  queryKey: kunciTerlambat(userId, HARI_TERLAMBAT),
  queryFn: ({ signal } = {}) => jalankanBacaDenganTenggat(cakupanBacaPresensi(userId), () => ambilTerlambat(klien, HARI_TERLAMBAT, signal)),
  enabled: Boolean(userId),
  retry: ulangiMuatRingkasan,
  refetchOnWindowFocus: false,
  staleTime: 30 * 1000,
  gcTime: 5 * MENIT,
});

export const opsiTrenPegawai = (klien, userId) => ({
  queryKey: kunciTrenPegawai(userId, HARI_TREN_PEGAWAI),
  queryFn: ({ signal } = {}) => jalankanBacaDenganTenggat(cakupanBacaPresensi(userId), () => ambilTrenPegawai(klien, HARI_TREN_PEGAWAI, signal)),
  enabled: Boolean(userId),
  retry: ulangiMuatRingkasan,
  refetchOnWindowFocus: false,
  staleTime: 30 * 1000,
  gcTime: 5 * MENIT,
});

export const opsiRiwayatPegawai = (klien, userId, { pegawaiId, dari, sampai }) => ({
  queryKey: kunciRiwayatPegawai(userId, pegawaiId, dari, sampai),
  queryFn: () => jalankanBacaDenganTenggat(
    cakupanBacaPresensi(userId), () => ambilRiwayatPegawai(klien, { pegawaiId, dari, sampai }),
  ),
  retry: ulangiMuat,
  staleTime: 30 * 1000,
  gcTime: 5 * MENIT,
});

// Pengaturan admin: tidak disegarkan otomatis saat jendela difokuskan supaya isian yang sedang diubah tidak tertimpa.
export const opsiPengaturan = (klien, userId) => ({
  queryKey: kunciPengaturan(userId),
  queryFn: () => jalankanBacaDenganTenggat(cakupanBacaAdminPengaturan(userId), () => ambilPengaturan(klien)),
  retry: ulangiMuat,
  staleTime: 5 * MENIT,
  refetchOnWindowFocus: false,
});

export const opsiJamKerja = (klien, userId) => ({
  queryKey: kunciJamKerja(userId),
  queryFn: () => jalankanBacaDenganTenggat(cakupanBacaAdminJamKerja(userId), () => ambilJamKerja(klien)),
  retry: ulangiMuat,
  staleTime: 5 * MENIT,
  refetchOnWindowFocus: false,
});
