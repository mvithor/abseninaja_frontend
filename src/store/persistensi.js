// Konfigurasi Redux Persist: DAFTAR IZIN (bukan daftar larangan). Yang tidak tercantum di sini tidak ditulis ke localStorage.
//
//  - Irisan yang disimpan: `user` (sesi), `customizer` dan `sidebar` (preferensi tampilan). `pendaftaran` (baris pendaftar
//    sekolah: nama dan alamat) TIDAK disimpan; ia hidup di memori dan dikosongkan saat sesi berakhir.
//  - Isi `user` yang disimpan hanya yang dibutuhkan merehidrasi sesi (BIDANG_USER_DISIMPAN). `email` dan `timezone_sekolah`
//    tidak disimpan: keduanya klaim token (lihat `setUser`), dibaca ulang dari token saat rehidrasi.
//  - Versi 1 + migrasi: penyimpanan lama (versi -1) yang masih memuat `pendaftaran` kehilangan irisan itu saat rehidrasi, dan
//    `hapusIrisanTakDisimpan` menghapusnya dari localStorage segera saat aplikasi dimuat (tanpa menunggu penulisan berikutnya).

import { createMigrate, createTransform } from 'redux-persist';
import { jwtDecode } from 'jwt-decode';
import { keadaanAwalUser } from './apps/user/userSlice';
import { KUNCI_PERSIST } from '../utils/penjagaSesi';

export { KUNCI_PERSIST };
export const VERSI_PERSIST = 1;
export const IRISAN_DISIMPAN = Object.freeze(['user', 'customizer', 'sidebar']);
export const BIDANG_USER_DISIMPAN = Object.freeze([
  'name', 'role', 'userId', 'accessToken', 'isLoggedIn', 'deviceId', 'isKepalaJurusan', 'isGuruMapel', 'personas',
  'daftarPersona', 'sekolahNama', 'sekolahId', 'bentukPendidikan', 'fiturAktif',
]);

const klaimToken = (token) => {
  if (!token) return {};
  try {
    const klaim = jwtDecode(token);
    return klaim && typeof klaim === 'object' ? klaim : {};
  } catch {
    return {};
  }
};

const ambilBidang = (sumber, bidang) => Object.fromEntries(
  bidang.filter((k) => sumber && Object.hasOwn(sumber, k)).map((k) => [k, sumber[k]]),
);

/** Tulis: hanya bidang izin. Baca: bidang izin di atas keadaan awal, `email` dan zona dari token. */
export const transformUser = createTransform(
  (keadaan) => ambilBidang(keadaan, BIDANG_USER_DISIMPAN),
  (tersimpan) => {
    const isi = ambilBidang(tersimpan, BIDANG_USER_DISIMPAN);
    const klaim = klaimToken(isi.accessToken);
    return {
      ...keadaanAwalUser,
      ...isi,
      email: typeof klaim.email === 'string' ? klaim.email : '',
      timezone_sekolah: klaim.timezone_sekolah || keadaanAwalUser.timezone_sekolah,
    };
  },
  { whitelist: ['user'] },
);

/** Versi 1: irisan `pendaftaran` dari penyimpanan lama dibuang. */
export const migrasiPersist = createMigrate({
  1: (keadaan) => {
    if (!keadaan || typeof keadaan !== 'object') return keadaan;
    const { pendaftaran: _dibuang, ...sisa } = keadaan;
    return sisa;
  },
}, { debug: false });

export function buatKonfigPersist(storage) {
  return {
    key: 'root',
    version: VERSI_PERSIST,
    storage,
    whitelist: [...IRISAN_DISIMPAN],
    transforms: [transformUser],
    migrate: migrasiPersist,
  };
}

/**
 * Menghapus irisan yang tidak lagi disimpan dari isi `persist:root` yang sudah ada di penyimpanan (sinkron, dipanggil sekali
 * saat aplikasi dimuat). Gagal diam-diam: migrasi saat rehidrasi tetap menjaga state, dan penulisan berikutnya menimpa isinya.
 * @param {{ getItem: Function, setItem: Function }|null} penyimpanan penyimpanan sinkron bergaya localStorage
 */
export function hapusIrisanTakDisimpan(penyimpanan) {
  try {
    const mentah = penyimpanan?.getItem?.(KUNCI_PERSIST);
    if (typeof mentah !== 'string') return false;
    const isi = JSON.parse(mentah);
    if (!isi || typeof isi !== 'object') return false;
    const berlebih = Object.keys(isi).filter((k) => k !== '_persist' && !IRISAN_DISIMPAN.includes(k));
    if (berlebih.length === 0) return false;
    berlebih.forEach((k) => { delete isi[k]; });
    penyimpanan.setItem(KUNCI_PERSIST, JSON.stringify(isi));
    return true;
  } catch {
    return false;
  }
}
