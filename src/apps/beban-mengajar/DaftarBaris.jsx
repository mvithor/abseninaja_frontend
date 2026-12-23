import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';

/** Daftar bertumpuk tanpa gulir mendatar. `baris`: { kunci, utama, keterangan, nilai? }. */
const DaftarBaris = ({ label, baris }) => (
  <Box component="ul" aria-label={label} sx={{ listStyle: 'none', m: 0, p: 0 }}>
    {baris.map((b, i) => (
      // CSS global membulatkan setiap .MuiBox-root: tanpa borderRadius 0 garis pemisah ikut melengkung.
      <Box
        component="li"
        key={b.kunci}
        sx={{
          display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, py: 1,
          borderTop: i ? '1px solid' : 0, borderColor: 'divider', borderRadius: 0,
        }}
      >
        <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          <Typography variant="body2" fontWeight={600}>{b.utama}</Typography>
          <Typography variant="body2" color="text.secondary">{b.keterangan}</Typography>
        </Box>
        {b.nilai && <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>{b.nilai}</Typography>}
      </Box>
    ))}
  </Box>
);

DaftarBaris.propTypes = {
  label: PropTypes.string.isRequired,
  baris: PropTypes.arrayOf(PropTypes.shape({
    kunci: PropTypes.string.isRequired, utama: PropTypes.string.isRequired, keterangan: PropTypes.string.isRequired,
    nilai: PropTypes.string,
  })).isRequired,
};

export default DaftarBaris;
