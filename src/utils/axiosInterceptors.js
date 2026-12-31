import { adalahGalat401Bisnis } from './galatSesi.js';
import { isPublicAuthRequest } from './endpointPublik.js';
import { logDev } from './konsolDev.js';

// Logout butuh token, tapi 401-nya tidak boleh memicu pengalihan sendiri:
// useLogout sudah membersihkan sesi lokal dan berpindah ke /login.
export const isLogoutRequest = (url) => Boolean(
  url?.includes('/api/v1/logout') || url?.includes('/api/v1/presensi-pegawai/logout'),
);

const ambilHeaderAuthorization = (headers) => {
  if (!headers) return null;
  let nilai;
  if (typeof headers.get === 'function') {
    nilai = headers.get('Authorization');
  } else if (typeof headers === 'object') {
    nilai =
      headers.Authorization ??
      headers.authorization ??
      Object.entries(headers).find(([kunci]) => kunci.toLowerCase() === 'authorization')?.[1];
  }
  return typeof nilai === 'string' && nilai.trim().length > 0 ? nilai : null;
};

export const buatRequestInterceptor = ({ getAccessToken, isTokenExpired, forceLogout }) =>
  (config) => {
    if (isPublicAuthRequest(config.url)) {
      return config;
    }

    // Permintaan yang terikat pada sesi pembuatnya (unggahan) diperiksa di sini: tidak ada giliran asinkron
    // antara pemeriksaan ini dan penempelan token, jadi token akun lain tidak pernah menempel padanya.
    if (config.sesiMasihSama?.() === false) {
      return Promise.reject(Object.assign(new Error('Sesi berganti sebelum permintaan dikirim.'), {
        code: 'ERR_CANCELED',
        tanpaKirim: true,
      }));
    }

    const token = getAccessToken();

    if (token) {
      // Token kedaluwarsa atau tidak terbaca: jangan dikirim ke server
      if (isTokenExpired(token)) {
        forceLogout();
        return Promise.reject(new Error('Token expired'));
      }

      config.headers['Authorization'] = `Bearer ${token}`;
    }

    return config;
  };

export const buatResponseErrorInterceptor = ({
  forceLogout,
  getAccessToken,
  logError = logDev.error,
}) =>
  (error) => {
    const isPublicAuthCall = isPublicAuthRequest(error.config?.url);

    // 401 dari server berarti sesi tidak berlaku (token tidak valid, kedaluwarsa, atau dicabut).
    // 503 (Redis bermasalah) dan 403 (tidak punya izin) sengaja TIDAK mengeluarkan pengguna.
    // 401 bisnis (mis. sandi lama salah di form ganti sandi) bukan akhir sesi: pesannya tampil di form.
    // Bila permintaan membawa Authorization, 401 hanya mengakhiri sesi jika tokennya masih sama
    // dengan token aktif saat ini; 401 terlambat dari sesi lama tidak boleh menendang akun baru.
    if (
      error.response?.status === 401 &&
      !isPublicAuthCall &&
      !isLogoutRequest(error.config?.url) &&
      !adalahGalat401Bisnis(error)
    ) {
      const authHeader = ambilHeaderAuthorization(error.config?.headers);
      if (authHeader) {
        const tokenAktif = typeof getAccessToken === 'function' ? getAccessToken() : null;
        if (tokenAktif && authHeader === `Bearer ${tokenAktif}`) {
          forceLogout();
        }
      } else {
        forceLogout();
      }
    }

    logError('Response Error:', error.message);
    return Promise.reject(error);
  };
