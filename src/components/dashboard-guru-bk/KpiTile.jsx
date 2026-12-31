import PropTypes from 'prop-types';
import { Box, ButtonBase, Card, Skeleton, Typography } from '@mui/material';
import { IconChevronRight } from '@tabler/icons-react';
import KotakIkon from './KotakIkon';
import { permukaanGlass, RADIUS_KACA } from 'src/components/glass/glassGaya';
import { RADIUS_DASBOR } from 'src/components/glass/gayaDasbor';
import { useGlass } from 'src/components/glass/glassContext';

// StatTile: angka utama + label + keterangan. Tile yang bisa diklik punya kaki "Lihat daftar",
// garis primer dan bayangan naik saat hover; yang tidak bisa diklik tidak punya kaki.
const KpiTile = (props) => {
  const glass = useGlass();
  // Di panggung kaca: gaya referensi dashboard (ikon garis besar, angka besar, label abu di bawah).
  return glass ? <KpiTileReferensi {...props} /> : <KpiTileKlasik {...props} glass={false} />;
};

const KpiTileReferensi = ({ icon, label, nilai, unit, keterangan, perhatian, onClick, isLoading }) => {
  const Icon = icon;
  const adaNilai = !isLoading && Number(nilai) > 0;
  const isi = (
    <>
      <Box aria-hidden sx={{ position: 'relative', display: 'inline-flex', color: 'text.primary' }}>
        <Icon size={40} stroke={1.5} />
        {perhatian && adaNilai && (
          <Box sx={{ position: 'absolute', top: 0, right: -2, width: 9, height: 9, borderRadius: '50%', bgcolor: 'error.main', boxShadow: '0 0 0 2px #fff' }} />
        )}
      </Box>
      <Typography component="p" sx={{ mt: 'auto', fontSize: { xs: '1.75rem', sm: '2.25rem' }, lineHeight: 1.1, fontWeight: 700, letterSpacing: '-0.02em' }}>
        {isLoading ? <Skeleton width={56} /> : nilai}
        {!isLoading && unit && (
          <Typography component="small" sx={{ fontSize: '0.9375rem', fontWeight: 500, color: 'text.secondary', ml: 0.75, letterSpacing: 0 }}>
            {unit}
          </Typography>
        )}
      </Typography>
      <Box>
        <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.4 }}>{label}</Typography>
        {keterangan && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, opacity: 0.8, display: { xs: 'none', sm: 'block' } }}>{keterangan}</Typography>
        )}
      </Box>
    </>
  );

  const gaya = (theme) => ({
    ...permukaanGlass(theme),
    borderRadius: RADIUS_DASBOR,
    height: '100%',
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    textAlign: 'left',
    gap: 1.5,
    p: { xs: 2.25, sm: 3 },
    minHeight: { sm: 200 },
  });

  if (!onClick) return <Card elevation={0} sx={gaya}>{isi}</Card>;
  return (
    <ButtonBase
      onClick={onClick}
      aria-label={`${label}: ${nilai}. Lihat daftar`}
      sx={(theme) => ({
        ...gaya(theme),
        transition: 'transform .25s cubic-bezier(.2,.8,.2,1), box-shadow .25s',
        '&:hover, &.Mui-focusVisible': {
          transform: 'translateY(-4px)',
          boxShadow: `0 18px 44px ${theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.5)' : 'rgba(94,92,230,0.22)'}, inset 0 1px 0 rgba(255,255,255,0.9)`,
        },
        '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
      })}
    >
      {isi}
    </ButtonBase>
  );
};

const KpiTileKlasik = ({ icon, label, nilai, unit, keterangan, perhatian, onClick, isLoading, glass }) => {
  const isi = (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <KotakIkon icon={icon} nada={perhatian ? 'perhatian' : 'primer'} ukuran={36} />
        <Typography variant="body2" sx={{ fontWeight: 500, color: 'text.secondary' }}>{label}</Typography>
      </Box>
      <Typography variant="h2" component="p" sx={{ fontSize: { xs: '1.5rem', sm: '1.875rem' }, lineHeight: { xs: '1.875rem', sm: '2.25rem' }, letterSpacing: '-0.01em' }}>
        {isLoading ? <Skeleton width={64} /> : nilai}
        {!isLoading && unit && (
          <Typography component="small" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', ml: 0.75, letterSpacing: 0 }}>
            {unit}
          </Typography>
        )}
      </Typography>
      {keterangan && (
        <Typography variant="body2" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>
          {keterangan}
        </Typography>
      )}
      {onClick && (
        <Box
          className="kaki"
          sx={{
            display: 'flex',
            alignItems: 'center',
            mt: 'auto',
            pt: 1.25,
            borderTop: 1,
            borderColor: 'divider',
            fontSize: '0.8125rem',
            fontWeight: 600,
            color: 'primary.main',
            width: '100%',
          }}
        >
          Lihat daftar
          <Box component="span" sx={{ ml: 'auto', display: 'inline-flex', transition: 'transform .15s' }}>
            <IconChevronRight size={16} />
          </Box>
        </Box>
      )}
    </>
  );

  const gaya = (theme) => ({
    height: '100%',
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: { xs: 0.75, sm: 1.25 },
    p: { xs: 1.75, sm: '20px 24px' },
    textAlign: 'left',
    borderRadius: `${theme.shape.borderRadius}px`,
    border: '1px solid transparent',
    boxShadow: theme.custom.shadowCard,
    bgcolor: 'background.paper',
    transition: 'box-shadow .15s, border-color .15s',
    ...(glass && { borderRadius: RADIUS_KACA, ...permukaanGlass(theme), transition: 'transform .25s cubic-bezier(.2,.8,.2,1), box-shadow .25s, border-color .25s' }),
  });

  if (!onClick) return <Card elevation={0} sx={gaya}>{isi}</Card>;
  return (
    <ButtonBase
      onClick={onClick}
      aria-label={`${label}: ${nilai}. Lihat daftar`}
      sx={(theme) => ({
        ...gaya(theme),
        '&:hover, &.Mui-focusVisible': glass
          ? {
              transform: 'translateY(-4px)',
              borderColor: 'rgba(255,255,255,1)',
              boxShadow: `0 18px 44px ${theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.5)' : 'rgba(94,92,230,0.26)'}, inset 0 1px 0 rgba(255,255,255,0.9)`,
            }
          : { borderColor: 'primary.main', boxShadow: theme.custom.shadowRaised },
        '&:hover .kaki > span': { transform: 'translateX(2px)' },
        '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
      })}
    >
      {isi}
    </ButtonBase>
  );
};

const tipeProps = {
  icon: PropTypes.elementType.isRequired,
  label: PropTypes.string.isRequired,
  nilai: PropTypes.node,
  unit: PropTypes.string,
  keterangan: PropTypes.string,
  perhatian: PropTypes.bool,
  onClick: PropTypes.func,
  isLoading: PropTypes.bool,
};

KpiTile.propTypes = tipeProps;
KpiTileReferensi.propTypes = tipeProps;
KpiTileKlasik.propTypes = { ...tipeProps, glass: PropTypes.bool };

export default KpiTile;
