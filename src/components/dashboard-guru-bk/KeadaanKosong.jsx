import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import { useGlass } from 'src/components/glass/glassContext';

// State kosong yang terasa wajar: positif (tidak ada masalah tertunda) atau netral (belum ada data).
// Mengisi tinggi kartu supaya baris grid tetap rapi.
const KeadaanKosong = ({ icon, title, children, positif = false }) => {
  const Icon = icon;
  const glass = useGlass();
  return (
    <Box
      sx={{
        flex: 1,
        minHeight: 200,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: 1,
        px: 2,
        py: 3,
      }}
    >
      <Box
        sx={(theme) => ({
          width: 56,
          height: 56,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          bgcolor: positif ? 'success.light' : glass ? 'rgba(255,255,255,0.7)' : 'action.hover',
          ...(glass && { boxShadow: '0 6px 18px rgba(76,84,180,0.14), inset 0 1px 0 rgba(255,255,255,0.9)' }),
          color: positif ? 'success.dark' : theme.custom.inkMuted,
        })}
      >
        <Icon size={28} />
      </Box>
      <Typography variant="body1" sx={{ fontWeight: 600 }}>{title}</Typography>
      {children && (
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 320 }}>
          {children}
        </Typography>
      )}
    </Box>
  );
};

KeadaanKosong.propTypes = {
  icon: PropTypes.elementType.isRequired,
  title: PropTypes.string.isRequired,
  children: PropTypes.node,
  positif: PropTypes.bool,
};

export default KeadaanKosong;
