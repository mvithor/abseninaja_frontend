// Gaya peringatan fitur ini. Warna bawaan tema untuk peringatan (`warning.main` di atas `warning.light`) tidak
// mencapai kontras 4,5:1 pada mode terang, jadi teks dan tombol memakai warna teks tema. Warna ikon tidak disentuh.

export const SX_PERINGATAN = {
  '& .MuiAlert-message, & .MuiAlert-action': { color: 'text.primary' },
};

/** Panel bersama membawa teks galat berwarna sendiri; di sini seluruh teksnya diseragamkan dan galat ditebalkan. */
export const SX_PANEL_HASIL_TIDAK_PASTI = {
  ...SX_PERINGATAN,
  '& .MuiAlert-message .MuiTypography-root': { color: 'text.primary' },
  '& .MuiTypography-caption ~ .MuiTypography-caption': { fontWeight: 700 },
};

/** Tombol utama di dalam peringatan: warna teks dan latar tema dibalik, terbaca pada mode terang maupun gelap. */
export const SX_TOMBOL_UTAMA = {
  color: 'background.paper',
  backgroundColor: 'text.primary',
  '&:hover': { color: 'background.paper', backgroundColor: 'text.primary', textDecoration: 'underline' },
};

/** Bahaya yang harus menonjol di dalam peringatan: kotak bertepi merah, teksnya tetap warna teks tema. */
export const SX_BAHAYA = {
  mt: 1,
  p: 1,
  border: '2px solid',
  borderColor: 'error.main',
  borderRadius: 1,
  backgroundColor: 'error.light',
  color: 'text.primary',
};
