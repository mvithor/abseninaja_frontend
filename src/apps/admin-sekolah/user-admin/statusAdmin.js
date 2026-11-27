// Keputusan murni status akun dan aksi nonaktifkan/aktifkan admin sekolah (A4a).
// Tanpa impor React/MUI/axios agar dapat diuji langsung di node:test.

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
  'Koneksi terputus atau server tidak merespons tepat waktu. '
  + 'Hasil perubahan status belum dapat dipastikan; muat ulang daftar admin terlebih dahulu sebelum mencoba lagi.'
);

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
 * Membangun URL dan konfigurasi permintaan perubahan status admin sekolah.
 * Backend mewajibkan badan kosong (`Joi.object({}).unknown(false)`).
 */
export function buatPermintaanStatusAdmin({ userId, aksi }) {
  const id = Number(userId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('ID admin tidak valid.');
  }
  if (aksi !== 'nonaktifkan' && aksi !== 'aktifkan') {
    throw new Error('Aksi status admin tidak valid.');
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
export function kontenDialogStatusAdmin({ aksi, nama }) {
  const namaTampil = teksTerisi(nama) || 'admin ini';
  if (aksi === 'aktifkan') {
    return {
      judul: 'Aktifkan Kembali Admin Sekolah',
      deskripsi:
        `Mengaktifkan kembali akun admin "${namaTampil}" akan membuka akses masuk dan membersihkan cache hak aksesnya. `
        + 'Sesi masuk dan tautan aktivasi lama tidak dipulihkan.',
      labelKonfirmasi: 'Aktifkan Kembali',
      warnaKonfirmasi: 'primary',
    };
  }
  return {
    judul: 'Nonaktifkan Admin Sekolah',
    deskripsi:
      `Menonaktifkan akun admin "${namaTampil}" akan mencabut semua sesi masuknya, menghapus token notifikasi perangkat, `
      + 'membersihkan cache hak akses, serta membatalkan tautan aktivasi yang belum digunakan. '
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
  const peringatan = teksTerisi(body.peringatan);
  return {
    pesan,
    peringatan,
    berubah: typeof body.data?.berubah === 'boolean' ? body.data.berubah : null,
    status: teksTerisi(body.data?.status),
  };
}

/**
 * Membaca galat mutasi status admin (urutan: `msg` -> `message` -> bawaan `kode` -> bawaan umum).
 * Galat tanpa respons server ditandai `hasilTidakPasti: true` agar daftar dimuat ulang dulu sebelum mencoba lagi.
 */
export function bacaGalatStatusAdmin(error, aksi) {
  const respons = error?.response;
  if (!respons || typeof respons !== 'object') {
    return {
      status: null,
      kode: 'HASIL_TIDAK_PASTI',
      pesan: PESAN_HASIL_TIDAK_PASTI,
      hasilTidakPasti: true,
      perluMuatUlang: true,
    };
  }

  const status = typeof respons.status === 'number' ? respons.status : null;
  const data = respons.data && typeof respons.data === 'object' ? respons.data : null;
  const kode = teksTerisi(data?.kode);
  const pesanServer = teksTerisi(data?.msg) ?? teksTerisi(data?.message);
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
    pesan: pesanServer ?? pesanKode ?? pesanBawaan,
    hasilTidakPasti: false,
    perluMuatUlang: status === 404 || kode === KODE_GALAT_STATUS_ADMIN.AKUN_TIDAK_ADA,
  };
}

export const OPSI_MUTASI_STATUS_ADMIN = Object.freeze({
  retry: false,
  networkMode: 'always',
});
