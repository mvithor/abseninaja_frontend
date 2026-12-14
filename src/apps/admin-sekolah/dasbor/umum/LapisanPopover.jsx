// Popover rancangan (.pop): 320 px di bawah pemicu, atau di atasnya bila tidak muat; di ponsel lembar dari bawah.
// Esc dan klik di luar menutup, fokus kembali.
import PropTypes from 'prop-types';
import { Box, Drawer, Popover, useTheme } from '@mui/material';
import { usePonsel } from './layar.js';
import { huruf } from './rancangan.js';

/** Perkiraan tinggi isi terbesar, untuk memilih arah buka. */
const TINGGI_KIRA = 260;

const LapisanPopover = ({ anchorEl, onClose, label, children }) => {
  const ponsel = usePonsel();
  const theme = useTheme();
  const lama = theme.admin?.kurangiGerak ? 0 : 120;
  const buka = Boolean(anchorEl);
  if (ponsel) {
    return (
      <Drawer
        anchor="bottom"
        open={buka}
        onClose={onClose}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-label': label,
            sx: (t) => ({
              maxHeight: '92%', borderRadius: '12px 12px 0 0', borderTop: `1px solid ${t.admin.warna.garis}`,
              p: '12px 18px calc(20px + env(safe-area-inset-bottom))', color: t.admin.warna.tinta900,
              ...huruf('14px', { lineHeight: 1.6 }),
            }),
          },
        }}
      >
        <Box aria-hidden sx={{ width: 36, height: 4, borderRadius: '2px', bgcolor: 'divider', m: '0 auto 12px', flex: 'none' }} />
        {children}
      </Drawer>
    );
  }
  const kotak = anchorEl?.getBoundingClientRect?.();
  const keAtas = Boolean(kotak) && kotak.bottom + TINGGI_KIRA > window.innerHeight && kotak.top > TINGGI_KIRA;
  return (
    <Popover
      open={buka}
      anchorEl={anchorEl}
      onClose={onClose}
      transitionDuration={lama}
      anchorOrigin={{ vertical: keAtas ? 'top' : 'bottom', horizontal: 'left' }}
      transformOrigin={{ vertical: keAtas ? 'bottom' : 'top', horizontal: 'left' }}
      marginThreshold={12}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-label': label,
          sx: (t) => ({
            width: 320, p: '16px', mt: keAtas ? '-6px' : '6px', border: `1px solid ${t.admin.warna.garis}`, borderRadius: '12px',
            color: t.admin.warna.tinta900, ...huruf('14px', { lineHeight: 1.6 }),
            '@keyframes naikPopover': { from: { translate: '0 4px' }, to: { translate: '0 0' } },
            animation: lama ? 'naikPopover 120ms ease-out' : 'none',
          }),
        },
      }}
    >
      {children}
    </Popover>
  );
};

LapisanPopover.propTypes = {
  anchorEl: PropTypes.any,
  onClose: PropTypes.func.isRequired,
  label: PropTypes.string.isRequired,
  children: PropTypes.node,
};

export default LapisanPopover;
