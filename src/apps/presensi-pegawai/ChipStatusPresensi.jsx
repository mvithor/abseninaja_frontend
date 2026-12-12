import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { labelStatus, warnaStatus } from './aturanPresensi';

// Chip status kehadiran: latar tipis, tepi warna utama, teks gelap. Warna hanya dari token tema yang sudah ada
// (success, warning, info, grey). Teks selalu menyebut statusnya, jadi warna bukan satu-satunya penanda.
const ChipStatusPresensi = ({ status, sx }) => {
  const label = labelStatus(status);
  if (!label) return null;
  const warna = warnaStatus(status);
  const abu = warna === 'grey';
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        px: 1.25,
        minHeight: 28,
        borderRadius: '8px',
        border: '1px solid',
        borderColor: abu ? 'grey.400' : `${warna}.main`,
        bgcolor: abu ? 'grey.100' : `${warna}.light`,
        color: 'text.primary',
        fontSize: '0.8125rem',
        fontWeight: 600,
        lineHeight: 1.2,
        whiteSpace: 'nowrap',
        ...sx,
      }}
    >
      {label}
    </Box>
  );
};

ChipStatusPresensi.propTypes = {
  status: PropTypes.string,
  sx: PropTypes.object,
};

export default ChipStatusPresensi;
