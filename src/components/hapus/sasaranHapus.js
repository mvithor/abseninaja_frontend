/**
 * Penentu murni sasaran penghapusan (id, nama pembanding, dan petunjuk opsional) untuk delapan layar hapus akun.
 * Setiap fungsi mencocokkan bentuk baris respons daftar dari backend dengan nama yang dibandingkan
 * `hapusEntitas` di server (`src/penghapusan/layanan-hapus.js`).
 */

export const PETUNJUK_WALI_TANPA_AKUN = (
  'Tautan wali ini belum memiliki akun, sehingga konfirmasi penghapusan memakai nama murid.'
);

/**
 * Membersihkan nama pembanding dari baris tabel.
 * Tanda hubung tunggal ("-") adalah penanda nilai kosong dari server (mis. wali tanpa akun), bukan nama akun.
 */
export function bersihNamaPembanding(nilai) {
  if (typeof nilai !== 'string') return '';
  const bersih = nilai.trim();
  if (bersih === '' || bersih === '-') return '';
  return bersih;
}

const ambilIdPositif = (nilai) => {
  if (nilai === null || nilai === undefined || nilai === '') return null;
  const angka = Number(nilai);
  return Number.isInteger(angka) && angka > 0 ? angka : null;
};

const ambilIdTeks = (nilai) => {
  if (typeof nilai !== 'string') return null;
  const bersih = nilai.trim();
  return bersih !== '' ? bersih : null;
};

/** Layar Data Siswa (`GET /siswa`, `DELETE /siswa/:id`): server membandingkan `users.name` akun murid. */
export function sasaranHapusSiswa(baris) {
  if (!baris || typeof baris !== 'object') return null;
  const id = ambilIdTeks(baris.id);
  if (!id) return null;
  return {
    id,
    nama: bersihNamaPembanding(baris.User?.name),
  };
}

/** Layar Pengguna Siswa (`GET /users/siswa`, `DELETE /users/:id?type=siswa`): server membandingkan `users.name`. */
export function sasaranHapusUserSiswa(baris) {
  if (!baris || typeof baris !== 'object') return null;
  const id = ambilIdPositif(baris.user_id);
  if (id === null) return null;
  return {
    id,
    nama: bersihNamaPembanding(baris.name),
    type: 'siswa',
  };
}

/** Layar Pengguna Guru & Pengguna Staf (`GET /users/guru|staf`, `DELETE /users/:id?type=pegawai`): server membandingkan `users.name`. */
export function sasaranHapusUserPegawai(baris) {
  if (!baris || typeof baris !== 'object') return null;
  const id = ambilIdPositif(baris.AkunPegawai?.id);
  if (id === null) return null;
  return {
    id,
    nama: bersihNamaPembanding(baris.AkunPegawai?.name),
    type: 'pegawai',
  };
}

/** Layar Pengguna Admin (`GET /users/admin`, `DELETE /users/:id?type=admin sekolah`): server membandingkan `users.name`. */
export function sasaranHapusUserAdmin(baris) {
  if (!baris || typeof baris !== 'object') return null;
  const id = ambilIdPositif(baris.user_id);
  if (id === null) return null;
  return {
    id,
    nama: bersihNamaPembanding(baris.name),
    type: 'admin sekolah',
  };
}

/** Layar Data Guru & Data Staf (`GET /guru|staf`, `DELETE /guru|staf/:id`): server membandingkan `users.name` akun pegawai. */
export function sasaranHapusPegawai(baris) {
  if (!baris || typeof baris !== 'object') return null;
  const id = ambilIdPositif(baris.id);
  if (id === null) return null;
  const nama = bersihNamaPembanding(baris.User?.name) || bersihNamaPembanding(baris.AkunPegawai?.name);
  return { id, nama };
}

/**
 * Layar Data Wali Siswa (`GET /wali-siswa`, `DELETE /wali-siswa/:id`):
 * - bila baris memuat bidang `nama_konfirmasi` (`Object.hasOwn`, kontrak backend `1f85a2a`),
 *   pakai HANYA nilai itu (`null`/kosong berarti nama pembanding kosong sehingga tombol hapus mati)
 *   dan tentukan petunjuk hanya dari `punya_akun === false`;
 * - cadangan `nama_wali` lalu `nama_siswa` hanya untuk backend lama tanpa bidang `nama_konfirmasi`.
 */
export function sasaranHapusWali(baris) {
  if (!baris || typeof baris !== 'object') return null;
  const id = ambilIdTeks(baris.id);
  if (!id) return null;

  if (Object.hasOwn(baris, 'nama_konfirmasi')) {
    return {
      id,
      nama: bersihNamaPembanding(baris.nama_konfirmasi),
      petunjuk: baris.punya_akun === false ? PETUNJUK_WALI_TANPA_AKUN : null,
    };
  }

  const namaWali = bersihNamaPembanding(baris.nama_wali);
  if (namaWali !== '') {
    return { id, nama: namaWali, petunjuk: null };
  }

  const namaSiswa = bersihNamaPembanding(baris.nama_siswa);
  if (namaSiswa !== '') {
    return { id, nama: namaSiswa, petunjuk: PETUNJUK_WALI_TANPA_AKUN };
  }

  return { id, nama: '', petunjuk: null };
}
