// Alamat layar dan nama kunci yang dipakai lebih dari satu halaman.
export const URL_AGENDA = '/dashboard/admin-sekolah/agenda-akademik';
export const URL_HARI = '/dashboard/admin-sekolah/hari';
export const URL_LIBUR_NASIONAL = '/dashboard/super-admin/libur-nasional';

// Kunci hasil belum pasti: formulir dan daftar memakai nama yang sama, sehingga panelnya muncul di daftar.
export const namaKunciAgenda = (userId) => `agenda-akademik:${userId}`;
export const namaKunciLibur = (userId) => `libur-nasional:${userId}`;
