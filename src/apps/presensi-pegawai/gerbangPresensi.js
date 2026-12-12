// Gerbang rute presensi: aturan murni. Dipakai GerbangFiturPresensi (admin, kepala, portal staf) dan
// GerbangGantiSandiAkun (sesi presensi terbatas). Tanpa DOM dan tanpa jaringan.
import { PORTALS, labelPortal, portalLainSelain } from '../../portals/registry.js';
import { PESAN_FITUR_MATI, PESAN_FITUR_MATI_ADMIN } from './aturanPresensi.js';

export const PORTAL_PRESENSI = 'presensi-pegawai';
export const JALUR_PORTAL_PRESENSI = '/dashboard/presensi-pegawai';

export const PENJELASAN_FITUR_MATI = 'Fitur ini belum dinyalakan untuk sekolah, jadi halaman tidak dibuka. '
  + 'Hubungi pengelola Absenin Aja bila presensi pegawai perlu dipakai.';

export const PENJELASAN_SESI_TERBATAS = 'Sesi presensi tidak dapat memuat ulang status fitur karena konteksnya terbatas. '
  + 'Masuk kembali untuk memperbarui status fitur dan persona.';
export const PESAN_STATUS_GAGAL = 'Status terbaru belum dapat dibaca. Periksa koneksi lalu coba lagi.';
export const PESAN_STATUS_TIDAK_PASTI = 'Status fitur belum dapat dipastikan. Coba lagi nanti atau masuk kembali.';
export const PESAN_STATUS_MASIH_MATI = 'Status sudah diperbarui. Fitur masih belum dinyalakan untuk sekolah.';

/** Penanda state rute pengalihan dari /akun/ganti-password; portal presensi menampilkan penjelasannya. */
export const INFO_SANDI_PRESENSI_SAJA = 'sandi-presensi-saja';
export const PENJELASAN_SANDI_PRESENSI_SAJA = 'Ganti password belum tersedia di sesi presensi. Sesi ini hanya untuk presensi pegawai, '
  + 'jadi password tidak dapat diganti dari sini.';

/** Judul panel fitur mati: admin sekolah memakai kalimat pengaturan, portal lain kalimat presensi. */
export const judulFiturMati = (portalAsal) => (portalAsal === 'admin-sekolah' ? PESAN_FITUR_MATI_ADMIN : PESAN_FITUR_MATI);

/**
 * Jalan kembali dari panel fitur mati. Admin dan kepala kembali ke dashboard portalnya. Staf di portal presensi
 * kembali ke portal lain yang masih dipegang (bila ada); staf yang hanya punya presensi tidak punya tujuan lain,
 * jadi hasilnya null dan layar menawarkan keluar. `labelPortal` memakai bentuk pendidikan ("Kepala Madrasah").
 */
export function tujuanKembaliGerbang(user, portalAsal) {
  const portal = portalAsal === PORTAL_PRESENSI
    ? portalLainSelain(user, PORTAL_PRESENSI)
    : PORTALS.find((p) => p.key === portalAsal && p.isAllowed(user));
  return portal ? { path: portal.path, label: `Kembali ke ${labelPortal(portal, user)}` } : null;
}
