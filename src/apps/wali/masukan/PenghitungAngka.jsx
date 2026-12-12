import PropTypes from 'prop-types';
import { Box, IconButton, Slider, Typography } from '@mui/material';
import { IconMinus, IconPlus } from '@tabler/icons-react';

const bulat = (n, langkah) => Math.round(n / langkah) * langkah;
const tampil = (n) => String(n).replace('.', ',');

// Angka dengan tombol − / + besar (jempol) dan slider. Angka juga bisa diketik. Satuan ditulis jelas
// ("km", "menit", "orang") karena orang tua sering ragu soal satuan.
const PenghitungAngka = ({ nilai, onChange, min, max, langkah = 1, satuan, aksen, label, tandaMaks = false }) => {
  const angka = Number.isFinite(Number(nilai)) && nilai !== '' ? Number(nilai) : min;
  const atur = (n) => onChange(Math.min(max, Math.max(min, Number(bulat(n, langkah).toFixed(2)))));
  const tombol = {
    width: 56,
    height: 56,
    border: '2px solid',
    borderColor: aksen,
    color: aksen,
    '&:active': { transform: 'scale(0.92)' },
    '&.Mui-disabled': { borderColor: 'divider', color: 'text.disabled' },
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
        <IconButton aria-label={`Kurangi ${label}`} onClick={() => atur(angka - langkah)} disabled={angka <= min} sx={tombol}>
          <IconMinus size={24} />
        </IconButton>
        <Box sx={{ textAlign: 'center', minWidth: 104 }}>
          <Box
            component="input"
            value={tampil(nilai === '' ? '' : angka)}
            inputMode={langkah % 1 ? 'decimal' : 'numeric'}
            aria-label={label}
            onChange={(e) => {
              const mentah = e.target.value.replace(',', '.').replace(/[^0-9.]/g, '');
              if (mentah === '') return onChange('');
              const n = Number(mentah);
              if (Number.isFinite(n)) onChange(Math.min(max, n));
            }}
            onBlur={() => atur(angka)}
            sx={{
              width: 104,
              textAlign: 'center',
              border: 0,
              outline: 0,
              bgcolor: 'transparent',
              color: 'text.primary',
              fontFamily: 'inherit',
              fontSize: '2.25rem',
              lineHeight: '2.5rem',
              fontWeight: 700,
              '&:focus': { borderBottom: `3px solid ${aksen}` },
            }}
          />
          <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.9375rem' }}>
            {satuan}
            {tandaMaks && angka >= max ? ' atau lebih' : ''}
          </Typography>
        </Box>
        <IconButton aria-label={`Tambah ${label}`} onClick={() => atur(angka + langkah)} disabled={angka >= max} sx={tombol}>
          <IconPlus size={24} />
        </IconButton>
      </Box>
      <Slider
        value={angka}
        min={min}
        max={max}
        step={langkah}
        onChange={(_e, v) => atur(v)}
        aria-label={label}
        sx={{ mt: 1.5, mx: 1, width: 'calc(100% - 16px)', color: aksen, '& .MuiSlider-thumb': { width: 26, height: 26 }, '& .MuiSlider-rail': { opacity: 0.25 } }}
      />
    </Box>
  );
};

PenghitungAngka.propTypes = {
  nilai: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onChange: PropTypes.func.isRequired,
  min: PropTypes.number.isRequired,
  max: PropTypes.number.isRequired,
  langkah: PropTypes.number,
  satuan: PropTypes.string.isRequired,
  aksen: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  tandaMaks: PropTypes.bool,
};

export default PenghitungAngka;
