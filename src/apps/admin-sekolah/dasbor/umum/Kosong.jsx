// Satu-satunya gaya blok kosong dasbor admin: ikon, judul, keterangan, dan paling banyak satu aksi.
import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import { PONSEL } from './layar.js';

/** `ringkas`: kartu kolom kanan dan keadaan kosong di dalam tab. */
const Kosong = ({ ikon, judul, keterangan, aksi, ringkas = false }) => {
  // Komponen ikon dari pemanggil.
  const Ikon = ikon;
  return (
    <Box
      role="status"
      sx={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
        p: ringkas ? '24px 12px 20px' : '36px 16px 32px',
        [PONSEL]: { p: '28px 8px 24px' },
      }}
    >
      <Box
        aria-hidden
        sx={(t) => ({
          display: 'flex', alignItems: 'center', justifyContent: 'center', width: 48, height: 48, mb: 1.5, borderRadius: '12px',
          bgcolor: t.admin.merek[50], border: `1px solid ${t.admin.merek[100]}`, color: t.admin.merek[600],
        })}
      >
        <Ikon size={24} stroke={1.6} />
      </Box>
      <Typography variant="h6" component="h3">{judul}</Typography>
      <Typography variant="subtitle1" component="p" color="text.secondary" sx={{ mt: 0.5, maxWidth: '40ch', lineHeight: 1.6 }}>
        {keterangan}
      </Typography>
      {aksi && <Box sx={{ mt: 2 }}>{aksi}</Box>}
    </Box>
  );
};

Kosong.propTypes = {
  ikon: PropTypes.elementType.isRequired,
  judul: PropTypes.string.isRequired,
  keterangan: PropTypes.string.isRequired,
  aksi: PropTypes.node,
  ringkas: PropTypes.bool,
};

export default Kosong;
