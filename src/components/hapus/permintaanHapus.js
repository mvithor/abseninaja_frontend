import { buatOpsiHapus } from '../../utils/penolakanHapus.js';

/**
 * Pembentuk permintaan DELETE murni dan keputusan muat ulang/jaringan untuk seluruh layar hapus G1-A.
 * Tanpa impor React/MUI/axios supaya seluruh URL, params, badan konfirmasi nama, dan mode jaringan
 * dapat diuji langsung dengan `node --test`.
 */

/**
 * Opsi mutasi hapus bersama: `networkMode: 'always'` mencegah mutasi tertahan diam-diam saat luring
 * lalu terkirim sendiri ketika daring kembali; galat jaringan langsung jatuh ke `hasilTidakPasti`.
 */
export const OPSI_MUTASI_HAPUS = Object.freeze({
  networkMode: 'always',
});

/**
 * Teks konfirmasi hapus ekstrakurikuler yang netral terhadap backend lama maupun baru,
 * tanpa menjanjikan data apa yang tetap tersimpan dan tanpa kata ganti "Anda".
 */
export const PESAN_KONFIRMASI_HAPUS_EKSKUL = (
  'Tindakan ini bersifat permanen dan data terkait ekstrakurikuler dapat ikut terhapus. '
  + 'Penghapusan ditolak bila ekstrakurikuler sudah memiliki riwayat pada server yang mendukung pemeriksaan riwayat.'
);

/**
 * Daftar perlu dimuat ulang sesudah galat hapus apabila hasil tidak pasti (putus jaringan),
 * nama pembanding berubah di server (`KONFIRMASI_NAMA_SALAH`), atau baris sudah hilang (404).
 */
export function perluMuatUlangSetelahGalatHapus(penolakan) {
  return Boolean(
    penolakan?.hasilTidakPasti
    || penolakan?.adalahKonfirmasiNamaSalah
    || penolakan?.adalahTidakDitemukan,
  );
}

/**
 * Menyiapkan variabel mutasi hapus akun dari sasaran aktif dialog dan masukan `konfirmasiNama`.
 * Mempertahankan `type` bagi layar `/users/:id`.
 */
export function siapkanVariabelHapusAkun(sasaran, konfirmasiNama) {
  if (!sasaran || sasaran.id === null || sasaran.id === undefined || sasaran.id === '') return null;
  const variabel = {
    id: sasaran.id,
    nama: typeof sasaran.nama === 'string' ? sasaran.nama : '',
    konfirmasiNama: typeof konfirmasiNama === 'string' ? konfirmasiNama : '',
  };
  if (sasaran.type !== undefined) {
    variabel.type = sasaran.type;
  }
  return variabel;
}

/** Layar Data Siswa: DELETE `/api/v1/admin-sekolah/siswa/:id` dengan `{ konfirmasi_nama }`. */
export function buatPermintaanHapusSiswa({ id, konfirmasiNama }) {
  return {
    url: `/api/v1/admin-sekolah/siswa/${id}`,
    opsi: buatOpsiHapus(konfirmasiNama),
  };
}

/** Layar Data Wali Siswa: DELETE `/api/v1/admin-sekolah/wali-siswa/:id` dengan `{ konfirmasi_nama }`. */
export function buatPermintaanHapusWali({ id, konfirmasiNama }) {
  return {
    url: `/api/v1/admin-sekolah/wali-siswa/${id}`,
    opsi: buatOpsiHapus(konfirmasiNama),
  };
}

/** Layar Data Guru: DELETE `/api/v1/admin-sekolah/guru/:id` dengan `{ konfirmasi_nama }`. */
export function buatPermintaanHapusPegawaiGuru({ id, konfirmasiNama }) {
  return {
    url: `/api/v1/admin-sekolah/guru/${id}`,
    opsi: buatOpsiHapus(konfirmasiNama),
  };
}

/** Layar Data Staf: DELETE `/api/v1/admin-sekolah/staf/:id` dengan `{ konfirmasi_nama }`. */
export function buatPermintaanHapusPegawaiStaf({ id, konfirmasiNama }) {
  return {
    url: `/api/v1/admin-sekolah/staf/${id}`,
    opsi: buatOpsiHapus(konfirmasiNama),
  };
}

/** Layar Pengguna (Siswa/Guru/Staf/Admin): DELETE `/api/v1/admin-sekolah/users/:id?type=...` dengan `{ konfirmasi_nama }`. */
export function buatPermintaanHapusUser({ id, type, konfirmasiNama }) {
  return {
    url: `/api/v1/admin-sekolah/users/${id}`,
    opsi: buatOpsiHapus(konfirmasiNama, { type }),
  };
}

export function buatPermintaanHapusUserSiswa({ id, type = 'siswa', konfirmasiNama }) {
  return buatPermintaanHapusUser({ id, type, konfirmasiNama });
}

export function buatPermintaanHapusUserGuru({ id, type = 'pegawai', konfirmasiNama }) {
  return buatPermintaanHapusUser({ id, type, konfirmasiNama });
}

export function buatPermintaanHapusUserStaf({ id, type = 'pegawai', konfirmasiNama }) {
  return buatPermintaanHapusUser({ id, type, konfirmasiNama });
}

export function buatPermintaanHapusUserAdmin({ id, type = 'admin sekolah', konfirmasiNama }) {
  return buatPermintaanHapusUser({ id, type, konfirmasiNama });
}

/** Empat layar hapus non-akun (tanpa badan konfirmasi nama). */
export function buatPermintaanHapusKelas(id) {
  return { url: `/api/v1/admin-sekolah/kelas/${id}` };
}

export function buatPermintaanHapusEkskul(id) {
  return { url: `/api/v1/admin-sekolah/ekskul/${id}` };
}

export function buatPermintaanHapusTingkat(id) {
  return { url: `/api/v1/admin-sekolah/tingkat/${id}` };
}

export function buatPermintaanHapusStatusKehadiran(id) {
  return { url: `/api/v1/admin-sekolah/status-kehadiran/${id}` };
}
