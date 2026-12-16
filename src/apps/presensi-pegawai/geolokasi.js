// Pembungkus geolokasi peramban untuk presensi. Satu pembacaan saat tombol ditekan: tanpa `watchPosition`, dengan
// batas waktu pendek, dan hasilnya tidak disimpan di mana pun (state yang bertahan, penyimpanan peramban, log).
// `geo` dapat diganti objek tiruan di uji.
import { BATAS_AKURASI_BURUK_M, BATAS_WAKTU_LOKASI_MS } from './aturanPresensi.js';

export const ALASAN_LOKASI = Object.freeze({
  DITOLAK: 'DITOLAK',
  TIDAK_TERSEDIA: 'TIDAK_TERSEDIA',
  HABIS_WAKTU: 'HABIS_WAKTU',
});

const KODE_GALAT = { 1: ALASAN_LOKASI.DITOLAK, 2: ALASAN_LOKASI.TIDAK_TERSEDIA, 3: ALASAN_LOKASI.HABIS_WAKTU };

/**
 * @returns {Promise<{ ada: true, koordinat: object } | { ada: false, alasan: string }>} Tidak pernah menolak.
 */
export function bacaLokasiSekali(geo = globalThis.navigator?.geolocation, { batasMs = BATAS_WAKTU_LOKASI_MS } = {}) {
  return new Promise((selesai) => {
    if (!geo || typeof geo.getCurrentPosition !== 'function') {
      selesai({ ada: false, alasan: ALASAN_LOKASI.TIDAK_TERSEDIA });
      return;
    }
    let tuntas = false;
    const akhiri = (hasil) => {
      if (tuntas) return;
      tuntas = true;
      clearTimeout(penjaga);
      selesai(hasil);
    };
    // Pengaman tambahan: sebagian peramban tidak memanggil balik saat izin belum dijawab.
    const penjaga = setTimeout(() => akhiri({ ada: false, alasan: ALASAN_LOKASI.HABIS_WAKTU }), batasMs + 2000);
    try {
      geo.getCurrentPosition(
        (posisi) => akhiri({ ada: true, koordinat: posisi?.coords ?? null }),
        (galat) => akhiri({ ada: false, alasan: KODE_GALAT[galat?.code] ?? ALASAN_LOKASI.TIDAK_TERSEDIA }),
        { enableHighAccuracy: true, timeout: batasMs, maximumAge: 0 },
      );
    } catch {
      akhiri({ ada: false, alasan: ALASAN_LOKASI.TIDAK_TERSEDIA });
    }
  });
}

const KETERANGAN_TANPA_LOKASI = Object.freeze({
  [ALASAN_LOKASI.DITOLAK]: 'Izin lokasi ditolak, jadi lokasi tidak disertakan.',
  [ALASAN_LOKASI.TIDAK_TERSEDIA]: 'Lokasi tidak tersedia di perangkat ini, jadi lokasi tidak disertakan.',
  [ALASAN_LOKASI.HABIS_WAKTU]: 'Lokasi tidak terbaca tepat waktu, jadi lokasi tidak disertakan.',
});

/** Keterangan di layar pegawai saat presensi dikirim tanpa lokasi. */
export const keteranganTanpaLokasi = (alasan) => KETERANGAN_TANPA_LOKASI[alasan] ?? KETERANGAN_TANPA_LOKASI[ALASAN_LOKASI.TIDAK_TERSEDIA];

/** Komputer meja atau laptop menurut user agent (iPad yang mengaku Macintosh dikenali dari layar sentuhnya). */
export function komputerMeja(nav = globalThis.navigator) {
  const agen = nav?.userAgent;
  if (!agen || /Mobi|Android|iPhone|iPad|iPod/i.test(agen)) return false;
  return !(/Macintosh/.test(agen) && nav.maxTouchPoints > 1);
}

const KODE_TOLAK_LOKASI = Object.freeze(['LOKASI_WAJIB', 'LOKASI_TIDAK_AKURAT', 'DI_LUAR_AREA']);

/**
 * Arahan sesudah server menolak presensi karena lokasi, ditambahkan di belakang pesan server; null bila tidak perlu.
 * `alasan` terisi bila lokasi tidak terkirim; `akurasi` (meter) dari pembacaan yang terkirim.
 */
export function petunjukLokasi(kode, { alasan = null, akurasi = null, meja = false } = {}) {
  if (!KODE_TOLAK_LOKASI.includes(kode)) return null;
  const kalimat = [];
  if (alasan === ALASAN_LOKASI.DITOLAK) {
    kalimat.push('Izin lokasi belum diberikan. Izinkan lokasi untuk situs ini di pengaturan peramban, lalu tekan lagi.');
  } else if (alasan) {
    kalimat.push('Lokasi belum terbaca. Aktifkan lokasi perangkat dan izinkan lokasi untuk situs ini, lalu tekan lagi.');
  } else if (kode === 'LOKASI_WAJIB') {
    kalimat.push('Aktifkan lokasi perangkat dan izinkan lokasi untuk situs ini, lalu tekan lagi.');
  }
  if (meja || kode === 'LOKASI_TIDAK_AKURAT' || akurasi > BATAS_AKURASI_BURUK_M) {
    kalimat.push('Gunakan ponsel dengan GPS aktif di tempat terbuka.');
  }
  return kalimat.join(' ') || null;
}

const PESAN_ADMIN = Object.freeze({
  [ALASAN_LOKASI.DITOLAK]: 'Izin lokasi ditolak. Izinkan lokasi untuk situs ini di pengaturan peramban lalu coba lagi.',
  [ALASAN_LOKASI.TIDAK_TERSEDIA]: 'Lokasi tidak tersedia di perangkat ini. Isi lintang dan bujur secara manual.',
  [ALASAN_LOKASI.HABIS_WAKTU]: 'Lokasi tidak terbaca tepat waktu. Coba lagi di tempat terbuka.',
});
export const pesanLokasiAdmin = (alasan) => PESAN_ADMIN[alasan] ?? PESAN_ADMIN[ALASAN_LOKASI.TIDAK_TERSEDIA];
