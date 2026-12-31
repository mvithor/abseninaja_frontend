import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { IconAlertTriangle } from '@tabler/icons-react';
import { FONT_ISI, PONSEL_BK, RADIUS, campurWarna, useToken } from './tokenBk';
import { TombolGaris } from './potonganBk';

/**
 * Bilah galat selebar halaman (rancangan .ad-er / .jd-er / .jr-er) dengan tombol "Coba lagi".
 * Untuk galat di dalam satu kartu dasbor tetap pakai `GalatPanel`.
 */
const BilahGalatBk = ({ judul, children, onCobaLagi, sibuk = false }) => {
  const t = useToken();
  return (
    <Box
      role="alert"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        p: '20px 24px',
        border: `1px solid ${campurWarna(t.darurat, t.garis, 30)}`,
        borderRadius: `${RADIUS}px`,
        bgcolor: campurWarna(t.darurat, t.kertas, 5),
        '& > svg': { flex: '0 0 20px', color: t.darurat },
        [PONSEL_BK]: { flexWrap: 'wrap' },
      }}
    >
      <IconAlertTriangle size={20} aria-hidden="true" />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box component="b" sx={{ display: 'block', font: `600 14px/1.5 ${FONT_ISI}`, color: t.t9 }}>{judul}</Box>
        {children && (
          <Box component="p" sx={{ m: '4px 0 0', fontSize: 14, lineHeight: 1.7, color: t.t7 }}>{children}</Box>
        )}
      </Box>
      {onCobaLagi && (
        <TombolGaris onClick={onCobaLagi} disabled={sibuk} sx={{ [PONSEL_BK]: { width: '100%' } }}>
          Coba lagi
        </TombolGaris>
      )}
    </Box>
  );
};

BilahGalatBk.propTypes = {
  judul: PropTypes.string.isRequired,
  children: PropTypes.node,
  onCobaLagi: PropTypes.func,
  sibuk: PropTypes.bool,
};

export default BilahGalatBk;
