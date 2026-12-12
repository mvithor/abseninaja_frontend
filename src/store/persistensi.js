// Konfigurasi Redux Persist: DAFTAR IZIN (bukan daftar larangan), dengan DUA kunci terpisah.
//
//  - SESI (`persist:sesi`): irisan `user`, hanya bidang yang dibutuhkan merehidrasi sesi (BIDANG_USER_DISIMPAN), persistoid dan
//    adaptor berpemilik sendiri (`penyimpananBerpemilik.js`). `email` dan `timezone_sekolah` tidak disimpan: keduanya klaim token,
//    dibaca ulang saat rehidrasi (`userSlice`).
//  - PREFERENSI (`persist:root`): hanya `customizer` dan `sidebar`, tanpa pemeriksaan kepemilikan sesi. Tulis ulang preferensi
//    dari tab lama (flush, antrean, migrasi) tidak dapat menyentuh sesi karena kuncinya berbeda.
//  - `pendaftaran` (baris pendaftar sekolah: nama dan alamat) TIDAK disimpan; ia hidup di memori dan dikosongkan saat sesi berakhir.
//  - Migrasi sekali jalan (`migrasiSesiKeKunciSendiri`): `persist:root` lama yang masih memuat `user` dan `pendaftaran`
//    dipindahkan dengan sanitasi ke kunci sesi (bila kunci sesi masih kosong) dan keduanya dibuang dari `persist:root`, tanpa
//    mengeluarkan pengguna yang sudah masuk.

import { combineReducers } from 'redux';
import { createMigrate, persistReducer } from 'redux-persist';
import { KUNCI_PREFERENSI, KUNCI_SESI } from '../utils/penjagaSesi';

export { KUNCI_PREFERENSI, KUNCI_SESI };
export const VERSI_SESI = 1;
export const VERSI_PREFERENSI = 2;
export const IRISAN_PREFERENSI = Object.freeze(['customizer', 'sidebar']);
export const BIDANG_USER_DISIMPAN = Object.freeze([
  'name', 'role', 'userId', 'accessToken', 'isLoggedIn', 'deviceId', 'isKepalaJurusan', 'isGuruMapel', 'personas',
  'daftarPersona', 'sekolahNama', 'sekolahId', 'bentukPendidikan', 'fiturAktif',
]);

/** Versi 2 preferensi: `user` dan `pendaftaran` dari penyimpanan lama tidak dimuat ke state (sesi ada di kunci sendiri). */
export const migrasiPreferensi = createMigrate({
  2: (keadaan) => {
    if (!keadaan || typeof keadaan !== 'object') return keadaan;
    const { user: _user, pendaftaran: _pendaftaran, ...sisa } = keadaan;
    return sisa;
  },
}, { debug: false });

export const buatKonfigSesi = (storage) => ({
  key: 'sesi', version: VERSI_SESI, storage, whitelist: [...BIDANG_USER_DISIMPAN],
});

export const buatKonfigPreferensi = (storage) => ({
  key: 'root', version: VERSI_PREFERENSI, storage, whitelist: [...IRISAN_PREFERENSI], migrate: migrasiPreferensi,
});

/**
 * Reducer akar dengan dua persistoid: irisan `user` dibungkus persistReducer sesi (dengan penyimpanan berpemilik), seluruh akar
 * dibungkus persistReducer preferensi yang hanya mengizinkan `customizer` dan `sidebar`.
 */
export function buatReducerAkar({ user, customizer, sidebar, pendaftaran }, { penyimpananSesi, penyimpananPreferensi, opsiTambahan = {} }) {
  const akar = combineReducers({
    user: persistReducer({ ...buatKonfigSesi(penyimpananSesi), ...opsiTambahan }, user),
    customizer,
    sidebar,
    pendaftaran,
  });
  return persistReducer({ ...buatKonfigPreferensi(penyimpananPreferensi), ...opsiTambahan }, akar);
}

/**
 * Migrasi sekali jalan, SINKRON, dipanggil saat aplikasi dimuat sebelum rehidrasi. Bentuk lama: `persist:root` berisi `user`
 * (teks JSON irisan utuh), `customizer`, `sidebar`, dan kadang `pendaftaran`.
 *  - `user` yang memuat token dipindahkan ke kunci sesi (per bidang, hanya bidang izin) BILA kunci sesi masih kosong; kunci
 *    sesi yang sudah berisi akun lain (tab lain sudah memindahkan atau masuk) tidak pernah ditimpa. Pemeriksaan dan penulisan satu
 *    langkah sinkron: aturan kepemilikan untuk kunci kosong.
 *  - `user` dan `pendaftaran` dibuang dari `persist:root`; preferensi lain dipertahankan.
 * Gagal diam-diam (penyimpanan menolak): rehidrasi tetap aman karena `migrasiPreferensi` membuang kedua irisan itu.
 * @returns {boolean} true bila `persist:root` diubah
 */
export function migrasiSesiKeKunciSendiri(penyimpanan) {
  try {
    const mentah = penyimpanan?.getItem?.(KUNCI_PREFERENSI);
    if (typeof mentah !== 'string') return false;
    const akar = JSON.parse(mentah);
    if (!akar || typeof akar !== 'object') return false;
    const adaUser = Object.hasOwn(akar, 'user');
    if (!adaUser && !Object.hasOwn(akar, 'pendaftaran')) return false;
    if (adaUser && penyimpanan.getItem(KUNCI_SESI) === null) {
      const user = typeof akar.user === 'string' ? JSON.parse(akar.user) : akar.user;
      if (user && typeof user === 'object' && user.accessToken) {
        const baru = {};
        BIDANG_USER_DISIMPAN.forEach((k) => { if (Object.hasOwn(user, k)) baru[k] = JSON.stringify(user[k]); });
        baru._persist = JSON.stringify({ version: VERSI_SESI, rehydrated: true });
        penyimpanan.setItem(KUNCI_SESI, JSON.stringify(baru));
      }
    }
    delete akar.user;
    delete akar.pendaftaran;
    penyimpanan.setItem(KUNCI_PREFERENSI, JSON.stringify(akar));
    return true;
  } catch {
    return false;
  }
}
