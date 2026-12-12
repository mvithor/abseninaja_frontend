import PropTypes from 'prop-types';
import { Box, IconButton, Typography } from '@mui/material';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { geserBulan, NAMA_BULAN } from 'src/components/wali-mobile/mobileConfig';

// Navigasi bulan sebelumnya/berikutnya. Tidak bisa melewati bulan berjalan (data masa depan tidak ada).
const NavigasiBulan = ({ nilai, onUbah, maks }) => {
  const bisaMaju = nilai.year * 12 + nilai.month < maks.year * 12 + maks.month;
  const tombol = (theme) => ({ width: 44, height: 44, bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : '#fff', boxShadow: theme.palette.mode === 'dark' ? 'none' : '0 4px 12px rgba(76,84,180,0.12)', '&:hover': { bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.14)' : '#fff' } });
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <IconButton aria-label="Bulan sebelumnya" onClick={() => onUbah(geserBulan(nilai, -1))} sx={tombol}>
        <IconChevronLeft size={20} />
      </IconButton>
      <Typography aria-live="polite" sx={{ minWidth: 140, textAlign: 'center', fontWeight: 700, fontSize: 15.5 }}>
        {NAMA_BULAN[nilai.month - 1]} {nilai.year}
      </Typography>
      <IconButton aria-label="Bulan berikutnya" disabled={!bisaMaju} onClick={() => onUbah(geserBulan(nilai, 1))} sx={tombol}>
        <IconChevronRight size={20} />
      </IconButton>
    </Box>
  );
};

NavigasiBulan.propTypes = {
  nilai: PropTypes.shape({ year: PropTypes.number, month: PropTypes.number }).isRequired,
  onUbah: PropTypes.func.isRequired,
  maks: PropTypes.shape({ year: PropTypes.number, month: PropTypes.number }).isRequired,
};

export default NavigasiBulan;
