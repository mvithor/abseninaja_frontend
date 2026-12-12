import PropTypes from 'prop-types';
import { Box, Typography, useTheme } from '@mui/material';
import { selesaikanWarna } from '../aturanKepalaSekolah';

/** Deret angka status kehadiran dengan titik warna status kanonik (dekoratif; label teks membawa maknanya). */
const DaftarAngkaStatus = ({ angka }) => {
  const { palette } = useTheme();
  return (
    <Box
      component="dl"
      sx={{
        m: 0, display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))', md: 'repeat(6, minmax(0, 1fr))' },
      }}
    >
      {angka.map((a) => (
        <Box key={a.kunci} sx={{ minWidth: 0 }}>
          <Box component="dt" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Box
              aria-hidden="true"
              sx={{ width: 10, height: 10, borderRadius: '50%', flexShrink: 0, bgcolor: selesaikanWarna(palette, a.warna).utama }}
            />
            <Typography variant="body2">{a.label}</Typography>
          </Box>
          <Typography component="dd" variant="h4" fontWeight={700} sx={{ m: 0 }}>
            {a.nilai === null ? '-' : a.nilai}
          </Typography>
        </Box>
      ))}
    </Box>
  );
};

DaftarAngkaStatus.propTypes = {
  angka: PropTypes.arrayOf(PropTypes.shape({
    kunci: PropTypes.string, label: PropTypes.string, warna: PropTypes.string, nilai: PropTypes.number,
  })).isRequired,
};

export default DaftarAngkaStatus;
