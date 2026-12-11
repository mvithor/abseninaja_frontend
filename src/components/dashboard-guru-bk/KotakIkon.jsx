import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { useGlass } from 'src/components/glass/glassContext';

// Ikon di dalam kotak 36px berlatar lembut (bukan ikon telanjang berwarna).
// nada "perhatian" = warning-soft + warning-ink; "primer" = primary-soft + primary.
const KotakIkon = ({ icon, nada = 'primer', ukuran = 36 }) => {
  const Icon = icon;
  const perhatian = nada === 'perhatian';
  const glass = useGlass();
  return (
    <Box
      aria-hidden
      sx={(theme) => ({
        width: ukuran,
        height: ukuran,
        flexShrink: 0,
        borderRadius: `${theme.custom.radiusSm}px`,
        display: 'grid',
        placeItems: 'center',
        ...(glass
          ? {
              // Gaya referensi: ubin putih berbayang lembut, ikon garis berwarna.
              borderRadius: '12px',
              bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : '#fff',
              boxShadow: theme.palette.mode === 'dark' ? 'none' : '0 4px 12px rgba(76,84,180,0.12)',
              color: perhatian ? (theme.palette.mode === 'dark' ? '#FFB020' : '#D9480F') : theme.palette.mode === 'dark' ? '#B4B3FF' : '#5E5CE6',
            }
          : { bgcolor: perhatian ? 'warning.light' : 'primary.light', color: perhatian ? (theme.palette.mode === 'dark' ? 'warning.dark' : '#D9480F') : 'primary.main' }),
      })}
    >
      <Icon size={Math.round(ukuran * 0.55)} stroke={glass ? 1.6 : 2} />
    </Box>
  );
};

KotakIkon.propTypes = {
  icon: PropTypes.elementType.isRequired,
  nada: PropTypes.oneOf(['primer', 'perhatian']),
  ukuran: PropTypes.number,
};

export default KotakIkon;
