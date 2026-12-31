import PropTypes from 'prop-types';
import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material';
import { IconRefresh } from '@tabler/icons-react';
import KartuPresensi from './KartuPresensi';
import useSisaTenggatPresensi from './useSisaTenggatPresensi';

/** Keadaan memuat: teks dan indikator, diumumkan sopan ke pembaca layar. */
export const PanelMemuat = ({ teks = 'Memuat data...' }) => (
  <KartuPresensi component="div" role="status" aria-live="polite" sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
    <CircularProgress size={22} aria-hidden="true" />
    <Typography variant="body2">{teks}</Typography>
  </KartuPresensi>
);
PanelMemuat.propTypes = { teks: PropTypes.string };

/**
 * Keadaan galat satu kueri baca. `galat` membawa keterangan dari `bacaGalat` (pesanPengguna, fiturMati,
 * perluMasukUlang, cakupanTenggat). Fitur belum menyala tampil sebagai keadaan sendiri dengan teks server di bawahnya.
 * Sesudah 429, "Coba lagi" terkunci sampai tenggat `Retry-After` cakupan bacanya habis (dibagi lintas halaman yang
 * berbagi jatah baca) dan menampilkan hitung mundur.
 */
export const PanelGalat = ({
  galat, judulFiturMati, onUlang, mengulang = false, onMasukUlang,
}) => {
  const sisaTenggat = useSisaTenggatPresensi(galat?.cakupanTenggat);
  const tertahan = sisaTenggat > 0;
  if (galat?.fiturMati) {
    return (
      <KartuPresensi component="div" role="status">
        <Typography variant="h6" sx={{ mb: 0.5 }}>{judulFiturMati}</Typography>
        <Typography variant="body2" color="text.secondary">{galat.pesanPengguna}</Typography>
      </KartuPresensi>
    );
  }
  return (
    <Alert
      severity="error"
      role="alert"
      sx={{ alignItems: 'center' }}
      action={galat?.perluMasukUlang ? (
        // Tanpa penangan, tombol mati tidak ditampilkan (tombol aktif yang tidak berbuat apa-apa menyesatkan).
        onMasukUlang ? <Button color="inherit" size="small" onClick={onMasukUlang} sx={{ minHeight: 44 }}>Masuk kembali</Button> : null
      ) : (
        <Button
          color="inherit"
          size="small"
          onClick={onUlang}
          disabled={mengulang || tertahan}
          startIcon={<IconRefresh size={16} aria-hidden="true" />}
          sx={{ minHeight: 44 }}
        >
          {tertahan ? `Coba lagi dalam ${sisaTenggat} detik` : 'Coba lagi'}
        </Button>
      )}
    >
      <Box>{galat?.pesanPengguna ?? 'Data belum dapat dimuat. Periksa koneksi lalu coba lagi.'}</Box>
    </Alert>
  );
};
PanelGalat.propTypes = {
  galat: PropTypes.object,
  judulFiturMati: PropTypes.string.isRequired,
  onUlang: PropTypes.func,
  mengulang: PropTypes.bool,
  onMasukUlang: PropTypes.func,
};
