// Tenggat `Retry-After` per sesi masuk dan per cakupan permintaan. Disimpan di luar state komponen supaya tidak hilang
// saat pindah murid atau layar. Cakupan `semua` (429) berlaku untuk setiap permintaan dashboard kepala sekolah;
// cakupan `tulis` (503 DASHBOARD_SIBUK, kunci akun kepala) berlaku untuk penulisan tindak lanjut murid mana pun.
// Jalur otomatis (ulang kueri) dan manual ("Coba lagi", simpan) memakai tenggat yang sama.

import { penyimpanKunciHasilTidakPasti } from '../../utils/hasilTidakPasti.js';

// `semua` dan `tulis` dipakai DK-A. Kinerja Guru (DK-B) memakai cakupan PER ENDPOINT karena backend membatasi laju per akun
// dan rute: 429 pada Peringkat tidak boleh menahan Perangkat Ajar, Kepatuhan, atau dashboard kepala lain yang masih punya jatah.
export const CAKUPAN = Object.freeze({
  semua: 'semua',
  tulis: 'tulis',
  // Bacaan berat PMB: 503 DASHBOARD_SIBUK pada GET /pmb/ringkasan menahan bacaan PMB saja (bukan penulisan tindak lanjut).
  pmb: 'pmb',
  // Rincian satu murid (panel "Lihat"): bacaan berat sendiri; 503 DASHBOARD_SIBUK menahan rincian saja.
  rincianMurid: 'rincian-murid',
  kinerjaKepatuhan: 'kinerja-kepatuhan',
  kinerjaPeringkat: 'kinerja-peringkat',
  kinerjaPerangkatAjar: 'kinerja-perangkat-ajar',
  kinerjaTugasPenilaian: 'kinerja-tugas-penilaian',
  kinerjaSemester: 'kinerja-semester',
  // Laporan Bulanan punya batas laju sendiri di server (ringkasan dan PDF berbagi jatah).
  laporanBulanan: 'laporan-bulanan',
  // Tiga Laporan Kalender (semua portal) berbagi satu jatah di server.
  laporanKalender: 'laporan-kalender',
});
export const JEDA_BAWAAN_DETIK = 2;
/** Batas wajar satu jam supaya header yang keliru tidak mengunci layar tanpa akhir. */
export const JEDA_MAKS_DETIK = 3600;

/**
 * Detik tunggu dari nilai header `Retry-After`: bilangan bulat detik ATAU tanggal HTTP. Tanggal yang sudah lewat menjadi
 * 1 detik; tidak terbaca atau negatif memakai bawaan. 90 detik tetap 90.
 */
export function detikDariRetryAfter(mentah, sekarang = Date.now(), bawaan = JEDA_BAWAAN_DETIK) {
  if (mentah === null || mentah === undefined) return bawaan;
  const teks = String(mentah).trim();
  if (teks === '') return bawaan;
  let detik;
  if (/^\d+(\.\d+)?$/.test(teks)) {
    detik = Math.ceil(Number(teks));
  } else {
    // Tanggal HTTP memuat nama hari atau bulan; angka negatif dan teks lain memakai bawaan.
    if (!/[A-Za-z]/.test(teks)) return bawaan;
    const waktu = Date.parse(teks);
    if (Number.isNaN(waktu)) return bawaan;
    detik = Math.ceil((waktu - sekarang) / 1000);
  }
  if (!Number.isFinite(detik)) return bawaan;
  return Math.min(JEDA_MAKS_DETIK, Math.max(1, detik));
}

/**
 * Penyimpan tenggat. `sesi` menghasilkan nomor sesi masuk saat ini; tenggat dari sesi lain diabaikan (ganti akun
 * atau keluar tidak mewariskan tenggat).
 */
export function buatPenyimpanTenggat({ sesi = () => penyimpanKunciHasilTidakPasti.sesi(), sekarang = () => Date.now() } = {}) {
  const peta = new Map();
  const pendengar = new Set();
  let versi = 0;
  const beritahu = () => { versi += 1; pendengar.forEach((fn) => fn()); };

  const sisaMs = (...cakupan) => {
    const kini = sekarang();
    const nomor = sesi();
    return cakupan.reduce((maks, c) => {
      const entri = peta.get(c);
      if (!entri || entri.sesi !== nomor) return maks;
      return Math.max(maks, entri.sampai - kini);
    }, 0);
  };

  return {
    /**
     * `sesiKirim`: nomor sesi saat permintaan DIKIRIM. Jawaban yang tiba sesudah sesi berganti (keluar atau ganti akun)
     * tidak boleh memasang tenggat untuk sesi baru dan diabaikan. Tanpa `sesiKirim`, dipakai sesi saat ini.
     */
    catat(cakupan, detik, sesiKirim = sesi()) {
      if (sesiKirim !== sesi()) return false;
      const sampai = sekarang() + detik * 1000;
      const lama = peta.get(cakupan);
      // Tenggat yang lebih jauh menang; tenggat lama dari sesi lain tidak dipertahankan.
      if (lama && lama.sesi === sesi() && lama.sampai >= sampai) return true;
      peta.set(cakupan, { sesi: sesi(), sampai });
      beritahu();
      return true;
    },
    sisaMs,
    /** Sisa detik (dibulatkan ke atas) untuk salah satu cakupan; 0 bila tidak ada tenggat. */
    sisaDetik: (...cakupan) => Math.ceil(Math.max(0, sisaMs(...cakupan)) / 1000),
    bersihkan() { peta.clear(); beritahu(); },
    /** Sesi berakhir: kosongkan tenggat, beri tahu pelanggan terakhir kali, lalu lepaskan semua langganan. */
    akhiriSesi() { peta.clear(); beritahu(); pendengar.clear(); },
    langgan(fn) { pendengar.add(fn); return () => { pendengar.delete(fn); }; },
    versi: () => versi,
  };
}

export const penyimpanTenggat = buatPenyimpanTenggat();

/** Dipasang pada pembersih cache sesi: sesi masuk berakhir atau berganti. */
export function akhiriSesiDashboardKepala() {
  // Menaikkan nomor sesi supaya jawaban permintaan yang masih berjalan dari sesi lama diabaikan.
  penyimpanKunciHasilTidakPasti.bersihkan();
  penyimpanTenggat.akhiriSesi();
}
