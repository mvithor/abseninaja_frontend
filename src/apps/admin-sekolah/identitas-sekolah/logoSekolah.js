/**
 * Aturan dan permintaan logo sekolah (backend komit 00a2eb2: `upload-logo-sekolah.js`, `penyimpanan/aturan.js`).
 * Server memeriksa isi gambar; pemeriksaan di sini hanya menolak lebih awal yang pasti ditolak.
 */

import {
  adalahEndpointBelumAda,
  klasifikasiHasilTidakPasti,
  PESAN_LAYANAN_BELUM_TERSEDIA,
} from '../../../utils/hasilTidakPasti.js';
import { ekstrakInfoGalatUnggah, validasiSatuBerkasUnggah } from '../../../utils/galatUnggah.js';
import { kirimUnggah } from '../../../utils/unggah.js';
import { JALUR_IDENTITAS, pastikanJawabanIdentitas, pesanServer } from './identitasSekolah.js';

export const JALUR_LOGO = `${JALUR_IDENTITAS}/logo`;
export const BATAS_LOGO_BYTE = 4 * 1024 * 1024;
export const ACCEPT_LOGO = '.png,.jpg,.jpeg,.webp,.heic,.heif,image/png,image/jpeg,image/webp,image/heic,image/heif';
export const KETERANGAN_LOGO = 'JPEG, PNG, WebP, atau HEIC, paling besar 4 MiB. Satu berkas.';

export const PESAN_HASIL_TIDAK_PASTI_LOGO = (
  'Koneksi terputus atau server tidak menjawab dengan pasti. '
  + 'Hasil perubahan logo belum dapat dipastikan; muat ulang data terlebih dahulu.'
);

/** Dijawab server sebelum ada penulisan: antrean unggah dan antrean konversi gambar. */
const KODE_SIBUK_PASTI_TANPA_TULIS = new Set(['UNGGAHAN_SIBUK', 'KONVERSI_SIBUK']);

/** @returns {string} pesan penolakan, atau teks kosong bila berkas boleh dikirim. */
export function periksaBerkasLogo(berkas) {
  if (!berkas) return 'Pilih satu berkas logo.';
  if (berkas.size === 0) return 'Berkas logo kosong.';
  const hasil = validasiSatuBerkasUnggah(berkas, {
    kategoriDiizinkan: ['gambar'], batasGambarByte: BATAS_LOGO_BYTE,
  });
  return hasil.valid ? '' : hasil.pesan;
}

const bacaSukses = (respons, bawaan) => {
  const { data } = pastikanJawabanIdentitas(respons);
  return { pesan: pesanServer(data) ?? bawaan, identitas: data.data };
};

export async function unggahLogo(berkas, { kirim = kirimUnggah, onStatus } = {}) {
  const data = new FormData();
  data.append('logo', berkas);
  const respons = await kirim({ metode: 'post', url: JALUR_LOGO, data, onStatus });
  return bacaSukses(respons, 'Logo sekolah berhasil disimpan.');
}

export async function hapusLogo(klien) {
  return bacaSukses(await klien.delete(JALUR_LOGO), 'Logo sekolah berhasil dihapus.');
}

export function bacaGalatLogo(galat) {
  const { hasilTidakPasti, status, data, kode } = klasifikasiHasilTidakPasti(galat);
  const sibuk = status === 503 && KODE_SIBUK_PASTI_TANPA_TULIS.has(kode);
  if (hasilTidakPasti && !sibuk) return { hasilTidakPasti: true, kode, pesan: PESAN_HASIL_TIDAK_PASTI_LOGO };
  if (adalahEndpointBelumAda(galat)) return { hasilTidakPasti: false, kode, pesan: PESAN_LAYANAN_BELUM_TERSEDIA };
  return { hasilTidakPasti: false, kode, pesan: pesanServer(data) ?? ekstrakInfoGalatUnggah(galat).pesan };
}

/** `kop.versi` naik tepat pada setiap perubahan yang memengaruhi kop, termasuk logo. */
export function ringkasanLogoSesudahMuatUlang(konteks, identitas) {
  if (identitas?.kop?.versi === konteks?.versi) {
    return 'Server belum mencatat perubahan logo. Periksa logo yang tampil, lalu kirim lagi bila masih diperlukan.';
  }
  const keadaan = identitas?.logo?.url ? 'sekolah memiliki logo' : 'sekolah tanpa logo';
  return `Data di server sudah berubah sejak pengiriman: saat ini ${keadaan}. Periksa logo yang tampil.`;
}
