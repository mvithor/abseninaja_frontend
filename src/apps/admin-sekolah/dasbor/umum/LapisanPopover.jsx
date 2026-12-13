// Popover 320 px yang menempel pada pemicu; di ponsel lembar dari bawah. Esc dan klik di luar menutup, fokus kembali.
import PropTypes from 'prop-types';
import { Box, Drawer, Popover, useTheme } from '@mui/material';
import { usePonsel } from './layar.js';
import { PeganganLembar } from './DialogDasbor.jsx';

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
        slotProps={{ paper: { role: 'dialog', 'aria-label': label, sx: { maxHeight: '92%', borderRadius: '12px 12px 0 0' } } }}
      >
        <PeganganLembar />
        <Box sx={{ p: 2, pb: 'calc(16px + env(safe-area-inset-bottom))' }}>{children}</Box>
      </Drawer>
    );
  }
  return (
    <Popover
      open={buka}
      anchorEl={anchorEl}
      onClose={onClose}
      transitionDuration={lama}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-label': label,
          sx: {
            width: 320, p: 2,
            '@keyframes naikPopover': { from: { translate: '0 4px' }, to: { translate: '0 0' } },
            animation: lama ? 'naikPopover 120ms ease' : 'none',
          },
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
