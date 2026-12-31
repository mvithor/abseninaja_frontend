/**
 * Gaya `Alert` galat daftar Arsip yang membawa tombol aksi.
 * Di layar sempit tombol turun ke baris sendiri agar pesan tetap selebar penuh;
 * pesan memakai pola bungkus `minWidth: 0` + `overflowWrap: 'anywhere'` yang sama dengan DialogPerangkat.
 */
export const GAYA_GALAT_DAFTAR = {
  flexWrap: { xs: 'wrap', sm: 'nowrap' },
  '& .MuiAlert-message': { flex: '1 1 0', minWidth: 0, overflowWrap: 'anywhere' },
  '& .MuiAlert-action': {
    flexBasis: { xs: '100%', sm: 'auto' },
    justifyContent: 'flex-end',
    pt: { xs: 0, sm: 0.5 },
    pl: { xs: 0, sm: 2 },
  },
};
