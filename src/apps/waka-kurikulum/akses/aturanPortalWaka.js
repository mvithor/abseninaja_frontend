// Teks dan aturan pembungkus rute Waka (PortalWaka.jsx).
import { PORTAL_ADMIN, PORTAL_WAKA, aksesLayar } from '../../../portals/aksesLayar.js';
import { pakaiIsiDesain } from '../../../theme/admin/rute.js';

export const PESAN_BELUM_DIDUKUNG = 'Menu ini belum tersedia di server yang sedang dipakai.';
export const PESAN_GAGAL_MEMERIKSA = 'Ketersediaan menu belum dapat diperiksa.';

/** Halaman yang berdesain baru di portal admin juga berdesain baru di sini. */
export const berdesain = (jalur) => (
  pakaiIsiDesain(jalur.toLowerCase().replace(aksesLayar(PORTAL_WAKA).akar, aksesLayar(PORTAL_ADMIN).akar))
);
