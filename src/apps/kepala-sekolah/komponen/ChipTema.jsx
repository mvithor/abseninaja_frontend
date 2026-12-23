import PropTypes from 'prop-types';
import { Chip, useTheme } from '@mui/material';
import { selesaikanWarna } from '../aturanKepalaSekolah';

/**
 * Chip status opsi C: latar tipis, tepi warna asli, teks gelap. `warna` adalah jalur palet tema yang sudah ada
 * ('success', 'warning', 'info', 'error', 'warning.garis', 'grey.500'); jalur tak dikenal menjadi abu-abu.
 */
const ChipTema = ({ label, warna = 'grey.500' }) => {
  const { palette } = useTheme();
  const { utama, tipis } = selesaikanWarna(palette, warna);
  return (
    <Chip
      size="small"
      label={label}
      sx={{
        bgcolor: tipis, border: '1px solid', borderColor: utama, color: 'text.primary', fontWeight: 500, borderRadius: '8px',
      }}
    />
  );
};

ChipTema.propTypes = { label: PropTypes.string.isRequired, warna: PropTypes.string };

export default ChipTema;
