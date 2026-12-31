// Cara memuat dan membaca galat yang sama untuk semua sumber dasbor. Tanpa React.
import { adalahTanpaSemesterAktif } from '../../../../utils/semesterKosong.js';
import { bacaRetryAfterDetik } from '../../../../utils/galatUnggah.js';
import { ambilGenerasiSesi } from '../../../../utils/cacheSesi.js';

/** Penanda data untuk endpoint yang belum terpasang (404): blok menampilkan "Data belum tersedia". */
export const BELUM_TERSEDIA = Object.freeze({ belumTersedia: true });
export const PESAN_BELUM_TERSEDIA = 'Data belum tersedia';

export const adalahBelumTersedia = (data) => Boolean(data?.belumTersedia);

/** GET yang menjawab 404 bukan galat halaman. Galat lain dilempar apa adanya. */
export async function ambilAtauBelumTersedia(klien, jalur, petakan, opsi) {
  let respons;
  try {
    respons = await klien.get(jalur, opsi);
  } catch (galat) {
    if (galat?.response?.status === 404) return BELUM_TERSEDIA;
    throw galat;
  }
  return petakan(respons?.data);
}

export const galatBentuk = () => Object.assign(new Error('Jawaban server tidak dikenali.'), { bentukAsing: true });

/** Jawaban 4xx dan bentuk asing tidak berubah bila diulang. */
export function ulangiMuat(jumlahGagal, galat) {
  if (adalahTanpaSemesterAktif(galat) || galat?.bentukAsing) return false;
  const status = galat?.response?.status;
  if (status >= 400 && status < 500) return false;
  return jumlahGagal < 2;
}

/** Angka dari server; null bila kosong atau bukan angka (BUKAN 0). */
export function angkaAtauNull(nilai) {
  if (nilai === null || nilai === undefined || nilai === '') return null;
  const angka = Number(nilai);
  return Number.isFinite(angka) ? angka : null;
}

export const formatAngka = (nilai) => (nilai === null || nilai === undefined ? '-' : nilai.toLocaleString('id-ID'));

export const SELANG_SEGAR_MS = 60_000;

/**
 * Selang penyegaran berkala: berhenti untuk endpoint yang belum ada dan galat menetap (4xx), mengikuti Retry-After
 * untuk 429, dan tetap tiap menit untuk gangguan sementara.
 */
export function selangPenyegaran(data, galat) {
  if (adalahBelumTersedia(data)) return false;
  const status = galat?.response?.status;
  if (status === 429) return Math.max(SELANG_SEGAR_MS, (bacaRetryAfterDetik(galat.response.headers) ?? 0) * 1000);
  return status >= 400 && status < 500 ? false : SELANG_SEGAR_MS;
}

const tahanan = new Map();

/**
 * Membungkus permintaan `nama` supaya `Retry-After` dari 429 berlaku untuk SEMUA pemicu (penyegaran berkala, fokus,
 * sambung ulang, pemasangan, invalidasi, tombol): sebelum tenggatnya habis, galat yang sama dilempar tanpa jaringan.
 * Milik sesi masuk. Batas harian bukan jeda permintaan: isian lain tetap boleh dikirim.
 */
export function hormati429(nama, jalankan, sekarang = Date.now) {
  return async (...argumen) => {
    const kunci = `${ambilGenerasiSesi()}:${nama}`;
    const tahan = tahanan.get(kunci);
    if (tahan && sekarang() < tahan.sampai) throw tahan.galat;
    tahanan.delete(kunci);
    try {
      return await jalankan(...argumen);
    } catch (galat) {
      const respons = galat?.response;
      const detik = respons?.status === 429 && respons.data?.kode !== 'BATAS_HARIAN' ? bacaRetryAfterDetik(respons.headers) : null;
      if (detik) tahanan.set(kunci, { sampai: sekarang() + detik * 1000, galat });
      throw galat;
    }
  };
}
