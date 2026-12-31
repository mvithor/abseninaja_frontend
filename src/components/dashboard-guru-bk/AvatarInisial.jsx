import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { inisial } from './bkUi';

// Avatar inisial dari nama (tanpa foto, jadi tidak butuh data baru).
const AvatarInisial = ({ nama }) => (
  <Box
    aria-hidden
    sx={{
      width: 36,
      height: 36,
      borderRadius: '50%',
      flexShrink: 0,
      display: 'grid',
      placeItems: 'center',
      bgcolor: 'primary.light',
      color: 'primary.main',
      fontWeight: 600,
      fontSize: '0.8125rem',
    }}
  >
    {inisial(nama)}
  </Box>
);

AvatarInisial.propTypes = { nama: PropTypes.string };

export default AvatarInisial;
