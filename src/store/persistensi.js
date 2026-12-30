// Konfigurasi Redux Persist: DAFTAR IZIN (bukan daftar larangan), dengan DUA kunci penyimpanan terpisah.
//
//  - SESI (`persist:root`): kunci, format (irisan `user` di bawah kunci `user`) dan versi persist (-1, bawaan) SAMA dengan
//    versi sebelum SES-W, jadi tab versi lama dan baru yang terbuka bersamaan sepakat tentang isi sesi. Daftar izin hanya
//    `user`; di dalamnya hanya bidang yang dibutuhkan merehidrasi sesi (BIDANG_USER_DISIMPAN, transform). `email`
//    tidak disimpan (klaim token, dibaca ulang saat rehidrasi). `timezone_sekolah` DISIMPAN: reducer `user` versi sebelum
//    SES-W menangani REHYDRATE dengan mengubah state bila snapshot tidak memuat zona, dan Redux Persist lalu melewati seluruh
//    irisan `user` (sesi hilang pada rollback atau dokumen versi lama, terutama zona WITA dan WIT). `fiturAktifDiketahui` (larik
//    fitur diketahui atau tidak) TIDAK disimpan: format snapshot sama dengan sebelum FITUR-W, jadi pembaca dan penulis versi
//    lama tidak dapat meninggalkan penanda basi. Saat rehidrasi penanda selalu false sampai login atau konteks membawa larik.
//    Snapshot tetap kompatibel
//    dengan pembaca lama selama zona (dan bidang lain yang dibacanya saat REHYDRATE) ada. Adaptor penyimpanan berpemilik
//    (`penyimpananBerpemilik.js`) memeriksa kepemilikan SAAT tulis. Isi kunci ini yang bukan `user` (`customizer`, `sidebar`,
//    `pendaftaran` dari tab versi lama) tidak pernah dimuat ke state, pada versi persist berapa pun (`rekonsiliasiDaftarIzin`).
//  - PREFERENSI (`persist:preferensi`): hanya `customizer` dan `sidebar`, persistoid sendiri, tanpa pemeriksaan kepemilikan
//    sesi. Menulis tema atau sidebar tidak pernah menyentuh kunci sesi, jadi flush tema dari tab lama tidak dapat menghidupkan
//    kembali sesi yang sudah berakhir.
//  - `pendaftaran` (baris pendaftar sekolah: nama dan alamat) TIDAK disimpan; ia hidup di memori dan dikosongkan saat sesi berakhir.
//
// Bentuk state tetap datar (`state.user`, `state.customizer`, ...). Dua persistReducer pada tingkat yang sama tidak dapat
// ditumpuk (keduanya memakai `_persist`), jadi persistoid preferensi membungkus pereduksi `{ customizer, sidebar }` di dalam
// pereduksi akar dan menyimpan `_persist`-nya di `state._persistPreferensi`.
//
// Migrasi preferensi (`salinPreferensiLama`) bersifat kosmetik: bila `persist:preferensi` belum ada, `customizer` dan `sidebar`
// disalin dari `persist:root` lama. Migrasi TIDAK PERNAH menulis, memindahkan, atau menghapus apa pun di `persist:root`
// (sesi): preferensi lama di sana cukup diabaikan oleh daftar izin dan tertimpa sendiri oleh penulisan sesi berikutnya.

import { combineReducers } from 'redux';
import { createTransform, persistReducer } from 'redux-persist';
import { jwtDecode } from 'jwt-decode';
import { KUNCI_PREFERENSI, KUNCI_SESI } from '../utils/penjagaSesi';
import { keadaanAwalUser } from './apps/user/userSlice';

export { KUNCI_PREFERENSI, KUNCI_SESI };
/** Versi persist sesi: bawaan Redux Persist (-1), sama dengan sebelum SES-W, tanpa migrasi berangka. */
export const VERSI_SESI = -1;
export const VERSI_PREFERENSI = 1;
export const IRISAN_PREFERENSI = Object.freeze(['customizer', 'sidebar']);
export const BIDANG_USER_DISIMPAN = Object.freeze([
  'name', 'role', 'userId', 'accessToken', 'isLoggedIn', 'deviceId', 'isKepalaJurusan', 'isGuruMapel', 'personas',
  'daftarPersona', 'sekolahNama', 'sekolahId', 'bentukPendidikan', 'fiturAktif', 'timezone_sekolah',
]);
/** Tempat `_persist` persistoid preferensi di state akar. */
export const KUNCI_PERSIST_PREFERENSI = '_persistPreferensi';

const ambilBidang = (sumber, daftar) => {
  const hasil = {};
  daftar.forEach((k) => { if (Object.hasOwn(sumber, k)) hasil[k] = sumber[k]; });
  return hasil;
};

/**
 * Transform irisan `user`: keluar (ke penyimpanan) hanya bidang izin; masuk (dari penyimpanan) hanya bidang izin di atas keadaan
 * awal, dengan `email` dibaca ulang dari klaim token (dan zona bila snapshot tidak memuatnya). Bidang lain di isi lama (mis. dari tab versi lama
 * yang menyimpan seluruh irisan) dibuang.
 */
export const transformSesi = createTransform(
  (user) => (user && typeof user === 'object' ? ambilBidang(user, BIDANG_USER_DISIMPAN) : user),
  (user) => {
    if (!user || typeof user !== 'object') return user;
    const hasil = { ...keadaanAwalUser, ...ambilBidang(user, BIDANG_USER_DISIMPAN) };
    // Larik fitur dari penyimpanan TIDAK PERNAH dianggap diketahui: snapshot apa pun (baru, lama, atau ditulis ulang tab versi
    // lama) tidak membawa bukti asal larik itu. Penanda naik menjadi true hanya oleh login atau konteks yang membawa larik pada
    // sesi ini. Penanda di snapshot (versi percobaan) tidak ada di daftar izin sehingga sudah terbuang di sini.
    hasil.fiturAktifDiketahui = false;
    if (!Array.isArray(hasil.fiturAktif)) hasil.fiturAktif = [];
    if (hasil.accessToken) {
      let klaim = {};
      try { klaim = jwtDecode(hasil.accessToken) ?? {}; } catch { /* token tak terbaca: nilai bawaan */ }
      hasil.email = typeof klaim.email === 'string' ? klaim.email : '';
      hasil.aksesTerbatasRefund = Boolean(klaim.aksesTerbatasRefund);
      // Zona disimpan (kompatibilitas rollback, lihat di atas); snapshot tanpa zona dibaca ulang dari token.
      if (!user.timezone_sekolah) hasil.timezone_sekolah = klaim.timezone_sekolah || 'Asia/Jakarta';
    }
    return hasil;
  },
  { whitelist: ['user'] },
);

/**
 * Rekonsiliasi yang hanya memuat kunci dalam daftar izin dari isi penyimpanan, pada versi persist berapa pun. Sama dengan
 * `autoMergeLevel1` Redux Persist (satu tingkat; irisan yang sudah diubah reducer selama rehidrasi dilewati), tetapi isi
 * penyimpanan lebih dulu disaring ke daftar izin.
 */
export const rekonsiliasiDaftarIzin = (izin) => (inbound, asli, dikurangi) => {
  const baru = { ...dikurangi };
  if (!inbound || typeof inbound !== 'object') return baru;
  izin.forEach((kunci) => {
    if (Object.hasOwn(inbound, kunci) && asli[kunci] === dikurangi[kunci]) baru[kunci] = inbound[kunci];
  });
  return baru;
};

export const buatKonfigSesi = (storage) => ({
  key: 'root',
  version: VERSI_SESI,
  storage,
  whitelist: ['user'],
  transforms: [transformSesi],
  stateReconciler: rekonsiliasiDaftarIzin(['user']),
});

export const buatKonfigPreferensi = (storage) => ({
  key: 'preferensi',
  version: VERSI_PREFERENSI,
  storage,
  whitelist: [...IRISAN_PREFERENSI],
  stateReconciler: rekonsiliasiDaftarIzin(IRISAN_PREFERENSI),
});

/**
 * Reducer akar: persistReducer sesi (`persist:root`, hanya `user`) membungkus pereduksi yang menggabungkan `user`,
 * `pendaftaran` (tidak disimpan) dan persistoid preferensi (`persist:preferensi`, `customizer` dan `sidebar`).
 */
export function buatReducerAkar({ user, customizer, sidebar, pendaftaran }, { penyimpananSesi, penyimpananPreferensi, opsiTambahan = {} }) {
  const preferensi = persistReducer(
    { ...buatKonfigPreferensi(penyimpananPreferensi), ...opsiTambahan },
    combineReducers({ customizer, sidebar }),
  );
  const lain = combineReducers({ user, pendaftaran });
  const akar = (state, action) => {
    const awal = state ?? {};
    const kini = lain({ user: awal.user, pendaftaran: awal.pendaftaran }, action);
    const pref = preferensi({
      customizer: awal.customizer,
      sidebar: awal.sidebar,
      ...(awal[KUNCI_PERSIST_PREFERENSI] ? { _persist: awal[KUNCI_PERSIST_PREFERENSI] } : {}),
    }, action);
    if (
      state
      && kini.user === awal.user && kini.pendaftaran === awal.pendaftaran
      && pref.customizer === awal.customizer && pref.sidebar === awal.sidebar
      && pref._persist === awal[KUNCI_PERSIST_PREFERENSI]
    ) return state;
    return {
      user: kini.user,
      pendaftaran: kini.pendaftaran,
      customizer: pref.customizer,
      sidebar: pref.sidebar,
      [KUNCI_PERSIST_PREFERENSI]: pref._persist,
    };
  };
  return persistReducer({ ...buatKonfigSesi(penyimpananSesi), ...opsiTambahan }, akar);
}

/**
 * Migrasi kosmetik sekali jalan, SINKRON, dipanggil saat aplikasi dimuat sebelum rehidrasi: bila `persist:preferensi` belum
 * ada, salin `customizer` dan `sidebar` dari `persist:root` lama. Hanya MEMBACA `persist:root`; menulis hanya
 * `persist:preferensi`. Kegagalan (penyimpanan menolak, isi rusak) ditelan dan tidak memengaruhi sesi.
 * @returns {boolean} true bila `persist:preferensi` ditulis
 */
export function salinPreferensiLama(penyimpanan) {
  try {
    if (penyimpanan.getItem(KUNCI_PREFERENSI) !== null) return false;
    const mentah = penyimpanan.getItem(KUNCI_SESI);
    if (typeof mentah !== 'string') return false;
    const lama = JSON.parse(mentah);
    if (!lama || typeof lama !== 'object') return false;
    const baru = {};
    IRISAN_PREFERENSI.forEach((k) => {
      if (typeof lama[k] !== 'string') return;
      JSON.parse(lama[k]);
      baru[k] = lama[k];
    });
    if (Object.keys(baru).length === 0) return false;
    baru._persist = JSON.stringify({ version: VERSI_PREFERENSI, rehydrated: true });
    penyimpanan.setItem(KUNCI_PREFERENSI, JSON.stringify(baru));
    return true;
  } catch {
    return false;
  }
}
