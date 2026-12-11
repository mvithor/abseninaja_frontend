import PropTypes from 'prop-types';
import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { LINGKUP } from './pemetaanConfig';
import { permukaanKacaRingan } from 'src/components/glass/glassGaya';
import { useGlass } from 'src/components/glass/glassContext';

// Hanya dirender untuk koordinator BK; anggota selalu melihat kelas tanggung jawabnya sendiri.
const PemilihLingkup = ({ value, onChange }) => {
  const glass = useGlass();
  return (
  <ToggleButtonGroup
    value={value}
    exclusive
    size="small"
    color="primary"
    onChange={(_e, next) => next && onChange(next)}
    // ScopeToggle design system: bingkai 40px, opsi 34px; terpilih primary-soft + teks primer.
    sx={(theme) => ({
      p: '3px',
      gap: '2px',
      bgcolor: 'background.paper',
      border: `1px solid ${theme.custom.borderStrong}`,
      borderRadius: `${theme.shape.borderRadius}px`,
      ...(glass && { borderRadius: '14px', ...permukaanKacaRingan(theme) }),
      '& .MuiToggleButton-root': {
        textTransform: 'none',
        minHeight: 34,
        px: 1.75,
        border: 0,
        borderRadius: `${theme.custom.radiusSm}px !important`,
        fontSize: '0.8125rem',
        fontWeight: 600,
        color: 'text.secondary',
      },
      '& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover': {
        bgcolor: 'primary.light',
        color: 'primary.main',
      },
    })}
  >
    <ToggleButton value={LINGKUP.SAYA}>Kelas Saya</ToggleButton>
    <ToggleButton value={LINGKUP.SEMUA}>Semua Kelas</ToggleButton>
  </ToggleButtonGroup>
  );
};

PemilihLingkup.propTypes = {
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};

export default PemilihLingkup;
