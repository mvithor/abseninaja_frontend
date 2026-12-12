// Tenggat `Retry-After` untuk BACAAN presensi (429 BATAS_LAJU_PRESENSI). Hanya di memori modul, terikat nomor sesi masuk
// (keluar atau ganti akun mengosongkannya, tanpa menyentuh penjaga sesi).
//
// Cakupan mengikuti pembatas backend (operasional.MD 38.1; `batasiLajuPegawai`): kunci `presensi:laju:<sekolah>:<pegawai>:baca`
// dipakai BERSAMA oleh portal presensi (hari ini, riwayat) dan rekap kepala sekolah (rekap, riwayat pegawai), karena
// pegawai yang sama dan jalur GET semuanya. Maka satu cakupan baca per akun melintasi halaman-halaman itu: 429 di Hari Ini
// menahan Riwayat, dan sebaliknya. Pengaturan admin berada di router lain tanpa pembatas itu, jadi cakupannya sendiri.
// Penulisan (masuk, pulang, koreksi) punya jatah tulis terpisah dan ditangani layar masing-masing.
import { buatPenyimpanTenggat } from '../kepala-sekolah/tenggat.js';
import { penyimpanKunciHasilTidakPasti } from '../../utils/hasilTidakPasti.js';

export const penyimpanTenggatPresensi = buatPenyimpanTenggat();

export const cakupanBacaPresensi = (userId) => `presensi-baca:${userId ?? 'x'}`;
export const cakupanBacaAdminPresensi = (userId) => `presensi-baca-admin:${userId ?? 'x'}`;

export const PESAN_TERLALU_SERING_BACA = 'Terlalu sering, coba lagi sebentar';

/** Galat tiruan 429 dengan bentuk yang sama seperti `galatKueri` di apiPresensiPegawai, tanpa permintaan ke server. */
const galatTenggat = (cakupan, sisaMs) => Object.assign(new Error(PESAN_TERLALU_SERING_BACA), {
  pesanPengguna: PESAN_TERLALU_SERING_BACA,
  pesan: PESAN_TERLALU_SERING_BACA,
  status: 429,
  kode: 'BATAS_LAJU_PRESENSI',
  fitur: null,
  jedaMs: sisaMs,
  fiturMati: false,
  perluMasukUlang: false,
  hasilTidakPasti: false,
  tanpaUlang: true,
  cakupanTenggat: cakupan,
});

/**
 * Menjalankan satu bacaan di bawah tenggat `cakupan`. Selama tenggat berlaku TIDAK ada permintaan yang dikirim (kueri
 * lain di cakupan yang sama, ulang otomatis, dan fokus jendela ikut tertahan) dan galat 429 tiruan dilempar. Galat 429
 * dari server mencatat tenggatnya (tenggat yang lebih jauh menang) dan diberi `cakupanTenggat` agar panel galat dapat
 * menghitung mundur. Jawaban yang tiba sesudah sesi berganti tidak mencatat tenggat (diabaikan penyimpan).
 */
export async function jalankanBacaDenganTenggat(cakupan, jalankan, penyimpan = penyimpanTenggatPresensi) {
  const sisa = penyimpan.sisaMs(cakupan);
  if (sisa > 0) throw galatTenggat(cakupan, sisa);
  const sesiKirim = penyimpanKunciHasilTidakPasti.sesi();
  try {
    return await jalankan();
  } catch (galat) {
    if (galat?.status === 429) {
      const detik = Math.max(1, Math.ceil((Number(galat.jedaMs) || 0) / 1000));
      penyimpan.catat(cakupan, detik, sesiKirim);
      if (typeof galat === 'object') galat.cakupanTenggat = cakupan;
    }
    throw galat;
  }
}
