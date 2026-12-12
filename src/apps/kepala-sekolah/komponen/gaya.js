// Gaya bersama dashboard kepala sekolah: putih, garis 1 px abu tipis, tanpa bayangan, radius 8 px.
export const GAYA_KARTU = Object.freeze({
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: '8px',
  bgcolor: 'background.paper',
  boxShadow: 'none',
  p: { xs: 2, sm: 2.5 },
  minWidth: 0,
});

/** Teks hanya untuk pembaca layar (tabel data grafik). */
export const HANYA_PEMBACA_LAYAR = Object.freeze({
  border: 0,
  clip: 'rect(0 0 0 0)',
  height: '1px',
  margin: '-1px',
  overflow: 'hidden',
  padding: 0,
  position: 'absolute',
  whiteSpace: 'nowrap',
  width: '1px',
});
