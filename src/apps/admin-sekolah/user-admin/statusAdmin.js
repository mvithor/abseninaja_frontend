// Keputusan murni status akun dan aksi nonaktifkan/aktifkan admin sekolah (A4a).
// Tanpa impor React/MUI/axios agar dapat diuji langsung di node:test.

import {
  OPSI_MUTASI_TANPA_JEDA,
  adalahEndpointBelumAda,
  bolehKirimSasaran,
  buatGalatTanpaKirim,
  klasifikasiHasilTidakPasti,
  teksServerAman,
} from '../../../utils/hasilTidakPasti.js';
import { bahasaLayar } from '../../../utils/istilahLayar.js';

export const KODE_GALAT_STATUS_ADMIN = Object.freeze({
  NONAKTIF_DIRI_SENDIRI: 'NONAKTIF_DIRI_SENDIRI',
  ADMIN_TERAKHIR: 'ADMIN_TERAKHIR',
  AKUN_PUNYA_PROFIL_LAIN: 'AKUN_PUNYA_PROFIL_LAIN',
  AKUN_LINTAS_SEKOLAH: 'AKUN_LINTAS_SEKOLAH',
  AKUN_DINONAKTIFKAN_SUPER_ADMIN: 'AKUN_DINONAKTIFKAN_SUPER_ADMIN',
  AKUN_TIDAK_ADA: 'AKUN_TIDAK_ADA',
  AKUN_ANONIM: 'AKUN_ANONIM',
  AKUN_DILINDUNGI: 'AKUN_DILINDUNGI',
  SEKOLAH_WAJIB: 'SEKOLAH_WAJIB',
});

export const PESAN_HASIL_TIDAK_PASTI = (
  'Koneksi terputus atau server tidak menjawab dengan pasti. '
  + 'Hasil perubahan status belum dapat dipastikan; muat ulang daftar admin terlebih dahulu sebelum mencoba lagi.'
);

export const PESAN_STATUS_ADMIN_BELUM_TERSEDIA = 'Layanan ubah status admin belum tersedia di server ini.';

/** Kunci hasil belum pasti per akun admin. */
export function kunciSasaranAdmin(userId) {
  const id = Number(userId);
  return Number.isInteger(id) && id > 0 ? `admin:${id}` : null;
}

const PESAN_BAWAAN_KODE = Object.freeze({
  [KODE_GALAT_STATUS_ADMIN.NONAKTIF_DIRI_SENDIRI]:
    'Akun sendiri tidak dapat dinonaktifkan.',
  [KODE_GALAT_STATUS_ADMIN.ADMIN_TERAKHIR]:
    'Admin sekolah aktif terakhir tidak dapat dinonaktifkan.',
  [KODE_GALAT_STATUS_ADMIN.AKUN_PUNYA_PROFIL_LAIN]:
    'Akun ini juga memiliki peran lain, sehingga tidak dapat dinonaktifkan sebagai akun. Ubah status pada perannya.',
  [KODE_GALAT_STATUS_ADMIN.AKUN_LINTAS_SEKOLAH]:
    'Akun ini mengelola lebih dari satu sekolah dan tidak dapat dinonaktifkan di sini.',
  [KODE_GALAT_STATUS_ADMIN.AKUN_DINONAKTIFKAN_SUPER_ADMIN]:
    'Akun ini dinonaktifkan oleh pengelola layanan dan hanya dapat diaktifkan kembali oleh pengelola layanan.',
  [KODE_GALAT_STATUS_ADMIN.AKUN_TIDAK_ADA]:
    'Akun admin tidak ditemukan di sekolah ini.',
  [KODE_GALAT_STATUS_ADMIN.AKUN_ANONIM]:
    'Akun yang sudah dianonimkan tidak dapat diubah.',
  [KODE_GALAT_STATUS_ADMIN.AKUN_DILINDUNGI]:
    'Akun ini dilindungi dan tidak dapat dinonaktifkan.',
  [KODE_GALAT_STATUS_ADMIN.SEKOLAH_WAJIB]:
    'Akses ditolak. Tindakan ini khusus admin sekolah.',
});

const teksTerisi = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);

/**
 * Menentukan apakah daftar admin membawa kolom `status_akun` (backend baru).
 * Pada backend lama tanpa `status_akun`, kolom status dan tombol aksi disembunyikan.
 */
export function punyaStatusAkun(daftarAdmin) {
  if (!Array.isArray(daftarAdmin) || daftarAdmin.length === 0) return false;
  return daftarAdmin.some(
    (item) => item && typeof item.status_akun === 'string' && item.status_akun.trim() !== ''
  );
}

/**
 * Memetakan nilai `status_akun` ke label, warna Chip MUI, dan aksi status yang tersedia.
 */
export function infoStatusAkunAdmin(statusAkun) {
  const status = typeof statusAkun === 'string' ? statusAkun.trim().toLowerCase() : '';
  if (status === 'aktif') {
    return {
      status: 'aktif',
      label: 'Aktif',
      warna: 'success',
      aksi: 'nonaktifkan',
      labelAksi: 'Nonaktifkan',
    };
  }
  if (status === 'nonaktif') {
    return {
      status: 'nonaktif',
      label: 'Nonaktif',
      warna: 'default',
      aksi: 'aktifkan',
      labelAksi: 'Aktifkan kembali',
    };
  }
  if (status === 'anonim') {
    return {
      status: 'anonim',
      label: 'Anonim',
      warna: 'default',
      aksi: null,
      labelAksi: null,
    };
  }
  return {
    status: null,
    label: '-',
    warna: 'default',
    aksi: null,
    labelAksi: null,
  };
}

/**
 * Aksi status pada baris admin (C-H1). Akun `nonaktif` juga mendapat "Ulangi nonaktifkan": di backend d756b29
 * (`layanan-status-admin-sekolah.js`) nonaktifkan pada akun yang sudah nonaktif adalah `berubah: false` dan
 * `jalankanEfekAkun` (sesi, token notifikasi, cache) tetap dijalankan; penolakan yang tersisa hanya 404 kepemilikan
 * dan 409 akun anonim (`aturStatusAkun` keluar lebih awal saat status sama).
 */
export function aksiBarisAdmin(baris) {
  const info = infoStatusAkunAdmin(baris?.status_akun);
  const nama = teksTerisi(baris?.name) ?? 'admin';
  if (info.status === 'aktif') {
    return [{ aksi: 'nonaktifkan', ulang: false, label: 'Nonaktifkan', ariaLabel: `Nonaktifkan ${nama}`, warna: 'warning', ikon: 'nonaktifkan' }];
  }
  if (info.status === 'nonaktif') {
    return [
      { aksi: 'aktifkan', ulang: false, label: 'Aktifkan kembali', ariaLabel: `Aktifkan kembali ${nama}`, warna: 'success', ikon: 'aktifkan' },
      { aksi: 'nonaktifkan', ulang: true, label: 'Ulangi nonaktifkan (cabut sesi)', ariaLabel: `Ulangi nonaktifkan ${nama}`, warna: 'warning', ikon: 'ulang' },
    ];
  }
  return [];
}

/** Keadaan tombol konfirmasi dialog status admin: terkunci selama proses, muat ulang, atau kunci hasil belum pasti. */
export function keadaanKonfirmasiStatusAdmin({ memproses = false, sedangMuatUlang = false, entriKunci = null } = {}) {
  const terkunci = sedangMuatUlang || !bolehKirimSasaran({ entriKunci, memproses });
  return { terkunci };
}

/**
 * Membangun URL dan konfigurasi permintaan perubahan status admin sekolah.
 * Backend mewajibkan badan kosong (`Joi.object({}).unknown(false)`).
 */
export function buatPermintaanStatusAdmin({ userId, aksi }) {
  const id = Number(userId);
  if (!Number.isInteger(id) || id <= 0) {
    throw buatGalatTanpaKirim('ID admin tidak valid.');
  }
  if (aksi !== 'nonaktifkan' && aksi !== 'aktifkan') {
    throw buatGalatTanpaKirim('Aksi status admin tidak valid.');
  }
  return {
    url: `/api/v1/admin-sekolah/users/admin/${id}/${aksi}`,
    body: {},
  };
}

/**
 * Menyusun judul, isi akibat sesuai kode backend, dan label tombol untuk dialog konfirmasi.
 * Tanpa kata ganti orang kedua.
 */
export function kontenDialogStatusAdmin({ aksi, nama, ulang = false }) {
  const namaTampil = teksTerisi(nama) || 'admin ini';
  if (aksi === 'aktifkan') {
    return {
      judul: 'Aktifkan Kembali Admin Sekolah',
      deskripsi:
        `Mengaktifkan kembali akun admin "${namaTampil}" akan membuka akses masuk dan memperbarui hak aksesnya. `
        + 'Sesi masuk dan tautan aktivasi lama tidak dipulihkan.',
      labelKonfirmasi: 'Aktifkan Kembali',
      warnaKonfirmasi: 'primary',
    };
  }
  if (ulang) {
    return {
      judul: 'Ulangi Nonaktifkan Admin Sekolah',
      deskripsi:
        `Akun admin "${namaTampil}" tetap nonaktif. Server menjalankan ulang pencabutan semua sesi masuknya, `
        + 'penghentian notifikasi ke perangkat, dan pembaruan hak akses. '
        + 'Gunakan bila sebelumnya muncul peringatan bahwa sesi belum berhasil dicabut.',
      labelKonfirmasi: 'Ulangi Nonaktifkan',
      warnaKonfirmasi: 'warning',
    };
  }
  return {
    judul: 'Nonaktifkan Admin Sekolah',
    deskripsi:
      `Menonaktifkan akun admin "${namaTampil}" akan mencabut semua sesi masuknya, menghentikan notifikasi ke perangkatnya, `
      + 'memperbarui hak aksesnya, serta membatalkan tautan aktivasi yang belum digunakan. '
      + 'Akun tidak dapat masuk sampai diaktifkan kembali.',
    labelKonfirmasi: 'Nonaktifkan',
    warnaKonfirmasi: 'error',
  };
}

/**
 * Membaca badan respons sukses dari POST /nonaktifkan atau /aktifkan.
 */
export function bacaHasilStatusAdmin(respons, aksi) {
  const body =
    respons && typeof respons === 'object' && !('msg' in respons || 'message' in respons) && respons.data && typeof respons.data === 'object'
      ? respons.data
      : respons && typeof respons === 'object'
        ? respons
        : {};
  const pesanBawaan =
    aksi === 'aktifkan'
      ? 'Admin berhasil diaktifkan kembali.'
      : 'Admin berhasil dinonaktifkan.';
  const pesan = teksTerisi(body.msg) ?? teksTerisi(body.message) ?? pesanBawaan;
  const peringatan = bahasaLayar(teksTerisi(body.peringatan));
  return {
    pesan,
    peringatan,
    berubah: typeof body.data?.berubah === 'boolean' ? body.data.berubah : null,
    status: teksTerisi(body.data?.status),
  };
}

/**
 * Membaca galat mutasi status admin (urutan: `msg` -> `message` -> bawaan `kode` -> bawaan umum).
 * Hasil belum pasti mengikuti aturan bersama (`klasifikasiHasilTidakPasti`: tanpa respons dan SEMUA 5xx).
 */
export function bacaGalatStatusAdmin(error, aksi) {
  const info = klasifikasiHasilTidakPasti(error);
  if (info.hasilTidakPasti) {
    return {
      status: info.status,
      kode: 'HASIL_TIDAK_PASTI',
      pesan: PESAN_HASIL_TIDAK_PASTI,
      hasilTidakPasti: true,
      perluMuatUlang: true,
      layananBelumTersedia: false,
    };
  }

  if (adalahEndpointBelumAda(error)) {
    return {
      status: info.status,
      kode: null,
      pesan: PESAN_STATUS_ADMIN_BELUM_TERSEDIA,
      hasilTidakPasti: false,
      perluMuatUlang: false,
      layananBelumTersedia: true,
    };
  }

  const { status, data } = info;
  const kode = teksTerisi(data?.kode);
  const pesanServer = teksServerAman(data?.msg) ?? teksServerAman(data?.message);
  const pesanKode = kode && Object.hasOwn(PESAN_BAWAAN_KODE, kode) ? PESAN_BAWAAN_KODE[kode] : null;
  const pesanBawaan =
    status === 404
      ? PESAN_BAWAAN_KODE[KODE_GALAT_STATUS_ADMIN.AKUN_TIDAK_ADA]
      : aksi === 'aktifkan'
        ? 'Gagal mengaktifkan kembali admin sekolah.'
        : 'Gagal menonaktifkan admin sekolah.';

  return {
    status,
    kode,
    pesan: pesanServer ?? pesanKode ?? (error?.tanpaKirim ? teksTerisi(error.message) : null) ?? pesanBawaan,
    hasilTidakPasti: false,
    perluMuatUlang: status === 404 || kode === KODE_GALAT_STATUS_ADMIN.AKUN_TIDAK_ADA,
    layananBelumTersedia: false,
  };
}

export const OPSI_MUTASI_STATUS_ADMIN = OPSI_MUTASI_TANPA_JEDA;
