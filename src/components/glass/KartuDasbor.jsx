import PropTypes from 'prop-types';
import { Box, Button, Card, IconButton, Tooltip, Typography } from '@mui/material';
import { IconArrowUpRight } from '@tabler/icons-react';
import { permukaanGlass } from './glassGaya';
import { RADIUS_DASBOR } from './gayaDasbor';

/** Tombol bulat panah ↗ di kanan atas kartu (pola referensi dashboard). */
export const TombolPanah = ({ label, onClick }) => (
  <Tooltip title={label}>
    <IconButton
      onClick={onClick}
      aria-label={label}
      sx={{
        width: 44,
        height: 44,
        flexShrink: 0,
        color: 'text.primary',
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: 'divider',
        transition: 'transform .2s',
        '&:hover': {
          bgcolor: 'action.hover',
          transform: 'translate(1px, -1px)',
        },
      }}
    >
      <IconArrowUpRight size={20} stroke={1.6} />
    </IconButton>
  </Tooltip>
);

TombolPanah.propTypes = { label: PropTypes.string.isRequired, onClick: PropTypes.func };

/** Tombol pil bergaris lebar penuh (pola "View status" pada referensi). */
export const TombolPil = ({ children, sx, ...props }) => (
  <Button
    fullWidth
    {...props}
    sx={[
      () => ({
        minHeight: 52,
        borderRadius: '999px',
        fontWeight: 600,
        fontSize: '1rem',
        color: 'text.primary',
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: 'divider',
        // color wajib diulang: tema global (textPrimary:hover) memaksa teks putih, padahal latar tetap terang.
        '&:hover': { color: 'text.primary', bgcolor: 'action.hover' },
      }),
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}
  >
    {children}
  </Button>
);

TombolPil.propTypes = { children: PropTypes.node, sx: PropTypes.oneOfType([PropTypes.object, PropTypes.func, PropTypes.array]) };

// Kartu dashboard bergaya referensi (solid, sudut 12px): judul + subjudul di kiri, aksi (opsional) dan tombol panah di kanan.
const KartuDasbor = ({ title, subtitle, aksi, panahLabel, onPanah, children, sx }) => (
  <Card
    elevation={0}
    sx={[
      (theme) => ({
        p: { xs: 2.5, sm: 3.5 },
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        ...permukaanGlass(theme),
        borderRadius: RADIUS_DASBOR,
      }),
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}
  >
    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 2.5 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography component="h2" sx={{ fontSize: '1.375rem', lineHeight: 1.3, fontWeight: 600, letterSpacing: '-0.01em' }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body1" color="text.secondary" component="div" sx={{ mt: 0.5, '& b': { color: 'text.primary', fontWeight: 600 } }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {aksi}
      {onPanah && panahLabel && <TombolPanah label={panahLabel} onClick={onPanah} />}
    </Box>
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>{children}</Box>
  </Card>
);

KartuDasbor.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.node,
  aksi: PropTypes.node,
  panahLabel: PropTypes.string,
  onPanah: PropTypes.func,
  children: PropTypes.node,
  sx: PropTypes.oneOfType([PropTypes.object, PropTypes.func, PropTypes.array]),
};

export default KartuDasbor;
