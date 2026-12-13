import { useSyncExternalStore } from 'react';
import { jwtDecode } from 'jwt-decode';

// Sesi API mobile wali (PRD Frontend Mobile Wali §5.1, §7.1).
//
// Portal web wali login lewat `/api/v1/login`, sedangkan fitur pemantauan (kehadiran, jadwal, tugas, …) memakai
// `/api/v1/mobile/wali-siswa` yang punya login sendiri (`/api/v1/mobile/auth/login`, tanpa refresh di web).
// Saat wali masuk di web, kami ikut login ke API mobile dengan kredensial yang sama lalu menyimpan tokennya di sini.
// Logout menjalankan localStorage.clear(), jadi sesi ini ikut terhapus.
//
// Sesi ini TERIKAT pada id pengguna sesi web tab ini (`pemilik`). Sesi milik akun lain, atau tanpa pemilik, dianggap tidak
// ada: tokennya tidak pernah dikirim dan datanya tidak pernah dibaca. Tanpa sesi web (atau sebelum pemilik dipasang)
// hasilnya selalu kosong.
//
// Bentuk tersimpan:
//   { accessToken, sekolahTimezone, email, userId }  → sesi aktif
//   { gagal: 'pesan server', email, userId }         → login mobile ditolak (mis. wali belum tertaut anak, PRD §8 no. 3)
export const KUNCI_SESI_MOBILE = 'abseninaja_wali_mobile';

const pendengar = new Set();
const kabari = () => pendengar.forEach((fn) => fn());

let pemilik = null;
/** Login mobile untuk `pemilik` sedang berjalan (hanya di memori tab ini). */
let menyiapkan = false;
/** Nomor percobaan login mobile; naik setiap percobaan baru dan setiap pemilik berganti. */
let urutan = 0;
/** Pengguna yang tercatat di sesi web TERSIMPAN (bisa sudah diganti tab lain); null bila tidak diketahui. */
let userTersimpan = () => null;

// Dibaca langsung dari penyimpanan setiap kali (tab lain bisa baru saja menggantinya); hasil urai dipakai ulang selama teksnya
// sama supaya rujukannya stabil untuk useSyncExternalStore.
let teksTerakhir = null;
let terurai = null;
/** Nilai di memori bila penyimpanan menolak ditulis; undefined = penyimpanan bisa dipakai. */
let diMemori;

const baca = () => {
  if (diMemori !== undefined) return diMemori;
  let teks = null;
  try {
    teks = globalThis.localStorage?.getItem(KUNCI_SESI_MOBILE) ?? null;
  } catch {
    // Penyimpanan menolak dibaca (mis. data situs diblokir di tengah sesi): nilai terakhir yang diketahui tetap dipakai.
    return terurai;
  }
  if (teks !== teksTerakhir) {
    teksTerakhir = teks;
    try {
      terurai = JSON.parse(teks || 'null');
    } catch {
      terurai = null;
    }
  }
  return terurai;
};

const tulis = (nilai) => {
  try {
    const simpanan = globalThis.localStorage;
    if (nilai) simpanan.setItem(KUNCI_SESI_MOBILE, JSON.stringify(nilai));
    else simpanan.removeItem(KUNCI_SESI_MOBILE);
    diMemori = undefined;
    teksTerakhir = nilai ? JSON.stringify(nilai) : null;
    terurai = nilai;
  } catch {
    // localStorage diblokir: sesi tetap hidup di memori sampai halaman dimuat ulang.
    diMemori = nilai;
  }
  kabari();
};

const klaim = (token) => {
  try {
    return jwtDecode(token);
  } catch {
    return null;
  }
};

const tokenBerlaku = (token) => {
  const k = klaim(token);
  return Boolean(k) && (!k.exp || k.exp * 1000 > Date.now());
};

const samaUser = (a, b) => a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b);

const milikPemilik = (s) => {
  if (!s || !samaUser(s.userId, pemilik)) return false;
  if (!s.accessToken) return true;
  const idToken = klaim(s.accessToken)?.userId;
  return idToken === undefined || samaUser(idToken, pemilik);
};

/** Sesi mobile MILIK akun web tab ini, atau null. */
export const ambilSesiMobile = () => {
  const s = baca();
  return milikPemilik(s) ? s : null;
};

export const pemilikSesiMobile = () => pemilik;

/** Token yang masih berlaku, atau null. */
export const tokenMobile = () => {
  const s = ambilSesiMobile();
  return s?.accessToken && tokenBerlaku(s.accessToken) ? s.accessToken : null;
};

export const zonaSekolah = () => ambilSesiMobile()?.sekolahTimezone || 'Asia/Jakarta';

export const simpanSesiMobile = ({ accessToken, sekolahTimezone, email, userId }) =>
  tulis({ accessToken, sekolahTimezone: sekolahTimezone || 'Asia/Jakarta', email: email || null, userId });

export const tandaiLoginMobileGagal = (pesan, email, userId) =>
  tulis({ gagal: pesan || 'Login pemantauan gagal.', email: email || null, userId });

/** Menghapus sesi mobile apa pun pemiliknya (dipakai saat akun lain masuk). */
export const hapusSesiMobile = () => tulis(null);

/** Potret kunci bersama saat ini, untuk mengetahui apakah tab lain menulisnya sesudah itu. */
export const potretSesiMobile = () => JSON.stringify(baca());

/** Menghapus sesi mobile hanya bila milik `userId` (atau tanpa pemilik, bentuk lama). Sesi akun lain dibiarkan. */
export const hapusSesiMobileMilik = (userId) => {
  const s = baca();
  if (!s || s.userId === undefined || s.userId === null || samaUser(s.userId, userId)) tulis(null);
};

export const aturPemilikSesiMobile = (userId) => {
  const baru = userId ?? null;
  if (baru === pemilik) return;
  pemilik = baru;
  menyiapkan = false;
  urutan += 1;
  kabari();
};

/**
 * Memulai satu percobaan login mobile untuk akun web saat ini; null bila tidak ada akun. `masihBerlaku()` false bila sudah
 * ada percobaan yang lebih baru, akun tab ini berganti, atau sesi web tersimpan milik akun lain: hasilnya harus dibuang.
 */
export const mulaiLoginMobile = () => {
  if (pemilik === null) return null;
  urutan += 1;
  const nomor = urutan;
  const untuk = pemilik;
  menyiapkan = true;
  kabari();
  return {
    userId: untuk,
    masihBerlaku: () => {
      const lain = userTersimpan();
      return nomor === urutan && pemilik === untuk && (lain === null || samaUser(lain, untuk));
    },
    selesai: () => {
      if (nomor !== urutan) return;
      menyiapkan = false;
      kabari();
    },
  };
};

const idSesiWeb = (user) => (user?.accessToken ? user.userId ?? null : null);

/**
 * Mengikat sesi mobile pada akun web tab ini. Dipasang sekali saat aplikasi dimuat. Pendengar store berjalan serentak dengan
 * dispatch, jadi sesi mobile akun lama sudah hilang SEBELUM Redux Persist menulis akun baru.
 *
 * @param {object} p
 * @param {object} p.store penyimpan Redux
 * @param {() => boolean} [p.bolehMenghapus] apakah tab ini masih pemilik sesi web tersimpan (diperiksa saat akun berakhir atau
 *   berganti; tab usang tidak boleh menghapus sesi mobile yang baru dibuat tab lain)
 * @param {() => number|string|null} [p.bacaUserTersimpan] pengguna di sesi web tersimpan
 * @param {(userId: number|string, milikTab: boolean) => void} [p.saatAkunMasuk] dipanggil saat akun web baru berlaku di tab ini
 * @param {(userId: number|string, milikTab: boolean) => void} [p.saatAkunBerakhir] dipanggil saat akun web tab ini berakhir
 *   atau berganti
 * @returns {() => void} pelepas
 */
export const pasangPemilikSesiMobile = ({ store, bolehMenghapus = () => true, bacaUserTersimpan, saatAkunMasuk, saatAkunBerakhir }) => {
  if (bacaUserTersimpan) {
    userTersimpan = () => {
      try {
        return bacaUserTersimpan() ?? null;
      } catch {
        return null;
      }
    };
  }
  let sebelumnya = idSesiWeb(store.getState().user);
  aturPemilikSesiMobile(sebelumnya);
  if (sebelumnya !== null) saatAkunMasuk?.(sebelumnya, bolehMenghapus());
  return store.subscribe(() => {
    const kini = idSesiWeb(store.getState().user);
    if (kini === sebelumnya) return;
    const lama = sebelumnya;
    sebelumnya = kini;
    // Keluar, keluar paksa, kedaluwarsa, atau ganti akun tanpa muat ulang.
    if (lama !== null) {
      const milikTab = bolehMenghapus();
      if (milikTab) hapusSesiMobileMilik(lama);
      saatAkunBerakhir?.(lama, milikTab);
    }
    aturPemilikSesiMobile(kini);
    if (kini !== null) saatAkunMasuk?.(kini, bolehMenghapus());
  });
};

// Tab lain (login/logout di tab lain) ikut memperbarui tampilan.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (e) => {
    if (e.key === KUNCI_SESI_MOBILE || e.key === null) {
      diMemori = undefined;
      kabari();
    }
  });
}

const langgan = (fn) => {
  pendengar.add(fn);
  return () => pendengar.delete(fn);
};

const sedangMenyiapkan = () => menyiapkan;

/**
 * Keadaan sesi pemantauan untuk komponen:
 * `{ status: 'aktif' | 'menyiapkan' | 'gagal' | 'kosong' | 'habis', userId, token, pesan, timeZone }`.
 */
export const useSesiMobile = () => {
  const sesi = useSyncExternalStore(langgan, ambilSesiMobile, () => null);
  const sedang = useSyncExternalStore(langgan, sedangMenyiapkan, () => false);
  const userId = useSyncExternalStore(langgan, pemilikSesiMobile, () => null);
  const dasar = { userId, token: null, timeZone: sesi?.sekolahTimezone || 'Asia/Jakarta' };
  if (sesi?.accessToken) {
    const berlaku = tokenBerlaku(sesi.accessToken);
    return { ...dasar, status: berlaku ? 'aktif' : 'habis', token: berlaku ? sesi.accessToken : null };
  }
  if (sedang) return { ...dasar, status: 'menyiapkan' };
  if (sesi?.gagal) return { ...dasar, status: 'gagal', pesan: sesi.gagal };
  return { ...dasar, status: 'kosong' };
};
