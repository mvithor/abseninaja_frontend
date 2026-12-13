import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';

// Satu pertanyaan: judul jelas, penjelasan singkat bila perlu, isian, dan pesan galat di bawahnya.
// `id` dipakai untuk menggulir ke pertanyaan yang salah.
const PertanyaanBlok = ({ id, nomor, judul, bantuan, galat, opsional = false, children }) => (
  <Box id={id} sx={{ mb: 3.5, scrollMarginTop: 96, '&:last-of-type': { mb: 0 } }}>
    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25, mb: 1.25 }}>
      <Box
        aria-hidden
        sx={{
          width: 28,
          height: 28,
          flexShrink: 0,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          fontSize: '0.8125rem',
          fontWeight: 700,
          // Putih di kedua mode: ungu ini tidak terbaca di atas paper gelap.
          color: '#5E5CE6',
          bgcolor: '#fff',
          border: '1px solid',
          borderColor: 'divider',
        }}
      >
        {nomor}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography component="h3" sx={{ fontSize: '1.0625rem', lineHeight: '1.5rem', fontWeight: 600 }}>
          {judul}
          {opsional && (
            <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1, fontWeight: 500 }}>
              (boleh dikosongkan)
            </Typography>
          )}
        </Typography>
        {bantuan && (
          <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.875rem', lineHeight: '1.25rem' }}>
            {bantuan}
          </Typography>
        )}
      </Box>
    </Box>
    {children}
    {galat && (
      <Typography role="alert" sx={{ mt: 1, fontSize: '0.875rem', fontWeight: 600, color: 'error.dark' }}>
        {galat}
      </Typography>
    )}
  </Box>
);

PertanyaanBlok.propTypes = {
  id: PropTypes.string,
  nomor: PropTypes.number.isRequired,
  judul: PropTypes.string.isRequired,
  bantuan: PropTypes.string,
  galat: PropTypes.string,
  opsional: PropTypes.bool,
  children: PropTypes.node,
};

export default PertanyaanBlok;
