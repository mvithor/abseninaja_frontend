import { idIDGrid } from '@mui/x-data-grid/locales';

// Teks DataGrid (paginasi, toolbar, overlay) berbahasa Indonesia untuk rekap absensi global.
// Dasarnya locale idID bawaan MUI X; dua teksnya dikoreksi karena salah ketik atau masih Inggris
// ("Tidak ad abaris", "Kelola columns").
export const LOCALE_TEKS_DATAGRID = {
  ...idIDGrid,
  noRowsLabel: 'Tidak ada baris',
  noColumnsOverlayManageColumns: 'Kelola kolom',
};
