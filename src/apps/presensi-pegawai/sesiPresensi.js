// Sesi terbatas presensi (operasional.MD backend 38.1): token staf non-guru membawa klaim `aksesPresensiWeb: "SAJA"`.
// Router lain menjawab `403 SESI_PRESENSI_SAJA`, termasuk /api/v1/konteks, /api/v1/logout, ganti sandi, dan kotak
// masuk notifikasi. Tata letak karena itu memakai jalur kembar di bawah /api/v1/presensi-pegawai dan tidak memanggil
// rute lain. Fungsi murni: dapat diuji tanpa DOM.
import { jwtDecode } from 'jwt-decode';

export const AKSES_SAJA = 'SAJA';
export const JALUR_PRESENSI = '/api/v1/presensi-pegawai';
const JALUR_KONTEKS_BIASA = '/api/v1/konteks';
const JALUR_LOGOUT_BIASA = '/api/v1/logout';

/** Nilai klaim `aksesPresensiWeb` ('SAJA', 'TAMBAHAN', atau null). Token tidak terbaca menjadi null. */
export function klaimAksesPresensi(accessToken) {
  if (!accessToken || typeof accessToken !== 'string') return null;
  try {
    const klaim = jwtDecode(accessToken)?.aksesPresensiWeb;
    return typeof klaim === 'string' ? klaim : null;
  } catch {
    return null;
  }
}

export const sesiPresensiSaja = (accessToken) => klaimAksesPresensi(accessToken) === AKSES_SAJA;

export const jalurLogout = (accessToken) => (
  sesiPresensiSaja(accessToken) ? `${JALUR_PRESENSI}/logout` : JALUR_LOGOUT_BIASA
);
export const jalurKonteks = (accessToken) => (
  sesiPresensiSaja(accessToken) ? `${JALUR_PRESENSI}/konteks` : JALUR_KONTEKS_BIASA
);

/** Apakah `url` (relatif atau mutlak) berada di bawah /api/v1/presensi-pegawai. */
export function adalahJalurPresensi(url) {
  if (typeof url !== 'string') return false;
  let jalur = url.trim();
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(jalur)) {
    try { jalur = new URL(jalur).pathname; } catch { return false; }
  }
  jalur = jalur.split(/[?#]/)[0];
  return jalur === JALUR_PRESENSI || jalur.startsWith(`${JALUR_PRESENSI}/`);
}
