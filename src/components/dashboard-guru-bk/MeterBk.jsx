import PropTypes from 'prop-types';
import { LinearProgress } from '@mui/material';
import { useGlass } from 'src/components/glass/glassContext';
import { isiBergaris, lavender } from 'src/components/glass/gayaDasbor';

// Meter horizontal 6px untuk satu rasio terhadap total. Isi primer (atau warning untuk penanda kelas
// di atas ambang) di atas jalur `track`. Bukan donut/pie.
const MeterBk = ({ value, label, nada = 'primer' }) => {
  const glass = useGlass();
  return (
  <LinearProgress
    variant="determinate"
    value={Math.max(0, Math.min(100, value || 0))}
    aria-label={label}
    sx={(theme) => ({
      height: 6,
      borderRadius: glass ? '999px' : `${theme.custom.radiusXs}px`,
      bgcolor: glass ? lavender(theme.palette.mode, true) : theme.custom.track,
      '& .MuiLinearProgress-bar': {
        borderRadius: `${theme.custom.radiusXs}px`,
        ...(glass
          ? { borderRadius: '999px', ...(nada === 'perhatian' ? { background: 'linear-gradient(90deg, #FFB020, #F08C00)' } : isiBergaris) }
          : { bgcolor: nada === 'perhatian' ? 'warning.main' : 'primary.main' }),
      },
    })}
  />
  );
};

MeterBk.propTypes = {
  value: PropTypes.number,
  label: PropTypes.string,
  nada: PropTypes.oneOf(['primer', 'perhatian']),
};

export default MeterBk;
