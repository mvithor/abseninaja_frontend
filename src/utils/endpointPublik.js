// Daftar endpoint autentikasi publik yang dipanggil tanpa sesi aktif
// (tanpa mengirim Bearer token dan tanpa memicu forceLogout bila 401/token lama).
export const PUBLIC_AUTH_ENDPOINTS = [
  '/api/v1/login',
  '/api/v1/auth/ganti-sandi-awal',
  '/api/v1/aktivasi',
];

const ambilPathname = (url) => {
  if (typeof url !== 'string') return '';
  const bersih = url.trim();
  if (!bersih) return '';

  let path = bersih;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(bersih)) {
    try {
      path = new URL(bersih).pathname;
    } catch {
      return '';
    }
  } else {
    path = bersih.split(/[?#]/, 1)[0];
  }

  return path.startsWith('/') ? path : `/${path}`;
};

// Mencocokkan pathname secara tepat atau berdasarkan batas segmen (`/`),
// sehingga endpoint lain yang sekadar mengandung substring tidak ikut publik.
export const isPublicAuthRequest = (url) => {
  const pathname = ambilPathname(url);
  if (!pathname) return false;
  return PUBLIC_AUTH_ENDPOINTS.some(
    (endpoint) => pathname === endpoint || pathname.startsWith(`${endpoint}/`),
  );
};
