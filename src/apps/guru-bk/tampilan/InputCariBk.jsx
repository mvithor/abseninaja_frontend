import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { IconSearch } from '@tabler/icons-react';
import { FONT_ISI, KASAR_BK, PONSEL_BK, RADIUS, useToken } from './tokenBk';

/**
 * Kotak cari di dalam halaman (rancangan .jr-sr / .pmt-q): ikon kaca pembesar di atas isian, tidak
 * tertutup latar isian. `onChange(nilai)` menerima teksnya langsung. `sx` mengatur wadahnya.
 */
const InputCariBk = ({ value, onChange, placeholder, label, sx, ...lainnya }) => {
  const t = useToken();
  return (
    <Box sx={{ position: 'relative', flex: '1 1 280px', minWidth: 0, ...sx }}>
      <Box
        component="input"
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        {...lainnya}
        sx={{
          boxSizing: 'border-box',
          display: 'block',
          width: '100%',
          minHeight: 40,
          m: 0,
          p: '0 14px 0 40px',
          border: `1px solid ${t.t4}`,
          borderRadius: `${RADIUS}px`,
          bgcolor: t.kertas,
          color: t.t9,
          font: `400 15px/1.5 ${FONT_ISI}`,
          '&::placeholder': { color: t.t5, opacity: 1 },
          '&:hover': { borderColor: t.t7 },
          '&:focus': { outline: 0, borderColor: t.m500, boxShadow: `0 0 0 3px ${t.m100}` },
          [PONSEL_BK]: { minHeight: 44, fontSize: '16px' },
          [KASAR_BK]: { minHeight: 44 },
        }}
      />
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          left: 14,
          top: 0,
          bottom: 0,
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          color: t.t5,
          pointerEvents: 'none',
        }}
      >
        <IconSearch size={16} />
      </Box>
    </Box>
  );
};

InputCariBk.propTypes = {
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  placeholder: PropTypes.string.isRequired,
  label: PropTypes.string,
  sx: PropTypes.object,
};

export default InputCariBk;
