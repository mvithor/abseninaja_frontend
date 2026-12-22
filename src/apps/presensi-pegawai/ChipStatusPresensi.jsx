import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { LABEL_TANPA_PULANG, labelStatusBaris, tokenChipStatus } from './aturanPresensi';

// Chip status kehadiran: latar tipis, tepi warna utama, teks gelap. Warna hanya dari token tema yang sudah ada
// (success, warning, info, grey). Teks selalu menyebut statusnya, jadi warna bukan satu-satunya penanda.
// `tanpaPulang` menambah penanda di samping chip status; `tanpaKeterangan` hanya mengganti teks "Belum presensi".
const Chip = ({ token, sx, children }) => (
  <Box
    component="span"
    sx={{
      display: 'inline-flex',
      alignItems: 'center',
      px: 1.25,
      minHeight: 28,
      borderRadius: '8px',
      border: '1px solid',
      borderColor: token.tepi,
      bgcolor: token.latar,
      color: token.teks,
      fontSize: '0.8125rem',
      fontWeight: 600,
      lineHeight: 1.2,
      whiteSpace: 'nowrap',
      ...sx,
    }}
  >
    {children}
  </Box>
);
Chip.propTypes = { token: PropTypes.object.isRequired, sx: PropTypes.object, children: PropTypes.node };

const ChipStatusPresensi = ({ status, tanpaKeterangan = false, tanpaPulang = false, sx }) => {
  const label = labelStatusBaris({ status, tanpa_keterangan: tanpaKeterangan });
  if (!status || !label) return null;
  const chip = <Chip token={tokenChipStatus(status)} sx={sx}>{label}</Chip>;
  if (!tanpaPulang) return chip;
  return (
    <Box component="span" sx={{ display: 'inline-flex', flexWrap: 'wrap', gap: 1 }}>
      {chip}
      <Chip token={tokenChipStatus('TERLAMBAT')} sx={sx}>{LABEL_TANPA_PULANG}</Chip>
    </Box>
  );
};

ChipStatusPresensi.propTypes = {
  status: PropTypes.string,
  tanpaKeterangan: PropTypes.bool,
  tanpaPulang: PropTypes.bool,
  sx: PropTypes.object,
};

export default ChipStatusPresensi;
