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
import { bahasaLayar } from '../../../utils/istilahLayar.js';
import {
  OPSI_MUTASI_TANPA_JEDA,
  adalahEndpointBelumAda,
  klasifikasiHasilTidakPasti,
  teksServerAman,
} from '../../../utils/hasilTidakPasti.js';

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

/** Kalimat server (`status-siswa-controller.js` d756b29) yang menjanjikan pemulihan lewat pengulangan. */
export const PESAN_PKL_GAGAL_SERVER = (
  'Rasio kapasitas mitra PKL belum berhasil diperbarui. Ulangi tindakan yang sama agar dipulihkan.'
);

/**
 * Pengganti jujur untuk `PESAN_PKL_GAGAL_SERVER`. Di `layanan-status-murid.js` (d756b29) sinkronisasi PKL hanya
 * berjalan bila status benar-benar berubah (`berubah ? sinkronkanPklSesudahStatus(...) : ...`), jadi mengulang
 * tindakan yang sama TIDAK menghitung ulang rasio. Rasio (`rasio_kapasitas_terisi`) hanya angka tampilan;
 * pemilihan mitra memakai hitungan slot sebenarnya (`filterMitraTersedia`), dan rasio dihitung ulang saat
 * penempatan PKL di mitra itu dibuat atau dibatalkan (`pkl-placement-service.js`).
 */
export const PESAN_PKL_GAGAL_BAWAAN = (
  'Angka rasio kapasitas mitra PKL belum berhasil diperbarui. Mengulang tindakan yang sama tidak memperbaruinya, '
  + 'karena server hanya menghitung ulang saat status murid benar-benar berubah. Pemilihan mitra PKL tetap memakai '
  + 'hitungan slot sebenarnya; angka rasio pada data mitra diperbarui lagi saat penempatan PKL di mitra itu dibuat atau dibatalkan.'
);

/** Mengganti janji pemulihan PKL yang tidak benar dari server dengan penjelasan jujur. */
export function luruskanPeringatanPkl(teks) {
  if (typeof teks !== 'string' || teks.trim() === '') return null;
  const lurus = teks.includes(PESAN_PKL_GAGAL_SERVER)
    ? teks.replace(PESAN_PKL_GAGAL_SERVER, PESAN_PKL_GAGAL_BAWAAN)
    : teks;
  return bahasaLayar(lurus.trim());
}

/**
 * Opsi mutasi status murid: langsung dicoba walau luring agar tidak tertahan diam-diam
 * lalu terkirim ulang otomatis saat daring kembali.
 */
export const OPSI_MUTASI_STATUS_MURID = OPSI_MUTASI_TANPA_JEDA;

export const PESAN_STATUS_MURID_BELUM_TERSEDIA = 'Layanan ubah status murid belum tersedia di server ini.';

/** Kunci hasil belum pasti per murid; dipakai bersama halaman daftar murid dan murid tidak di sekolah. */
export function kunciSasaranMurid(id) {
  return typeof id === 'string' && id.trim() !== '' ? `murid:${id.trim().toLowerCase()}` : null;
}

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
      'Akun murid tidak dapat masuk; sesi login aktif dicabut dan notifikasi ke perangkatnya dihentikan.',
      'Akun wali tertaut tidak dapat masuk bila tidak memiliki murid aktif lain di sekolah; jika masih ada murid aktif lain, akses wali tetap berjalan untuk murid yang aktif.',
      'Penempatan PKL tidak dibatalkan otomatis, tetapi tidak lagi menempati slot kapasitas mitra.',
      'Saldo dompet kantin tidak diubah, tetapi kartu murid tidak dapat dipakai bertransaksi, saldo tidak dapat di-top-up, dan pengaturan dompet tidak dapat diubah selama murid tidak aktif.',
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
      'Akun murid tidak dapat masuk; sesi login aktif dicabut dan notifikasi ke perangkatnya dihentikan.',
      'Akun wali tertaut tidak dapat masuk bila tidak memiliki murid aktif lain di sekolah; jika masih ada murid aktif lain, akses wali tetap berjalan untuk murid yang aktif.',
      'Penempatan PKL tidak dibatalkan otomatis, tetapi tidak lagi menempati slot kapasitas mitra.',
      'Saldo dompet kantin tidak diubah, tetapi kartu murid tidak dapat dipakai bertransaksi, saldo tidak dapat di-top-up, dan pengaturan dompet tidak dapat diubah selama murid tidak aktif.',
      'Riwayat murid tetap tersimpan. Murid yang sudah keluar tidak dapat dinonaktifkan sementara dan penerimaan kembali memerlukan konfirmasi khusus.',
    ]),
  }),
});

/**
 * Eskalasi nonaktif sementara -> keluar (`tentukanTransisi` d756b29: `eskalasi`): kelas sudah dilepas saat
 * penonaktifan dan hanya kolom status murid yang ditulis, tetapi efek akses dan hitung slot PKL dijalankan lagi.
 */
export const INFO_KELUARKAN_DARI_NONAKTIF = Object.freeze({
  ringkasan: 'Status murid di daftar "Murid Tidak di Sekolah" berubah dari nonaktif sementara menjadi keluar dari sekolah.',
  akibat: Object.freeze([
    'Alasan dan catatan penonaktifan diganti dengan isian di bawah.',
    'Kelas sudah dilepas saat penonaktifan; kelas terakhir yang tercatat tidak berubah.',
    'Akun murid tetap tidak dapat masuk; pencabutan sesi login dan penghentian notifikasi ke perangkat dijalankan lagi.',
    'Akun wali tertaut tidak dapat masuk bila tidak memiliki murid aktif lain di sekolah; jika masih ada murid aktif lain, akses wali tetap berjalan untuk murid yang aktif.',
    'Saldo dompet kantin tidak diubah, dan kartu murid tetap tidak dapat dipakai bertransaksi, di-top-up, atau diubah pengaturannya.',
    'Riwayat murid tetap tersimpan. Murid yang sudah keluar tidak dapat dinonaktifkan sementara dan penerimaan kembali memerlukan konfirmasi khusus.',
  ]),
});

/** Teks dialog menurut tindakan dan status murid sebelum tindakan (R-L4). */
export function infoDialogStatusMurid(tindakan, statusAsal = null) {
  const info = INFO_TINDAKAN_MURID[tindakan] ?? INFO_TINDAKAN_MURID[TINDAKAN_STATUS_MURID.NONAKTIFKAN];
  return info.tindakan === TINDAKAN_STATUS_MURID.KELUARKAN && statusAsal === STATUS_MURID.NONAKTIF
    ? { ...info, ...INFO_KELUARKAN_DARI_NONAKTIF }
    : info;
}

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
  const peringatanServer = luruskanPeringatanPkl(body.peringatan);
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
 * Hasil belum pasti mengikuti aturan bersama `klasifikasiHasilTidakPasti` (tanpa respons dan SEMUA 5xx).
 * 404 umum backend lama ditandai `layananBelumTersedia`.
 */
export function bacaGalatStatusMurid(galat, { pesanBawaan = 'Terjadi kesalahan saat mengubah status murid.' } = {}) {
  const info = klasifikasiHasilTidakPasti(galat);
  const { status, data } = info;

  if (info.hasilTidakPasti) {
    return {
      status,
      kode: null,
      pesan: PESAN_HASIL_STATUS_TIDAK_PASTI,
      hasilTidakPasti: true,
      layananBelumTersedia: false,
    };
  }

  if (adalahEndpointBelumAda(galat)) {
    return {
      status,
      kode: null,
      pesan: PESAN_STATUS_MURID_BELUM_TERSEDIA,
      hasilTidakPasti: false,
      layananBelumTersedia: true,
    };
  }

  const kode = teksTerisi(data?.kode);
  const pesanServer = teksServerAman(data?.msg) ?? teksServerAman(data?.message) ?? teksServerAman(rangkumErrors(data?.errors));
  const pesanDariKode = (kode && Object.hasOwn(PESAN_BAWAAN_KODE, kode)) ? PESAN_BAWAAN_KODE[kode] : null;

  return {
    status,
    kode,
    pesan: pesanServer ?? pesanDariKode ?? (galat?.tanpaKirim ? teksTerisi(galat.message) : null) ?? pesanBawaan,
    hasilTidakPasti: false,
    layananBelumTersedia: false,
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

/**
 * Aksi status pada baris daftar murid aktif. Tabel hanya memetakan larik ini dan memanggil
 * `onAksiStatus(baris, aksi.tindakan)`, jadi label dan tindakan tidak dapat tertukar di komponen.
 */
export function aksiStatusBarisMuridAktif(baris) {
  const nama = teksTerisi(baris?.User?.name) ?? teksTerisi(baris?.nama) ?? 'murid';
  return [
    Object.freeze({
      tindakan: TINDAKAN_STATUS_MURID.NONAKTIFKAN,
      label: 'Nonaktifkan sementara',
      ariaLabel: `Nonaktifkan sementara ${nama}`,
      ikon: 'nonaktifkan',
    }),
    Object.freeze({
      tindakan: TINDAKAN_STATUS_MURID.KELUARKAN,
      label: 'Keluarkan dari sekolah',
      ariaLabel: `Keluarkan dari sekolah ${nama}`,
      ikon: 'keluarkan',
    }),
  ];
}

/**
 * Keadaan dialog status dari aksi baris atau saran penolakan hapus.
 * `nilaiAwal` dipakai pengulangan (alasan dan catatan baris), selain itu kosong.
 */
export function bukaDialogStatusMurid(baris, tindakan, { ulang = false, nilaiAwal = null } = {}) {
  if (tindakan !== TINDAKAN_STATUS_MURID.NONAKTIFKAN && tindakan !== TINDAKAN_STATUS_MURID.KELUARKAN) return null;
  const sasaran = sasaranStatusMurid(baris);
  if (!sasaran) return null;
  return {
    ...sasaran,
    tindakan,
    statusAsal: teksTerisi(baris.status),
    ulang: Boolean(ulang),
    nilaiAwal: nilaiAwal ?? { alasanKode: '', catatan: '' },
  };
}

/** Saran penolakan hapus (`NONAKTIFKAN` / `KELUARKAN_DARI_SEKOLAH`) menjadi dialog status untuk sasaran yang sama. */
export function dialogStatusDariSaranHapus(kodeSaran, sasaranHapus) {
  const tindakan = tindakanDariSaranHapus(kodeSaran);
  if (!tindakan) return null;
  return bukaDialogStatusMurid({ id: sasaranHapus?.id, nama: sasaranHapus?.nama }, tindakan);
}

/**
 * Teks dialog untuk pengulangan tindakan yang statusnya sudah sama (backend: `nop`, efek tetap dijalankan).
 * Cermin `ubahStatusLuarSekolah` d756b29: efek sesi, token notifikasi, dan cache dijalankan ulang untuk akun
 * murid dan wali tertaut; sinkronisasi PKL TIDAK dijalankan karena status tidak berubah.
 */
export const INFO_ULANG_TINDAKAN_MURID = Object.freeze({
  [TINDAKAN_STATUS_MURID.NONAKTIFKAN]: Object.freeze({
    judulAksi: 'Ulangi Penonaktifan',
    labelTombol: 'Ulangi Penonaktifan',
  }),
  [TINDAKAN_STATUS_MURID.KELUARKAN]: Object.freeze({
    judulAksi: 'Ulangi Pengeluaran',
    labelTombol: 'Ulangi Pengeluaran',
  }),
});

export const AKIBAT_ULANG_TINDAKAN_MURID = Object.freeze([
  'Status, alasan, dan catatan murid tidak berubah bila murid masih berstatus sama.',
  'Server menjalankan ulang pencabutan sesi login, penghentian notifikasi ke perangkat, dan pembaruan hak akses untuk akun murid dan akun wali tertaut yang aksesnya tertutup.',
  'Angka rasio kapasitas mitra PKL tidak dihitung ulang pada pengulangan.',
  'Bila status murid ternyata sudah berubah sejak daftar dimuat, tindakan ini menerapkan status dengan alasan di bawah.',
]);
