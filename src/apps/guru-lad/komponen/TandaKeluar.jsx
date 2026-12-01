import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { tanggalRingkas } from '../kehadiran/kehadiran';

/**
 * Tanda tertulis di bawah nama murid yang sudah keluar (`keluar_pada`, 28.6). Datanya tetap tersimpan dan tampil;
 * murid itu hanya tidak ikut ringkasan serta evaluasi.
 */
export default function TandaKeluar({ tanggal }) {
  if (!tanggal) return null;
  return (
    <Box
      component="span"
      sx={{
        display: 'block', fontSize: 12, fontWeight: 600, lineHeight: '16px', color: 'text.secondary', whiteSpace: 'nowrap',
      }}
    >
      {`Keluar ${tanggalRingkas(tanggal)}`}
    </Box>
  );
}

TandaKeluar.propTypes = { tanggal: PropTypes.string };
