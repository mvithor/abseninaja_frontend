import PropTypes from 'prop-types';
import { Box, IconButton, Typography } from '@mui/material';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { geserBulan, labelBulan } from '../agenda-akademik/aturanAgenda';

// Pemilih bulan berupa tombol sebelumnya dan berikutnya (sentuhan 44 px). Bulan mendatang tidak ditawarkan.
const PemilihBulan = ({ bulan, bulanMaks, onUbah }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
    <IconButton
      aria-label="Bulan sebelumnya"
      onClick={() => onUbah(geserBulan(bulan, -1))}
      sx={{ width: 44, height: 44, border: '1px solid', borderColor: 'grey.300', borderRadius: '8px' }}
    >
      <IconChevronLeft size={20} aria-hidden="true" />
    </IconButton>
    <Typography variant="h6" component="h2" aria-live="polite" sx={{ textAlign: 'center', fontWeight: 600 }}>
      {labelBulan(bulan)}
    </Typography>
    <IconButton
      aria-label="Bulan berikutnya"
      disabled={bulan >= bulanMaks}
      onClick={() => onUbah(geserBulan(bulan, 1))}
      sx={{ width: 44, height: 44, border: '1px solid', borderColor: 'grey.300', borderRadius: '8px' }}
    >
      <IconChevronRight size={20} aria-hidden="true" />
    </IconButton>
  </Box>
);

PemilihBulan.propTypes = {
  bulan: PropTypes.string.isRequired,
  bulanMaks: PropTypes.string.isRequired,
  onUbah: PropTypes.func.isRequired,
};

export default PemilihBulan;
