import PropTypes from 'prop-types';
import { Alert, Box, Button, Typography } from '@mui/material';
import { IconRefresh } from '@tabler/icons-react';

/**
 * Panel menetap untuk kunci hasil belum pasti (`useKunciHasilTidakPasti` di `src/utils/hasilTidakPasti.js`).
 * Tidak dapat ditutup: selama kunci terpasang, panel dan tombol muat ulang selalu tampil, juga sesudah
 * dialog ditutup lalu dibuka ulang untuk sasaran yang sama. Kirim ulang baru terbuka sesudah muat
 * ulang sungguhan berhasil (kunci dilepas oleh penyimpan, bukan oleh panel ini).
 */
export default function PanelHasilTidakPasti({
  entri,
  labelDaftar = 'daftar',
  onMuatUlang,
  dinonaktifkan = false,
  children,
  sx,
}) {
  if (!entri) return null;
  const sedangMuatUlang = Boolean(entri.sedangMuatUlang);

  return (
    <Alert severity="warning" sx={{ textAlign: 'left', ...sx }} role="alert">
      <Typography variant="body2">{entri.pesan}</Typography>
      {children ? <Box sx={{ mt: 1 }}>{children}</Box> : null}
      <Typography variant="caption" display="block" sx={{ mt: 1 }}>
        {`Kirim ulang dikunci sampai ${labelDaftar} berhasil dimuat ulang, agar perubahan tidak terkirim dua kali.`}
      </Typography>
      {entri.galatMuatUlang ? (
        <Typography variant="caption" color="error" display="block" sx={{ mt: 0.5 }}>
          {entri.galatMuatUlang}
        </Typography>
      ) : null}
      <Box sx={{ mt: 1 }}>
        <Button
          type="button"
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<IconRefresh size={15} />}
          onClick={onMuatUlang}
          disabled={dinonaktifkan || sedangMuatUlang}
        >
          {sedangMuatUlang ? 'Memuat Ulang...' : 'Muat Ulang Data'}
        </Button>
      </Box>
    </Alert>
  );
}

PanelHasilTidakPasti.propTypes = {
  entri: PropTypes.shape({
    pesan: PropTypes.string,
    sedangMuatUlang: PropTypes.bool,
    galatMuatUlang: PropTypes.string,
  }),
  labelDaftar: PropTypes.string,
  onMuatUlang: PropTypes.func.isRequired,
  dinonaktifkan: PropTypes.bool,
  children: PropTypes.node,
  sx: PropTypes.object,
};
