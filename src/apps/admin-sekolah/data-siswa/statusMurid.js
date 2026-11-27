/**
 * Logika murni untuk tindakan status murid ("Nonaktifkan sementara" dan "Keluarkan dari sekolah")
 * serta pembantu pembungkus permintaan/respons/galat.
 * Cermin dari `abseninaja_backend/src/utils/murid-konstanta.js` dan
 * `abseninaja_backend/src/controller/admin-sekolah/siswa/status-siswa-controller.js` (komit d756b29).
 * Tanpa impor React/MUI/axios agar dapat diuji langsung dengan `node --test`.
 *
 * Catatan keamanan: kode alasan dan catatan dapat memuat data kesehatan terbatas.
 * Jangan pernah ditulis ke log, konsol, URL, atau penyimpanan peramban.
 */

import { SARAN_HAPUS } from '../../../utils/penolakanHapus.js';

export const STATUS_MURID = Object.freeze({
  AKTIF: 'aktif',
  NONAKTIF: 'nonaktif',
  MUTASI_KELUAR: 'mutasi_keluar',
  ALUMNI: 'alumni',
});

export const TINDAKAN_STATUS_MURID = Object.freeze({
  NONAKTIFKAN: 'nonaktifkan',
  KELUARKAN: 'keluarkan',
});

export const BATAS_CATATAN_MURID = 500;

export const ALASAN_NONAKTIF_MURID = Object.freeze([
  Object.freeze({ kode: 'CUTI', label: 'Cuti' }),
  Object.freeze({ kode: 'SAKIT_PANJANG', label: 'Sakit berkepanjangan' }),
  Object.freeze({ kode: 'LAINNYA', label: 'Lainnya' }),
]);

export const ALASAN_KELUAR_MURID = Object.freeze([
  Object.freeze({ kode: 'PINDAH_SEKOLAH', label: 'Pindah sekolah' }),
  Object.freeze({ kode: 'MENGUNDURKAN_DIRI', label: 'Mengundurkan diri' }),
  Object.freeze({ kode: 'DIKELUARKAN', label: 'Dikeluarkan' }),
  Object.freeze({ kode: 'MENINGGAL', label: 'Meninggal dunia' }),
  Object.freeze({ kode: 'LAINNYA', label: 'Lainnya' }),
]);

const PETA_ALASAN_NONAKTIF = Object.freeze(
  Object.fromEntries(ALASAN_NONAKTIF_MURID.map((item) => [item.kode, item.label])),
);
const PETA_ALASAN_KELUAR = Object.freeze(
  Object.fromEntries(ALASAN_KELUAR_MURID.map((item) => [item.kode, item.label])),
);

export const KODE_GALAT_STATUS_MURID = Object.freeze({
  SISWA_TIDAK_ADA: 'SISWA_TIDAK_ADA',
  SISWA_SUDAH_LULUS: 'SISWA_SUDAH_LULUS',
  SISWA_SUDAH_KELUAR: 'SISWA_SUDAH_KELUAR',
  KONFIRMASI_DIPERLUKAN: 'KONFIRMASI_DIPERLUKAN',
  ALASAN_TIDAK_VALID: 'ALASAN_TIDAK_VALID',
  CATATAN_TERLALU_PANJANG: 'CATATAN_TERLALU_PANJANG',
  CATATAN_WAJIB: 'CATATAN_WAJIB',
  CATATAN_TIDAK_VALID: 'CATATAN_TIDAK_VALID',
  KELAS_WAJIB: 'KELAS_WAJIB',
  KELAS_TIDAK_ADA: 'KELAS_TIDAK_ADA',
  TAHUN_AJARAN_TIDAK_AKTIF: 'TAHUN_AJARAN_TIDAK_AKTIF',
  DATA_MURID_TIDAK_VALID: 'DATA_MURID_TIDAK_VALID',
  RIWAYAT_KELAS_BENTROK: 'RIWAYAT_KELAS_BENTROK',
  SEKOLAH_WAJIB: 'SEKOLAH_WAJIB',
});

export const PESAN_HASIL_STATUS_TIDAK_PASTI = (
  'Hasil perubahan status murid belum dapat dipastikan karena koneksi terputus atau server tidak menjawab. '
  + 'Muat ulang daftar murid sebelum mencoba lagi.'
);

export const PESAN_PKL_GAGAL_BAWAAN = (
  'Rasio kapasitas mitra PKL belum berhasil diperbarui. Ulangi tindakan yang sama agar dipulihkan.'
);

/**
 * Opsi mutasi status murid: langsung dicoba walau luring agar tidak tertahan diam-diam
 * lalu terkirim ulang otomatis saat daring kembali.
 */
export const OPSI_MUTASI_STATUS_MURID = Object.freeze({
  networkMode: 'always',
});

/**
 * Deskripsi dan akibat nyata berdasarkan kode backend (`layanan-status-murid.js` d756b29).
 * Tanpa kata ganti orang kedua ("Anda") dan tanpa mengarang dampak yang tidak dilakukan server.
 */
export const INFO_TINDAKAN_MURID = Object.freeze({
  [TINDAKAN_STATUS_MURID.NONAKTIFKAN]: Object.freeze({
    tindakan: TINDAKAN_STATUS_MURID.NONAKTIFKAN,
    judulAksi: 'Nonaktifkan Sementara',
    labelTombol: 'Nonaktifkan',
    labelProses: 'Menonaktifkan...',
    warnaTombol: 'warning',
    ringkasan: 'Murid akan dipindahkan ke daftar "Murid Tidak di Sekolah" dengan status nonaktif sementara.',
    akibat: Object.freeze([
      'Murid dilepas dari kelas aktif dan riwayat kelas aktif ditutup; kelas terakhir tetap dicatat.',
      'Akun murid tidak dapat masuk; sesi login aktif dicabut dan token notifikasi perangkat dihapus.',
      'Akun wali tertaut tidak dapat masuk bila tidak memiliki murid aktif lain di sekolah; jika masih ada murid aktif lain, akses wali tetap berjalan untuk murid yang aktif.',
      'Penempatan PKL tidak dibatalkan otomatis, tetapi tidak lagi menempati slot kapasitas mitra.',
      'Riwayat murid tetap tersimpan dan murid dapat diaktifkan kembali kapan saja.',
    ]),
  }),
  [TINDAKAN_STATUS_MURID.KELUARKAN]: Object.freeze({
    tindakan: TINDAKAN_STATUS_MURID.KELUARKAN,
    judulAksi: 'Keluarkan dari Sekolah',
    labelTombol: 'Keluarkan',
    labelProses: 'Memproses...',
    warnaTombol: 'error',
    ringkasan: 'Murid akan dipindahkan ke daftar "Murid Tidak di Sekolah" dengan status keluar dari sekolah.',
    akibat: Object.freeze([
      'Murid dilepas dari kelas aktif dan riwayat kelas aktif ditutup; kelas terakhir tetap dicatat.',
      'Akun murid tidak dapat masuk; sesi login aktif dicabut dan token notifikasi perangkat dihapus.',
      'Akun wali tertaut tidak dapat masuk bila tidak memiliki murid aktif lain di sekolah; jika masih ada murid aktif lain, akses wali tetap berjalan untuk murid yang aktif.',
      'Penempatan PKL tidak dibatalkan otomatis, tetapi tidak lagi menempati slot kapasitas mitra.',
      'Riwayat murid tetap tersimpan. Murid yang sudah keluar tidak dapat dinonaktifkan sementara dan penerimaan kembali memerlukan konfirmasi khusus.',
    ]),
  }),
});

const PESAN_BAWAAN_KODE = Object.freeze({
  [KODE_GALAT_STATUS_MURID.SISWA_TIDAK_ADA]: 'Murid tidak ditemukan.',
  [KODE_GALAT_STATUS_MURID.SISWA_SUDAH_LULUS]: 'Murid sudah lulus dan tidak dapat diubah statusnya dari sini.',
  [KODE_GALAT_STATUS_MURID.SISWA_SUDAH_KELUAR]: 'Murid sudah keluar dari sekolah.',
  [KODE_GALAT_STATUS_MURID.ALASAN_TIDAK_VALID]: 'Alasan tidak valid untuk tindakan ini.',
  [KODE_GALAT_STATUS_MURID.CATATAN_WAJIB]: 'Catatan wajib diisi bila memilih alasan Lainnya.',
  [KODE_GALAT_STATUS_MURID.CATATAN_TERLALU_PANJANG]: `Catatan maksimal ${BATAS_CATATAN_MURID} karakter.`,
  [KODE_GALAT_STATUS_MURID.CATATAN_TIDAK_VALID]: 'Catatan memuat karakter yang tidak diizinkan.',
  [KODE_GALAT_STATUS_MURID.DATA_MURID_TIDAK_VALID]: 'Data status murid tidak memenuhi aturan. Periksa alasan dan catatan.',
  [KODE_GALAT_STATUS_MURID.SEKOLAH_WAJIB]: 'Tindakan ini hanya dapat dilakukan oleh admin sekolah.',
});

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const teksTerisi = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);

const adalahObjekBiasa = (nilai) => (
  nilai !== null
  && typeof nilai === 'object'
  && !Array.isArray(nilai)
  && !(nilai instanceof Error)
);

const rangkumErrors = (errors) => {
  if (!Array.isArray(errors) || errors.length === 0) return null;
  const bagian = errors
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (adalahObjekBiasa(item)) return teksTerisi(item.msg) ?? teksTerisi(item.message) ?? '';
      return '';
    })
    .filter(Boolean);
  return bagian.length > 0 ? bagian.join(', ') : null;
};

/** Pilihan alasan yang sah untuk tindakan tertentu. */
export function daftarAlasanMurid(tindakan) {
  if (tindakan === TINDAKAN_STATUS_MURID.NONAKTIFKAN) return ALASAN_NONAKTIF_MURID;
  if (tindakan === TINDAKAN_STATUS_MURID.KELUARKAN) return ALASAN_KELUAR_MURID;
  return [];
}

/** Label ramah untuk kode alasan murid menurut status atau tindakan. */
export function labelAlasanMurid(statusAtauTindakan, alasanKode) {
  if (typeof alasanKode !== 'string' || alasanKode.trim() === '') return '-';
  const kode = alasanKode.trim();
  if (statusAtauTindakan === STATUS_MURID.NONAKTIF || statusAtauTindakan === TINDAKAN_STATUS_MURID.NONAKTIFKAN) {
    return Object.hasOwn(PETA_ALASAN_NONAKTIF, kode) ? PETA_ALASAN_NONAKTIF[kode] : '-';
  }
  if (statusAtauTindakan === STATUS_MURID.MUTASI_KELUAR || statusAtauTindakan === TINDAKAN_STATUS_MURID.KELUARKAN) {
    return Object.hasOwn(PETA_ALASAN_KELUAR, kode) ? PETA_ALASAN_KELUAR[kode] : '-';
  }
  return PETA_ALASAN_NONAKTIF[kode] ?? PETA_ALASAN_KELUAR[kode] ?? '-';
}

/** Memetakan saran penolakan hapus (`NONAKTIFKAN` / `KELUARKAN_DARI_SEKOLAH`) ke tindakan dialog status murid. */
export function tindakanDariSaranHapus(kodeSaran) {
  if (kodeSaran === SARAN_HAPUS.NONAKTIFKAN) return TINDAKAN_STATUS_MURID.NONAKTIFKAN;
  if (kodeSaran === SARAN_HAPUS.KELUARKAN_DARI_SEKOLAH) return TINDAKAN_STATUS_MURID.KELUARKAN;
  return null;
}

/** Memvalidasi masukan dialog nonaktifkan/keluarkan sebelum dikirim. Mengembalikan pesan galat atau `''`. */
export function validasiUbahStatusMurid({ tindakan, alasanKode, catatan = '' } = {}) {
  const pilihan = daftarAlasanMurid(tindakan);
  if (pilihan.length === 0) return 'Tindakan status murid tidak dikenal.';
  if (typeof alasanKode !== 'string' || alasanKode.trim() === '') return 'Alasan wajib dipilih.';
  const kode = alasanKode.trim();
  if (!pilihan.some((item) => item.kode === kode)) return 'Alasan tidak valid untuk tindakan ini.';

  if (catatan !== undefined && catatan !== null && typeof catatan !== 'string') {
    return 'Catatan harus berupa teks.';
  }
  const mentah = typeof catatan === 'string' ? catatan : '';
  if (mentah.includes('\u0000')) {
    return 'Catatan memuat karakter yang tidak diizinkan.';
  }
  const bersih = mentah.trim();
  if (bersih.length > BATAS_CATATAN_MURID) {
    return `Catatan maksimal ${BATAS_CATATAN_MURID} karakter.`;
  }
  if (kode === 'LAINNYA' && bersih === '') {
    return 'Catatan wajib diisi bila memilih alasan Lainnya.';
  }
  return '';
}

/**
 * Menyusun badan JSON untuk `POST /nonaktifkan` atau `POST /keluarkan`.
 * Hanya menyertakan `alasan_kode` dan `catatan` (bila terisi) agar tidak ditolak `.unknown(false)` di backend.
 */
export function bangunPayloadStatusMurid({ alasanKode, catatan = '' } = {}) {
  const kode = typeof alasanKode === 'string' ? alasanKode.trim() : '';
  const bersih = typeof catatan === 'string' ? catatan.trim() : '';
  if (bersih !== '') {
    return { alasan_kode: kode, catatan: bersih };
  }
  return { alasan_kode: kode };
}

/**
 * Menyusun permintaan POST untuk menonaktifkan atau mengeluarkan murid.
 * Mengembalikan `null` bila id bukan UUID atau tindakan tidak valid.
 */
export function buatPermintaanStatusMurid({ id, tindakan, alasanKode, catatan = '' } = {}) {
  if (typeof id !== 'string' || !POLA_UUID.test(id.trim())) return null;
  if (tindakan !== TINDAKAN_STATUS_MURID.NONAKTIFKAN && tindakan !== TINDAKAN_STATUS_MURID.KELUARKAN) {
    return null;
  }
  const galat = validasiUbahStatusMurid({ tindakan, alasanKode, catatan });
  if (galat) return null;
  return {
    url: `/api/v1/admin-sekolah/siswa/${id.trim()}/${tindakan}`,
    data: bangunPayloadStatusMurid({ alasanKode, catatan }),
  };
}

/**
 * Membaca respons sukses dari `POST /siswa/:id/nonaktifkan` atau `/keluarkan`.
 * Menjaga peringatan efek samping (`peringatan`, `data.pkl_gagal`) agar ditampilkan menetap.
 */
export function bacaHasilStatusMurid(respons, tindakan) {
  const body = adalahObjekBiasa(respons) ? respons : {};
  const pesanBawaan = tindakan === TINDAKAN_STATUS_MURID.KELUARKAN
    ? 'Murid berhasil dikeluarkan dari sekolah.'
    : 'Murid berhasil dinonaktifkan sementara.';
  const pesan = teksTerisi(body.msg) ?? teksTerisi(body.message) ?? pesanBawaan;
  const pklGagal = Boolean(body.data?.pkl_gagal);
  const peringatanServer = teksTerisi(body.peringatan);
  const peringatan = peringatanServer ?? (pklGagal ? PESAN_PKL_GAGAL_BAWAAN : null);

  return {
    pesan,
    peringatan,
    pklGagal,
    berubah: body.data?.berubah !== false,
    status: teksTerisi(body.data?.status),
  };
}

/**
 * Membaca galat dari mutasi nonaktifkan/keluarkan murid (axios error atau badan respons).
 * Urutan pesan: `msg` -> `message` -> `errors[]` -> bawaan kode -> `pesanBawaan`.
 * Galat tanpa respons (putus jaringan/luring) atau 5xx tanpa JSON ditandai `hasilTidakPasti: true`.
 */
export function bacaGalatStatusMurid(galat, { pesanBawaan = 'Terjadi kesalahan saat mengubah status murid.' } = {}) {
  const respons = galat?.response;
  const status = typeof respons?.status === 'number' ? respons.status : null;
  const data = adalahObjekBiasa(respons?.data) ? respons.data : null;

  const tanpaRespons = galat !== null && typeof galat === 'object' && !respons;
  if (tanpaRespons || (status !== null && status >= 500 && !data)) {
    return {
      status,
      kode: null,
      pesan: PESAN_HASIL_STATUS_TIDAK_PASTI,
      hasilTidakPasti: true,
    };
  }

  const kode = teksTerisi(data?.kode);
  const pesanServer = teksTerisi(data?.msg) ?? teksTerisi(data?.message) ?? rangkumErrors(data?.errors);
  const pesanDariKode = (kode && Object.hasOwn(PESAN_BAWAAN_KODE, kode)) ? PESAN_BAWAAN_KODE[kode] : null;
  const pesanEndpointLama = (status === 404 && !kode && !pesanServer)
    ? 'Layanan ubah status murid belum tersedia di server ini atau data murid tidak ditemukan.'
    : null;

  return {
    status,
    kode,
    pesan: pesanServer ?? pesanDariKode ?? pesanEndpointLama ?? pesanBawaan,
    hasilTidakPasti: false,
  };
}

/** Daftar murid perlu dimuat ulang bila hasil tidak pasti atau kondisi murid di server sudah berubah. */
export function perluMuatUlangSetelahGalatStatus(infoGalat) {
  if (!infoGalat) return false;
  return Boolean(
    infoGalat.hasilTidakPasti
    || infoGalat.status === 404
    || infoGalat.kode === KODE_GALAT_STATUS_MURID.SISWA_TIDAK_ADA
    || infoGalat.kode === KODE_GALAT_STATUS_MURID.SISWA_SUDAH_KELUAR
    || infoGalat.kode === KODE_GALAT_STATUS_MURID.SISWA_SUDAH_LULUS,
  );
}

/** Mengekstrak sasaran `{ id, nama }` dari baris tabel daftar murid. */
export function sasaranStatusMurid(baris) {
  if (!baris || typeof baris !== 'object') return null;
  const id = teksTerisi(baris.id);
  if (!id || !POLA_UUID.test(id)) return null;
  const namaMentah = teksTerisi(baris.User?.name) ?? teksTerisi(baris.nama) ?? '';
  return {
    id,
    nama: namaMentah === '-' ? '' : namaMentah,
  };
}
