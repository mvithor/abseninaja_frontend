import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import { IconInfoCircle } from '@tabler/icons-react';
import { TEKS_PEMANTAUAN } from './aturanPresensi';

// Teks baku di layar pegawai dan layar kepala sekolah. `teks` mengganti teks baku (layar admin memakai keterangannya).
const CatatanPemantauan = ({ teks = TEKS_PEMANTAUAN, sx }) => (
  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, color: 'text.secondary', ...sx }}>
    <IconInfoCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
    <Typography variant="body2" color="text.secondary">{teks}</Typography>
  </Box>
);

CatatanPemantauan.propTypes = {
  teks: PropTypes.string,
  sx: PropTypes.object,
};

export default CatatanPemantauan;
