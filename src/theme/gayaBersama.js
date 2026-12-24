// Aturan rupa yang berlaku di semua dashboard, dipakai tema dasar (dan tema desain yang mewarisinya).
import TablePaginationActions from '../components/table-pagination-actions/TablePaginationActions.jsx';
import { LABEL_BARIS_PER_HALAMAN, labelBarisTampil } from './labelPaginasi.js';

const PONSEL = '@media (max-width:720px)';

export const gayaPaginasi = () => ({
  MuiTablePagination: {
    defaultProps: {
      labelRowsPerPage: LABEL_BARIS_PER_HALAMAN,
      labelDisplayedRows: labelBarisTampil,
      ActionsComponent: TablePaginationActions,
    },
    styleOverrides: {
      toolbar: {
        flexWrap: 'wrap', rowGap: 8, paddingLeft: 16, paddingRight: 8,
        [PONSEL]: { justifyContent: 'center', paddingLeft: 8 },
      },
      spacer: { display: 'none' },
      selectLabel: { margin: 0, marginRight: 8, [PONSEL]: { display: 'none' } },
      input: { marginRight: 0, marginLeft: 0 },
      displayedRows: {
        margin: 0, marginLeft: 'auto', fontVariantNumeric: 'tabular-nums', [PONSEL]: { marginLeft: 0 },
      },
    },
  },
});

/** Fokus isian teks dan pencarian: satu garis 1px warna utama menggantikan garis tepi, tanpa cincin kedua. */
export const gayaFokusIsian = (warna) => ({
  '&.Mui-focused': { boxShadow: 'none' },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: warna, borderWidth: 1 },
});
