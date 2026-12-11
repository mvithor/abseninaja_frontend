import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconCheck } from '@tabler/icons-react';

// Chip pilihan (tunggal atau jamak) untuk daftar pendek: pekerjaan, bantuan, kondisi, golongan darah.
// Tinggi 44px. `ganda` = boleh memilih lebih dari satu (nilai berupa larik).
const PilihanChip = ({ opsi, nilai, onChange, aksen, ganda = false, ariaLabel }) => {
  const terpilih = (kode) => (ganda ? (nilai || []).includes(kode) : nilai === kode);
  const klik = (kode) => {
    if (!ganda) return onChange(kode);
    const sekarang = nilai || [];
    return onChange(sekarang.includes(kode) ? sekarang.filter((x) => x !== kode) : [...sekarang, kode]);
  };

  return (
    <Box role={ganda ? 'group' : 'radiogroup'} aria-label={ariaLabel} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
      {opsi.map((o) => {
        const aktif = terpilih(o.kode);
        return (
          <ButtonBase
            key={o.kode}
            role={ganda ? 'checkbox' : 'radio'}
            aria-checked={aktif}
            onClick={() => klik(o.kode)}
            sx={(theme) => ({
              minHeight: 44,
              px: 1.75,
              gap: 0.75,
              borderRadius: '22px',
              border: '2px solid',
              fontSize: '0.9375rem',
              fontWeight: 600,
              borderColor: aktif ? aksen : 'rgba(110,122,170,0.28)',
              bgcolor: aktif ? `${aksen}18` : theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.8)',
              color: aktif ? 'text.primary' : 'text.secondary',
              transition: 'transform .12s, border-color .15s, background-color .15s',
              '&:active': { transform: 'scale(0.95)' },
              '&.Mui-focusVisible': { outline: `3px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
            })}
          >
            {aktif && (
              <Box aria-hidden sx={{ display: 'inline-flex', color: aksen }}>
                <IconCheck size={16} stroke={3} />
              </Box>
            )}
            {o.label}
          </ButtonBase>
        );
      })}
    </Box>
  );
};

PilihanChip.propTypes = {
  opsi: PropTypes.arrayOf(PropTypes.shape({ kode: PropTypes.string, label: PropTypes.string })).isRequired,
  nilai: PropTypes.oneOfType([PropTypes.string, PropTypes.arrayOf(PropTypes.string)]),
  onChange: PropTypes.func.isRequired,
  aksen: PropTypes.string.isRequired,
  ganda: PropTypes.bool,
  ariaLabel: PropTypes.string,
};

export default PilihanChip;
