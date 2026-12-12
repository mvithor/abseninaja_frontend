import PropTypes from 'prop-types';
import { Alert, Box, Typography } from '@mui/material';

/**
 * Keterangan periode dari `meta.periode` (keluaran `susunPeriode`): rentang yang dihitung, hari efektif dan libur,
 * hari tanpa catatan, dan penjelasan bila `sampai` dibatasi sampai kemarin.
 */
const KeteranganPeriode = ({ periode }) => {
  if (!periode || (periode.baris.length === 0 && !periode.teksDibatasi)) return null;
  return (
    <Box sx={{ mb: 1.5 }}>
      {periode.teksDibatasi && <Alert severity="info" sx={{ mb: 1 }}>{periode.teksDibatasi}</Alert>}
      {periode.baris.length > 0 && (
        <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 0.25 }}>
          {periode.baris.map((teks) => <Typography key={teks} component="li" variant="body2" color="text.secondary">{teks}</Typography>)}
        </Box>
      )}
    </Box>
  );
};

KeteranganPeriode.propTypes = {
  periode: PropTypes.shape({ baris: PropTypes.array, teksDibatasi: PropTypes.string }),
};

export default KeteranganPeriode;
