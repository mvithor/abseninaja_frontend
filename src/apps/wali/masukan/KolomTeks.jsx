import PropTypes from 'prop-types';
import { TextField } from '@mui/material';

// Kolom teks untuk layar sentuh: huruf 16px (mencegah zoom otomatis di iOS), tinggi nyaman, tanpa koreksi otomatis
// untuk nama tempat.
const KolomTeks = ({ nilai, onChange, placeholder, label, galat, maks = 100, multiline = false, aksen }) => (
  <TextField
    fullWidth
    value={nilai ?? ''}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    error={Boolean(galat)}
    multiline={multiline}
    minRows={multiline ? 2 : undefined}
    slotProps={{
      htmlInput: { 'aria-label': label, maxLength: maks, autoCapitalize: 'words', autoCorrect: 'off', style: { fontSize: 16, padding: '15px 14px' } },
    }}
    sx={{
      '& .MuiOutlinedInput-root': { borderRadius: '14px', ...(multiline && { p: 0 }) },
      '& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: aksen, borderWidth: 2 },
    }}
  />
);

KolomTeks.propTypes = {
  nilai: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  placeholder: PropTypes.string,
  label: PropTypes.string.isRequired,
  galat: PropTypes.string,
  maks: PropTypes.number,
  multiline: PropTypes.bool,
  aksen: PropTypes.string,
};

export default KolomTeks;
