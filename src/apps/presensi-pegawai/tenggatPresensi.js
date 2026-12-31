// Tenggat `Retry-After` untuk BACAAN presensi (429 BATAS_LAJU_PRESENSI). Hanya di memori modul, terikat nomor sesi masuk
// (keluar atau ganti akun mengosongkannya, tanpa menyentuh penjaga sesi).
//
// Cakupan mengikuti pembatas backend (operasional.MD 38.1; `batasiLajuPegawai`): kunci `presensi:laju:<sekolah>:<pegawai>:baca`
// dipakai BERSAMA oleh portal presensi (hari ini, riwayat) dan rekap kepala sekolah (rekap, riwayat pegawai), karena
// pegawai yang sama dan jalur GET semuanya. Maka satu cakupan baca per akun melintasi halaman-halaman itu: 429 di Hari Ini
// menahan Riwayat, dan sebaliknya. GET konteks presensi sesi terbatas (`/api/v1/presensi-pegawai/konteks`, sesudah pembatas
// yang sama) ikut cakupan ini, dua arah. Konteks umum (`/api/v1/konteks`) tidak melewati pembatas itu dan tetap terpisah.
// Pengaturan dan jam kerja admin berada di router lain tanpa pembatas itu; operasional.MD 38.1 tidak menetapkan kuota bersama
// untuk keduanya, jadi cakupannya terpisah per endpoint.
// Penulisan (masuk, pulang, koreksi) punya jatah tulis terpisah dan ditangani layar masing-masing.
import { buatPenyimpanTenggat } from '../kepala-sekolah/tenggat.js';
import { penyimpanKunciHasilTidakPasti } from '../../utils/hasilTidakPasti.js';
import { bacaGalat } from './apiPresensiPegawai.js';

export const penyimpanTenggatPresensi = buatPenyimpanTenggat();

export const cakupanBacaPresensi = (userId) => `presensi-baca:${userId ?? 'x'}`;
export const cakupanBacaAdminPengaturan = (userId) => `presensi-admin-pengaturan:${userId ?? 'x'}`;
export const cakupanBacaAdminJamKerja = (userId) => `presensi-admin-jam-kerja:${userId ?? 'x'}`;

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
    // Dua bentuk galat: (1) sudah dinormalisasi `galatKueri`/`bacaGalat` (membawa `jedaMs`, tanpa `response`), dipakai apa
    // adanya; (2) galat mentah, mis. AxiosError dari GET konteks. Axios 1.x mengisi `status` DAN `response.status` pada galat
    // mentah, jadi `status` numerik BUKAN tanda sudah diparse: yang menentukan adalah ada tidaknya `jedaMs`. Galat mentah dibaca
    // `bacaGalat`, parser Retry-After yang sama (detik, tanggal HTTP, bawaan 10 detik, batas 300 detik).
    const info = galat !== null && typeof galat === 'object' && Object.hasOwn(galat, 'jedaMs') ? galat : bacaGalat(galat);
    // 429 selalu; 503 hanya bila server memberi Retry-After (jedaMs terisi), jadi rute lain tanpa header tidak berubah.
    if (info.status === 429 || (info.status === 503 && Number(info.jedaMs) > 0)) {
      const detik = Math.max(1, Math.ceil((Number(info.jedaMs) || 0) / 1000));
      penyimpan.catat(cakupan, detik, sesiKirim);
      if (galat !== null && typeof galat === 'object') galat.cakupanTenggat = cakupan;
    }
    throw galat;
  }
}
