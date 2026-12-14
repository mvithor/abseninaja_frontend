// Lingkup desain Admin Sekolah menurut rute. Tanpa impor, jadi aman dipakai uji node.

export const AKAR_ADMIN = '/dashboard/admin-sekolah';
export const RUTE_PENGUMUMAN = `${AKAR_ADMIN}/pengumuman`;

/**
 * Halaman yang ISINYA (huruf, latar kertas, kartu, tombol) sudah memakai desain baru, dicocokkan persis.
 * Halaman admin lain memakai gaya lama sampai jalurnya ditambahkan di sini. Kerangka (sidebar, bilah atas, drawer)
 * berlaku di semua halaman portal tanpa daftar ini.
 */
export const RUTE_ISI_DESAIN = Object.freeze([AKAR_ADMIN, RUTE_PENGUMUMAN]);

export const rapikanJalur = (jalur) => String(jalur ?? '').replace(/\/+$/, '') || '/';

/** Dua syarat sekaligus: rute portal Admin Sekolah DAN akun admin sekolah. Selain itu FullLayout memakai jalur lama. */
export const pakaiKerangkaAdmin = (jalur, peran) => {
  const rapi = rapikanJalur(jalur);
  return peran === 'admin sekolah' && (rapi === AKAR_ADMIN || rapi.startsWith(`${AKAR_ADMIN}/`));
};

export const pakaiIsiDesain = (jalur) => RUTE_ISI_DESAIN.includes(rapikanJalur(jalur));

/**
 * Kunci pemasangan halaman. Pencarian dapat membuka rincian A lalu rincian B pada rute yang sama; halaman edit
 * menyimpan isian di state lokal, jadi tanpa pasang ulang isian A sempat tampil di alamat B. Halaman lain berkunci
 * sama ('') sehingga perilakunya tidak berubah.
 */
export const kunciHalaman = (jalur) => {
  const rapi = rapikanJalur(jalur);
  return /\/(edit|detail)\/[^/]+$/.test(rapi) ? rapi : '';
};
