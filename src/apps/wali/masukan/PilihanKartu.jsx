import PropTypes from 'prop-types';
import { Box, ButtonBase, Typography } from '@mui/material';
import { IconCheck } from '@tabler/icons-react';

// Pilihan tunggal berupa kartu besar (tinggi ≥ 56px, mudah disentuh jempol). Dipakai untuk pilihan yang
// perlu penjelasan: penghasilan, kondisi kesehatan, cara berangkat. `kolom` = jumlah kolom pada layar ≥ 400px.
const PilihanKartu = ({ opsi, nilai, onChange, aksen, kolom = 1, ariaLabel }) => (
  <Box
    role="radiogroup"
    aria-label={ariaLabel}
    sx={{ display: 'grid', gridTemplateColumns: { xs: kolom > 1 ? 'repeat(2, minmax(0, 1fr))' : '1fr', sm: `repeat(${kolom}, minmax(0, 1fr))` }, gap: 1.25 }}
  >
    {opsi.map((o) => {
      const Ikon = o.ikon;
      const dipilih = nilai === o.kode;
      return (
        <ButtonBase
          key={o.kode}
          role="radio"
          aria-checked={dipilih}
          onClick={() => onChange(o.kode)}
          sx={(theme) => ({
            position: 'relative',
            display: 'flex',
            flexDirection: Ikon && kolom > 1 ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: Ikon && kolom > 1 ? 'center' : 'flex-start',
            gap: 1.25,
            minHeight: 60,
            px: 2,
            py: 1.25,
            textAlign: Ikon && kolom > 1 ? 'center' : 'left',
            borderRadius: '16px',
            border: '2px solid',
            borderColor: dipilih ? aksen : 'rgba(110,122,170,0.28)',
            bgcolor: dipilih ? `${aksen}18` : theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.8)',
            transition: 'transform .12s, border-color .15s, background-color .15s, box-shadow .15s',
            boxShadow: dipilih ? `0 6px 16px ${aksen}33` : 'none',
            '&:active': { transform: 'scale(0.97)' },
            '&.Mui-focusVisible': { outline: `3px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
          })}
        >
          {Ikon && (
            <Box aria-hidden sx={{ display: 'inline-flex', color: dipilih ? aksen : 'text.secondary' }}>
              <Ikon size={26} />
            </Box>
          )}
          <Box sx={{ minWidth: 0, flex: Ikon && kolom > 1 ? 'none' : 1 }}>
            <Typography component="span" sx={{ display: 'block', fontSize: '1rem', lineHeight: '1.375rem', fontWeight: 600 }}>
              {o.label}
            </Typography>
            {o.deskripsi && (
              <Typography component="span" variant="body2" color="text.secondary" sx={{ display: 'block', fontSize: '0.875rem', lineHeight: '1.25rem' }}>
                {o.deskripsi}
              </Typography>
            )}
          </Box>
          {dipilih && (
            <Box
              aria-hidden
              sx={{
                ...(Ikon && kolom > 1 ? { position: 'absolute', top: 8, right: 8 } : {}),
                width: 22,
                height: 22,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                bgcolor: aksen,
                color: '#fff',
                flexShrink: 0,
              }}
            >
              <IconCheck size={14} stroke={3} />
            </Box>
          )}
        </ButtonBase>
      );
    })}
  </Box>
);

PilihanKartu.propTypes = {
  opsi: PropTypes.arrayOf(PropTypes.shape({ kode: PropTypes.string, label: PropTypes.string, deskripsi: PropTypes.string, ikon: PropTypes.elementType })).isRequired,
  nilai: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  aksen: PropTypes.string.isRequired,
  kolom: PropTypes.number,
  ariaLabel: PropTypes.string,
};

export default PilihanKartu;
