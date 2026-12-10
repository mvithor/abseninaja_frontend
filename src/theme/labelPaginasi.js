// Teks paginasi tabel MUI (TablePagination) dalam bahasa Indonesia. Dipasang satu kali lewat
// defaultProps `MuiTablePagination` di Components.jsx. Bawaan MUI berbahasa Inggris ("1–5 of 25" dan label baris per halaman).
export const LABEL_BARIS_PER_HALAMAN = 'Baris per halaman:';

export const labelBarisTampil = ({ from, to, count }) =>
  `${from}–${to} dari ${count !== -1 ? count : `lebih dari ${to}`}`;
