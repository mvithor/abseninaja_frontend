import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { inisial } from './bkUi';
import { useGlass } from 'src/components/glass/glassContext';

// Avatar inisial dari nama (tanpa foto, jadi tidak butuh data baru).
const AvatarInisial = ({ nama }) => {
  const glass = useGlass();
  return (
  <Box
    aria-hidden
    sx={{
      width: 36,
      height: 36,
      borderRadius: '50%',
      flexShrink: 0,
      display: 'grid',
      placeItems: 'center',
      ...(glass
        ? { background: 'linear-gradient(135deg, rgba(124,122,245,0.28), rgba(176,124,245,0.30))', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.7)' }
        : { bgcolor: 'primary.light' }),
      color: 'primary.main',
      fontWeight: 600,
      fontSize: '0.8125rem',
    }}
  >
    {inisial(nama)}
  </Box>
  );
};

AvatarInisial.propTypes = { nama: PropTypes.string };

export default AvatarInisial;
