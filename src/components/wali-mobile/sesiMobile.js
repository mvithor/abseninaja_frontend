import { useSyncExternalStore } from 'react';
import { jwtDecode } from 'jwt-decode';

// Sesi API mobile wali (PRD Frontend Mobile Wali §5.1, §7.1).
//
// Portal web wali login lewat `/api/v1/login`, sedangkan fitur pemantauan (kehadiran, jadwal, tugas, …) memakai
// `/api/v1/mobile/wali-siswa` yang punya login sendiri (`/api/v1/mobile/auth/login`, token 24 jam, tanpa refresh).
// Saat wali masuk di web, kami ikut login ke API mobile dengan kredensial yang sama lalu menyimpan tokennya di sini.
// Logout menjalankan localStorage.clear(), jadi sesi ini ikut terhapus.
//
// Bentuk tersimpan:
//   { accessToken, sekolahTimezone, email }  → sesi aktif
//   { gagal: 'pesan server', email }         → login mobile ditolak (mis. wali belum tertaut anak, PRD §8 no. 3)
const KUNCI = 'abseninaja_wali_mobile';

const pendengar = new Set();
let cache;

const baca = () => {
  try {
    return JSON.parse(globalThis.localStorage?.getItem(KUNCI) || 'null');
  } catch {
    return null;
  }
};

const tulis = (nilai) => {
  cache = nilai;
  try {
    if (nilai) globalThis.localStorage?.setItem(KUNCI, JSON.stringify(nilai));
    else globalThis.localStorage?.removeItem(KUNCI);
  } catch {
    // localStorage diblokir: sesi tetap hidup di memori sampai halaman dimuat ulang.
  }
  pendengar.forEach((fn) => fn());
};

const tokenBerlaku = (token) => {
  try {
    const { exp } = jwtDecode(token);
    return !exp || exp * 1000 > Date.now();
  } catch {
    return false;
  }
};

export const ambilSesiMobile = () => {
  if (cache === undefined) cache = baca();
  return cache;
};

/** Token yang masih berlaku, atau null. */
export const tokenMobile = () => {
  const s = ambilSesiMobile();
  return s?.accessToken && tokenBerlaku(s.accessToken) ? s.accessToken : null;
};

export const zonaSekolah = () => ambilSesiMobile()?.sekolahTimezone || 'Asia/Jakarta';

export const simpanSesiMobile = ({ accessToken, sekolahTimezone, email }) =>
  tulis({ accessToken, sekolahTimezone: sekolahTimezone || 'Asia/Jakarta', email: email || null });

export const tandaiLoginMobileGagal = (pesan, email) => tulis({ gagal: pesan || 'Login pemantauan gagal.', email: email || null });

export const hapusSesiMobile = () => tulis(null);

// Tab lain (login/logout di tab lain) ikut memperbarui tampilan.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (e) => {
    if (e.key === KUNCI || e.key === null) {
      cache = baca();
      pendengar.forEach((fn) => fn());
    }
  });
}

const langgan = (fn) => {
  pendengar.add(fn);
  return () => pendengar.delete(fn);
};

/**
 * Keadaan sesi pemantauan untuk komponen:
 * `{ status: 'aktif' | 'gagal' | 'kosong' | 'habis', token, pesan, timeZone }`.
 */
export const useSesiMobile = () => {
  const sesi = useSyncExternalStore(langgan, ambilSesiMobile, () => null);
  if (sesi?.accessToken) {
    const berlaku = tokenBerlaku(sesi.accessToken);
    return { status: berlaku ? 'aktif' : 'habis', token: berlaku ? sesi.accessToken : null, timeZone: sesi.sekolahTimezone || 'Asia/Jakarta' };
  }
  if (sesi?.gagal) return { status: 'gagal', token: null, pesan: sesi.gagal, timeZone: 'Asia/Jakarta' };
  return { status: 'kosong', token: null, timeZone: 'Asia/Jakarta' };
};
