// Parameter dan pemberitahuan daftar pengaduan Guru BK (GET {BK_API}/pengaduan).
// Kontrak server: `limit` berupa angka 1..1000; string kosong atau lebih dari 1000 ditolak (400); tanpa `limit`
// server memakai bawaan 50 baris. Jadi pilihan "Semua" tidak boleh mengosongkan `limit`: ia meminta batas maksimum.

export const LIMIT_MAKS_PENGADUAN = 1000;
export const PILIHAN_SEMUA_PENGADUAN = -1;

const BARIS_BAWAAN = 10;

/** Banyak baris per permintaan: angka bulat 1..LIMIT_MAKS_PENGADUAN, tidak pernah kosong. */
export const limitDaftarPengaduan = (rowsPerPage) => {
  if (rowsPerPage === PILIHAN_SEMUA_PENGADUAN) return LIMIT_MAKS_PENGADUAN;
  const n = Math.trunc(Number(rowsPerPage));
  if (!Number.isFinite(n) || n < 1) return BARIS_BAWAAN;
  return Math.min(n, LIMIT_MAKS_PENGADUAN);
};

/**
 * Parameter permintaan daftar. Saringan kosong dihilangkan (undefined), bukan dikirim sebagai string kosong.
 * "Semua" (-1) selalu halaman 1 dengan limit maksimum; pilihan lain memakai halaman `page + 1` (page berbasis 0).
 */
export const paramsDaftarPengaduan = ({ kelompok, ditugaskan, kategori, urgensi, search, page, rowsPerPage }) => ({
  kelompok,
  ditugaskan: ditugaskan || undefined,
  kategori: kategori || undefined,
  urgensi: urgensi || undefined,
  q: search || undefined,
  page: rowsPerPage === PILIHAN_SEMUA_PENGADUAN ? 1 : Math.max(0, Number(page) || 0) + 1,
  limit: limitDaftarPengaduan(rowsPerPage),
});

/** True bila pilihan "Semua" belum memuat seluruh pengaduan yang lolos saringan (total server melebihi baris diterima). */
export const daftarPengaduanTerpotong = ({ rowsPerPage, total, diterima }) =>
  rowsPerPage === PILIHAN_SEMUA_PENGADUAN && Number(total) > Number(diterima);

const angka = (n) => Number(n).toLocaleString('id-ID');

/** Satu kalimat pemberitahuan pemotongan, atau null bila daftar lengkap. */
export const pesanDaftarPengaduanTerpotong = ({ rowsPerPage, total, diterima }) =>
  daftarPengaduanTerpotong({ rowsPerPage, total, diterima })
    ? `Menampilkan ${angka(diterima)} dari ${angka(total)} pengaduan. Persempit dengan saringan di atas.`
    : null;

/**
 * `count` untuk TablePagination. Pada "Semua" jumlahnya dibatasi ke baris yang diterima supaya label "1-N dari N"
 * jujur dan tombol halaman berikutnya tidak menyala ke halaman kosong (halaman 2 tidak diminta pada mode ini).
 */
export const jumlahPaginasiPengaduan = ({ rowsPerPage, total, diterima }) =>
  rowsPerPage === PILIHAN_SEMUA_PENGADUAN ? Math.min(Number(total) || 0, Number(diterima) || 0) : Number(total) || 0;
