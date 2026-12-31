import PropTypes from 'prop-types';
import { Box } from '@mui/material';

// Kartu putih dengan garis 1 px abu tipis dan radius 8 px, seperti dashboard yang ada. Tanpa bayangan.
const KartuPresensi = ({ children, sx, component = 'section', ...lainnya }) => (
  <Box
    component={component}
    {...lainnya}
    sx={{
      bgcolor: 'background.paper',
      border: '1px solid',
      borderColor: 'grey.300',
      borderRadius: '8px',
      p: { xs: 2, sm: 3 },
      ...sx,
    }}
  >
    {children}
  </Box>
);

KartuPresensi.propTypes = {
  children: PropTypes.node,
  sx: PropTypes.object,
  component: PropTypes.elementType,
};

export default KartuPresensi;
