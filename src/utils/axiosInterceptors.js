import { adalahGalat401Bisnis } from './galatSesi.js';
import { isPublicAuthRequest } from './endpointPublik.js';

// Logout butuh token, tapi 401-nya tidak boleh memicu pengalihan sendiri:
// useLogout sudah membersihkan sesi lokal dan berpindah ke /login.
export const isLogoutRequest = (url) => Boolean(url?.includes('/api/v1/logout'));

export const buatRequestInterceptor = ({ getAccessToken, isTokenExpired, forceLogout }) =>
  (config) => {
    if (isPublicAuthRequest(config.url)) {
      return config;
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

export const buatResponseErrorInterceptor = ({ forceLogout, logError = console.error }) =>
  (error) => {
    const isPublicAuthCall = isPublicAuthRequest(error.config?.url);

    // 401 dari server berarti sesi tidak berlaku (token tidak valid, kedaluwarsa, atau dicabut).
    // 503 (Redis bermasalah) dan 403 (tidak punya izin) sengaja TIDAK mengeluarkan pengguna.
    // 401 bisnis (mis. sandi lama salah di form ganti sandi) bukan akhir sesi: pesannya tampil di form.
    if (
      error.response?.status === 401 &&
      !isPublicAuthCall &&
      !isLogoutRequest(error.config?.url) &&
      !adalahGalat401Bisnis(error)
    ) {
      forceLogout();
    }

    logError('Response Error:', error.message);
    return Promise.reject(error);
  };
