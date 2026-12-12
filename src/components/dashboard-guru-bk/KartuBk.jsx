import PropTypes from 'prop-types';
import { Box, Button, Card, Typography } from '@mui/material';
import { IconChevronRight } from '@tabler/icons-react';
import { permukaanGlass, RADIUS_KACA } from 'src/components/glass/glassGaya';
import { useGlass } from 'src/components/glass/glassContext';
import KartuDasbor from 'src/components/glass/KartuDasbor';

// Wadah kartu dashboard BK: judul, subjudul, satu aksi di kanan atas, isi. Padding 24px (16px di ponsel),
// tinggi penuh supaya kartu dalam satu baris grid sama tinggi.
const KartuBk = ({ title, subtitle, actionLabel, onAction, children }) => {
  const glass = useGlass();
  // Di panggung kaca: kartu bergaya referensi dashboard (sudut 28px, aksi = tombol bulat ↗).
  if (glass) {
    return (
      <KartuDasbor title={title} subtitle={subtitle} panahLabel={actionLabel} onPanah={actionLabel ? onAction : undefined}>
        {children}
      </KartuDasbor>
    );
  }
  return (
  <Card
    elevation={0}
    sx={(theme) => ({
      p: { xs: 2, sm: 3 },
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      minWidth: 0,
      ...(glass ? { borderRadius: RADIUS_KACA, ...permukaanGlass(theme) } : { boxShadow: theme.custom.shadowCard }),
    })}
  >
    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, mb: 2 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="h5" component="h2">{title}</Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" component="div" sx={{ mt: 0.25, '& b': { color: 'text.primary', fontWeight: 600 } }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {actionLabel && (
        <Button size="small" onClick={onAction} endIcon={<IconChevronRight size={16} />} sx={{ flexShrink: 0, fontWeight: 600, mr: -1 }}>
          {actionLabel}
        </Button>
      )}
    </Box>
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>{children}</Box>
  </Card>
  );
};

KartuBk.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.node,
  actionLabel: PropTypes.string,
  onAction: PropTypes.func,
  children: PropTypes.node,
};

export default KartuBk;
