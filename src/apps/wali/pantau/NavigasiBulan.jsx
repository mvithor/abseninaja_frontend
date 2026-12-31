import PropTypes from 'prop-types';
import { Box, IconButton, Typography } from '@mui/material';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { geserBulan, NAMA_BULAN } from 'src/components/wali-mobile/mobileConfig';
import { HURUF_JUDUL, warnaDesain } from './warna';

// Navigasi bulan sebelumnya/berikutnya. Tidak bisa melewati bulan berjalan (data masa depan tidak ada).
const NavigasiBulan = ({ nilai, onUbah, maks }) => {
  const bisaMaju = nilai.year * 12 + nilai.month < maks.year * 12 + maks.month;
  const tombol = (theme) => {
    const w = warnaDesain(theme);
    return {
      width: 44, height: 44, borderRadius: '12px', border: `1px solid ${w.garis}`, bgcolor: w.kertas, color: w.teksKuat,
      '&:hover': { bgcolor: w.kabut }, '&.Mui-disabled': { opacity: 0.4 },
    };
  };
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: '4px', width: { xs: '100%', sm: 'auto' }, justifyContent: 'space-between' }}>
      <IconButton aria-label="Bulan sebelumnya" onClick={() => onUbah(geserBulan(nilai, -1))} sx={tombol}>
        <IconChevronLeft size={20} />
      </IconButton>
      <Typography aria-live="polite" sx={{ flex: { xs: 1, sm: '0 0 auto' }, minWidth: 136, textAlign: 'center', fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: 15, lineHeight: 1 }}>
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
