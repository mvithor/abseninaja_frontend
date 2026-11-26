// Daftar endpoint autentikasi publik yang dipanggil tanpa sesi aktif
// (tanpa mengirim Bearer token dan tanpa memicu forceLogout bila 401/token lama).
export const PUBLIC_AUTH_ENDPOINTS = [
  '/api/v1/login',
  '/api/v1/auth/ganti-sandi-awal',
  '/api/v1/aktivasi',
];

const dekodeAman = (nilai) => {
  try {
    return decodeURIComponent(nilai);
  } catch {
    return null;
  }
};

const adalahSegmenTitik = (segmen) => {
  if (segmen === '.' || segmen === '..') return true;
  let sekarang = segmen;
  for (let i = 0; i < 3; i += 1) {
    const terdekode = dekodeAman(sekarang);
    if (terdekode === null) return true;
    if (terdekode === '.' || terdekode === '..') return true;
    if (/[\\/]/.test(terdekode)) {
      if (terdekode.split(/[\\/]/).some((bagian) => bagian === '.' || bagian === '..')) {
        return true;
      }
    }
    if (terdekode === sekarang) break;
    sekarang = terdekode;
  }
  return false;
};

// Mendeteksi segmen path `.` atau `..` baik mentah maupun tersandi persen
// (mis. `%2e`, `%2E`, `%2e%2e`, `.%2e`, pengkodean ganda `%252e`, atau lewat `%2f`).
export const mengandungSegmenTitik = (pathname) => {
  if (typeof pathname !== 'string') return false;
  return pathname
    .split(/[\\/]/)
    .some((bagian) => bagian.length > 0 && adalahSegmenTitik(bagian));
};

const ambilDaftarPathname = (url) => {
  if (typeof url !== 'string') return null;
  const bersih = url.trim();
  if (!bersih) return null;

  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(bersih)) {
    let parsed;
    try {
      parsed = new URL(bersih);
    } catch {
      return null;
    }
    const tanpaSkema = bersih.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//, '');
    const sebelumQuery = tanpaSkema.split(/[?#]/, 1)[0];
    const idxSlash = sebelumQuery.indexOf('/');
    const mentah = idxSlash === -1 ? '/' : sebelumQuery.slice(idxSlash);
    return { mentah, ternormalisasi: parsed.pathname };
  }

  const path = bersih.split(/[?#]/, 1)[0];
  const penuh = path.startsWith('/') ? path : `/${path}`;
  return { mentah: penuh, ternormalisasi: penuh };
};

// Mencocokkan pathname secara tepat atau berdasarkan batas segmen (`/`),
// menolak pathname yang mengandung segmen `.` atau `..` (termasuk bentuk `%2e`),
// sehingga endpoint lain atau traversal path tidak pernah dianggap publik.
export const isPublicAuthRequest = (url) => {
  const hasil = ambilDaftarPathname(url);
  if (!hasil) return false;
  if (mengandungSegmenTitik(hasil.mentah) || mengandungSegmenTitik(hasil.ternormalisasi)) {
    return false;
  }
  const pathname = hasil.ternormalisasi;
  return PUBLIC_AUTH_ENDPOINTS.some(
    (endpoint) => pathname === endpoint || pathname.startsWith(`${endpoint}/`),
  );
};
