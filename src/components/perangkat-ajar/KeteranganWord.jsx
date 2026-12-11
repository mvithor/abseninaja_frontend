import PropTypes from 'prop-types';
import { Box, Chip, Typography } from '@mui/material';
import { formatUkuranFile } from './perangkatAjarConfig';

/** Word pada versi terakhir (portal guru). Word tidak dapat diunduh pada rilis ini, jadi hanya keterangan. */
const KeteranganWord = ({ dokumen, children = null }) => {
  const { sumber_word: word, butuh_word: butuhWord } = dokumen;
  if (!word && !butuhWord && !children) return null;

  return (
    <Box sx={{ mt: 0.5, maxWidth: 280 }}>
      {word && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', overflowWrap: 'anywhere' }}>
          Word: {word.nama} · {formatUkuranFile(word.ukuran)} · versi {word.versi}
        </Typography>
      )}
      {!word && butuhWord && <Chip size="small" color="warning" variant="outlined" label="Word belum ada" />}
      {children && <Box>{children}</Box>}
    </Box>
  );
};

KeteranganWord.propTypes = {
  dokumen: PropTypes.shape({
    sumber_word: PropTypes.shape({ nama: PropTypes.string, ukuran: PropTypes.number, versi: PropTypes.number }),
    butuh_word: PropTypes.bool,
  }).isRequired,
  children: PropTypes.node,
};

export default KeteranganWord;
