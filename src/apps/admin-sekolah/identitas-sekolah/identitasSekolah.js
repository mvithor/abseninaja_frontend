/**
 * Aturan murni isian identitas sekolah (tanpa React, MUI, atau axios) agar teruji di `node:test`.
 *
 * Normalisasi dan pesan penolakan menyalin backend komit 00a2eb2 (`src/identitas/aturan.js`):
 * karakter kontrol diperiksa sebelum dipangkas, panjang dihitung per karakter, dan isian kosong menjadi
 * `null` (di server `null` menghapus nilai). Nama sekolah dan NPSN hanya dibaca: skema server menolaknya.
 *
 * Penyimpanan hanya mengirim bidang yang berubah dibanding data server yang dipakai mengisi formulir,
 * sehingga nilai warisan yang tidak sah tidak menghalangi simpanan lain dan perubahan admin lain pada bidang
 * yang tidak disentuh tidak tertimpa. Empat kode wilayah selalu dikirim bersama (aturan server).
 */

import {
  PESAN_LAYANAN_BELUM_TERSEDIA,
  adalahEndpointBelumAda,
  klasifikasiHasilTidakPasti,
  teksServerAman,
} from '../../../utils/hasilTidakPasti.js';
import { badanWilayah, wilayahDariIdentitas, wilayahSama } from './wilayahSekolah.js';

export const JALUR_IDENTITAS = '/api/v1/admin-sekolah/identitas-sekolah';

/** Kunci kueri memuat id akun agar data satu sekolah tidak pernah dibaca akun lain. */
export const kunciKueriIdentitas = (userId) => ['identitas-sekolah', userId];

export const BATAS_KOP_BARIS = 4;
export const BATAS_KOP_PANJANG = 120;
export const BATAS_PANJANG = Object.freeze({ alamat: 500, instansi_induk: 100, kepala_sekolah: 255 });

export const BIDANG_TEKS = Object.freeze([
  'alamat', 'kode_pos', 'telepon', 'email_sekolah', 'situs_web', 'instansi_induk',
  'kepala_sekolah', 'nip_kepala_sekolah',
]);

export const LABEL_BIDANG = Object.freeze({
  alamat: 'Alamat',
  kode_pos: 'Kode Pos',
  telepon: 'Telepon',
  email_sekolah: 'Surel Sekolah',
  situs_web: 'Situs Web',
  instansi_induk: 'Instansi Induk',
  kepala_sekolah: 'Nama Kepala Sekolah',
  nip_kepala_sekolah: 'NIP Kepala Sekolah',
  kop_baris: 'Baris Kop Surat',
  wilayah: 'Wilayah',
});

export const PESAN_KOP_JUMLAH = 'Kop surat memuat paling banyak 4 baris.';
export const PESAN_KOP_BARIS = 'Setiap baris kop surat harus berupa teks biasa sepanjang 1 sampai 120 karakter.';

export const PESAN_HASIL_TIDAK_PASTI_SIMPAN = (
  'Koneksi terputus atau server tidak menjawab dengan pasti. '
  + 'Hasil penyimpanan identitas belum dapat dipastikan; muat ulang data terlebih dahulu.'
);

const PESAN_SIMPAN_BAWAAN = 'Identitas sekolah tidak dapat disimpan. Periksa isian lalu coba lagi.';
const PESAN_MUAT_BAWAAN = 'Data identitas sekolah belum dapat dimuat. Periksa koneksi lalu coba lagi.';
const PESAN_BENTUK_ASING = 'Jawaban server tidak dikenali sehingga data identitas sekolah tidak dapat ditampilkan.';

const KONTROL = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;

export const panjangKarakter = (teks) => Array.from(teks ?? '').length;

/** Teks dipangkas atau `null`; melempar `RangeError(pesan)` untuk karakter kontrol atau bukan teks. */
function teksOpsional(nilai, pesan) {
  if (nilai === null || nilai === undefined) return null;
  if (typeof nilai !== 'string' || KONTROL.test(nilai)) throw new RangeError(pesan);
  return nilai.trim() || null;
}

const teksPendek = (nama, maks) => (nilai) => {
  const pesan = `${nama} harus berupa teks tanpa karakter kontrol dan maksimal ${maks} karakter.`;
  const teks = teksOpsional(nilai, pesan);
  if (teks !== null && panjangKarakter(teks) > maks) throw new RangeError(pesan);
  return teks;
};

const denganPola = (pesan, sah) => (nilai) => {
  const teks = teksOpsional(nilai, pesan);
  if (teks !== null && !sah(teks)) throw new RangeError(pesan);
  return teks;
};

const BAGIAN_LOKAL = /^[A-Za-z0-9!#$%&'*+\-/=?^_`{|}~\u{80}-\u{10FFFF}]+$/u;
const LABEL_DOMAIN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;
const LABEL_TLD = /^[a-z](?:[a-z0-9-]*[a-z0-9])?$/i;
// Spasi dan pemisah yang ditolak server SEBELUM domain diubah ke punycode; `new URL` akan membuangnya.
const PEMISAH_DOMAIN = /[ @:/\\#!$&'()*+,;=?]/;

/** Padanan ringkas `Joi.string().email({ tlds: { allow: false } })`; server tetap pemutus akhir. */
function surelSah(surel) {
  if (surel.length > 254) return false;
  const bagian = surel.split('@');
  if (bagian.length !== 2) return false;
  const [lokal, domain] = bagian;
  if (new TextEncoder().encode(lokal).length > 64) return false;
  if (!lokal.split('.').every((potong) => BAGIAN_LOKAL.test(potong))) return false;
  let ascii = domain;
  if (PEMISAH_DOMAIN.test(domain)) return false;
  if (/[^\x20-\x7e]/.test(domain)) {
    try {
      ascii = new URL(`http://${domain}`).hostname;
    } catch {
      return false;
    }
  }
  const label = ascii.split('.');
  return ascii.length <= 253
    && label.length >= 2
    && label.every((potong) => potong.length <= 63 && LABEL_DOMAIN.test(potong))
    && LABEL_TLD.test(label.at(-1));
}

function normalisasiSurel(nilai) {
  const pesan = 'Surel sekolah harus berformat sah dan paling panjang 255 karakter.';
  const surel = teksOpsional(nilai, pesan);
  if (surel === null) return null;
  const hurufKecil = surel.toLowerCase();
  if (!surelSah(hurufKecil)) throw new RangeError(pesan);
  return hurufKecil;
}

function normalisasiSitus(nilai) {
  const pesan = 'Situs sekolah harus berupa URL HTTP atau HTTPS tanpa kredensial atau spasi, maksimal 255 karakter.';
  const situs = teksOpsional(nilai, pesan);
  if (situs === null) return null;
  if (/\s/u.test(situs) || situs.length > 255) throw new RangeError(pesan);
  let url;
  try {
    url = new URL(situs);
  } catch {
    throw new RangeError(pesan);
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.href.length > 255) {
    throw new RangeError(pesan);
  }
  return url.href;
}

function normalisasiNip(nilai, { tahunKini = new Date().getFullYear() } = {}) {
  const pesan = 'NIP kepala sekolah harus terdiri dari 18 digit dengan tanggal lahir, TMT, dan jenis kelamin yang sah.';
  const nip = teksOpsional(nilai, pesan);
  if (nip === null) return null;
  if (!/^[0-9]{14}[12][0-9]{3}$/.test(nip)) throw new RangeError(pesan);
  const tahunLahir = Number(nip.slice(0, 4));
  const bulanLahir = Number(nip.slice(4, 6));
  const hariLahir = Number(nip.slice(6, 8));
  const lahir = new Date(Date.UTC(tahunLahir, bulanLahir - 1, hariLahir));
  const tahunTmt = Number(nip.slice(8, 12));
  const bulanTmt = Number(nip.slice(12, 14));
  if (tahunLahir < 1940 || tahunLahir > tahunKini || lahir.getUTCFullYear() !== tahunLahir
      || lahir.getUTCMonth() + 1 !== bulanLahir || lahir.getUTCDate() !== hariLahir
      || tahunTmt < 1970 || tahunTmt > tahunKini + 1 || bulanTmt < 1 || bulanTmt > 12) {
    throw new RangeError(pesan);
  }
  return nip;
}

const NORMALISASI = Object.freeze({
  alamat: teksPendek('Alamat', BATAS_PANJANG.alamat),
  kode_pos: denganPola('Kode pos harus terdiri dari 5 digit.', (kode) => /^[0-9]{5}$/.test(kode)),
  telepon: denganPola(
    'Telepon harus terdiri dari 6 sampai 30 karakter dan memuat minimal 6 digit.',
    (nomor) => /^[0-9 +()-]{6,30}$/.test(nomor) && nomor.replace(/[^0-9]/g, '').length >= 6,
  ),
  email_sekolah: normalisasiSurel,
  situs_web: normalisasiSitus,
  instansi_induk: teksPendek('Instansi induk', BATAS_PANJANG.instansi_induk),
  kepala_sekolah: teksPendek('Nama kepala sekolah', BATAS_PANJANG.kepala_sekolah),
  nip_kepala_sekolah: normalisasiNip,
});

/** @returns {{ nilai: string|null, pesan: string }} `pesan` kosong berarti sah. */
export function periksaBidang(bidang, mentah, opsi) {
  try {
    return { nilai: NORMALISASI[bidang](mentah, opsi), pesan: '' };
  } catch (err) {
    if (!(err instanceof RangeError)) throw err;
    return { nilai: mentah, pesan: err.message };
  }
}

export function periksaBarisKop(mentah) {
  try {
    const teks = teksOpsional(mentah, PESAN_KOP_BARIS);
    if (!teks || panjangKarakter(teks) > BATAS_KOP_PANJANG || /[<>]/.test(teks)) {
      return { nilai: mentah, pesan: PESAN_KOP_BARIS };
    }
    return { nilai: teks, pesan: '' };
  } catch (err) {
    if (!(err instanceof RangeError)) throw err;
    return { nilai: mentah, pesan: err.message };
  }
}

const teksAtauKosong = (nilai) => (typeof nilai === 'string' ? nilai : '');

/** Bentuk isian formulir dari data `GET /identitas-sekolah`. */
export function isianDariIdentitas(identitas) {
  const mentah = {
    ...identitas,
    kepala_sekolah: identitas?.kepala_sekolah?.nama,
    nip_kepala_sekolah: identitas?.kepala_sekolah?.nip,
  };
  const baris = identitas?.kop?.baris;
  return {
    ...Object.fromEntries(BIDANG_TEKS.map((bidang) => [bidang, teksAtauKosong(mentah[bidang])])),
    kop_baris: Array.isArray(baris) ? baris.map(teksAtauKosong) : [],
    wilayah: wilayahDariIdentitas(identitas?.wilayah),
  };
}

const kopBaku = (baris) => JSON.stringify(baris.map((satu) => periksaBarisKop(satu).nilai));

function bidangSama(bidang, a, b) {
  if (bidang === 'wilayah') return wilayahSama(a, b);
  if (bidang === 'kop_baris') return kopBaku(a) === kopBaku(b);
  return a === b || periksaBidang(bidang, a).nilai === periksaBidang(bidang, b).nilai;
}

const SEMUA_BIDANG = Object.freeze([...BIDANG_TEKS, 'kop_baris', 'wilayah']);

export function bidangBerubah(dasar, isian) {
  return SEMUA_BIDANG.filter((bidang) => !bidangSama(bidang, dasar[bidang], isian[bidang]));
}

/** Memeriksa hanya bidang yang akan dikirim. */
export function validasiIsian(dasar, isian, opsi) {
  const galat = {};
  let galatBarisKop = [];
  for (const bidang of bidangBerubah(dasar, isian)) {
    if (bidang === 'wilayah') continue;
    if (bidang === 'kop_baris') {
      galatBarisKop = isian.kop_baris.map((satu) => periksaBarisKop(satu).pesan);
      if (isian.kop_baris.length > BATAS_KOP_BARIS) galat.kop_baris = PESAN_KOP_JUMLAH;
      else if (galatBarisKop.some(Boolean)) galat.kop_baris = PESAN_KOP_BARIS;
      continue;
    }
    const { pesan } = periksaBidang(bidang, isian[bidang], opsi);
    if (pesan) galat[bidang] = pesan;
  }
  return { galat, galatBarisKop, sah: Object.keys(galat).length === 0 };
}

/** Badan `PUT /identitas-sekolah`: hanya yang berubah; `null` menghapus nilai di server. */
export function susunBadanSimpan(dasar, isian) {
  const badan = {};
  for (const bidang of bidangBerubah(dasar, isian)) {
    if (bidang === 'wilayah') Object.assign(badan, badanWilayah(isian.wilayah));
    else if (bidang === 'kop_baris') {
      badan.kop_baris = isian.kop_baris.length === 0
        ? null
        : isian.kop_baris.map((satu) => periksaBarisKop(satu).nilai);
    } else badan[bidang] = periksaBidang(bidang, isian[bidang]).nilai;
  }
  return badan;
}

/**
 * Sesudah data server dimuat ulang: bidang yang diubah pengguna dan belum sama dengan server dipertahankan,
 * bidang lain mengikuti server.
 */
export function gabungSesudahMuatUlang(dasarLama, isian, dasarBaru) {
  const hasil = { ...dasarBaru };
  for (const bidang of bidangBerubah(dasarLama, isian)) {
    if (!bidangSama(bidang, dasarBaru[bidang], isian[bidang])) hasil[bidang] = isian[bidang];
  }
  return hasil;
}

const BIDANG_DARI_PESAN = Object.freeze([
  [/^Alamat /, 'alamat'],
  [/^Kode pos /, 'kode_pos'],
  [/^Telepon /, 'telepon'],
  [/^Surel sekolah /, 'email_sekolah'],
  [/^Situs sekolah /, 'situs_web'],
  [/^Instansi induk /, 'instansi_induk'],
  [/^Nama kepala sekolah /, 'kepala_sekolah'],
  [/^NIP kepala sekolah /, 'nip_kepala_sekolah'],
  [/^(Kop surat|Setiap baris kop surat) /, 'kop_baris'],
  [/wilayah|kode (provinsi|kabupaten\/kota|kecamatan|desa\/kelurahan)/i, 'wilayah'],
]);

const KODE_WILAYAH = new Set(['WILAYAH_TIDAK_BERINDUK', 'WILAYAH_TIDAK_DITEMUKAN']);

export const pesanServer = (data) => teksServerAman(data?.msg) ?? teksServerAman(data?.message);

/** Server tidak menyebut nama bidang, sehingga bidang dikenali dari `kode` dan awalan pesan. */
export function bacaGalatSimpan(galat) {
  const { hasilTidakPasti, status, data, kode } = klasifikasiHasilTidakPasti(galat);
  if (hasilTidakPasti) {
    return { hasilTidakPasti, kode, pesan: PESAN_HASIL_TIDAK_PASTI_SIMPAN, bidang: {} };
  }
  if (adalahEndpointBelumAda(galat)) {
    return { hasilTidakPasti, kode, pesan: PESAN_LAYANAN_BELUM_TERSEDIA, bidang: {} };
  }
  const dariServer = pesanServer(data);
  let bidang = null;
  if (status === 422 && dariServer) {
    bidang = KODE_WILAYAH.has(kode)
      ? 'wilayah'
      : BIDANG_DARI_PESAN.find(([pola]) => pola.test(dariServer))?.[1] ?? null;
  }
  return {
    hasilTidakPasti,
    kode,
    pesan: dariServer ?? PESAN_SIMPAN_BAWAAN,
    bidang: bidang ? { [bidang]: dariServer } : {},
  };
}

const adalahObjek = (nilai) => nilai !== null && typeof nilai === 'object' && !Array.isArray(nilai);

export const adalahIdentitas = (nilai) => adalahObjek(nilai)
  && typeof nilai.nama === 'string'
  && adalahObjek(nilai.wilayah)
  && adalahObjek(nilai.kop)
  && Array.isArray(nilai.kop.pratinjau);

const galatMuat = (pesan) => Object.assign(new Error(pesan), { pesanPengguna: pesan });

/**
 * Jawaban perubahan hanya sukses bila memuat identitas. 200 berbadan lain (mis. halaman portal jaringan) tidak
 * membuktikan apa pun, sehingga dilempar tanpa `response` dan diperlakukan sebagai hasil belum pasti.
 */
export function pastikanJawabanIdentitas(respons) {
  if (!adalahIdentitas(respons?.data?.data)) throw new Error('Jawaban server atas perubahan identitas tidak dikenali.');
  return respons;
}

export const simpanIdentitas = async (klien, badan) => pastikanJawabanIdentitas(await klien.put(JALUR_IDENTITAS, badan));

/**
 * Pengambil data halaman. Rute yang belum ada (server lama) menghasilkan penanda `belumTersedia` supaya
 * tidak diulang-ulang sebagai galat.
 */
export async function ambilIdentitas(klien) {
  let respons;
  try {
    respons = await klien.get(JALUR_IDENTITAS);
  } catch (err) {
    if (adalahEndpointBelumAda(err)) return { belumTersedia: true };
    throw galatMuat(pesanServer(err?.response?.data) ?? PESAN_MUAT_BAWAAN);
  }
  const data = respons?.data?.data;
  if (!adalahIdentitas(data)) throw galatMuat(PESAN_BENTUK_ASING);
  return data;
}
