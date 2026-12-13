// Cara memuat dan membaca galat yang sama untuk semua sumber dasbor. Tanpa React.
import { adalahTanpaSemesterAktif } from '../../../../utils/semesterKosong.js';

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
