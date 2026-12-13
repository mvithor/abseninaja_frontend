// Dialog 540 px di tengah; di ponsel lembar dari bawah (pegangan kecil, maksimal 92%, tombol utama di atas).
import { useId } from 'react';
import PropTypes from 'prop-types';
import { Box, Dialog, DialogActions, DialogContent, DialogTitle, Typography, useTheme } from '@mui/material';
import { usePonsel } from './layar.js';

export const PeganganLembar = () => (
  <Box aria-hidden sx={{ width: 36, height: 4, borderRadius: '6px', bgcolor: 'divider', mx: 'auto', mt: 1, flexShrink: 0 }} />
);

/** `utama` boleh berisi beberapa tombol (fragment). `galat` tetap terlihat di atas tombol walau isi digulir. */
const DialogDasbor = ({ open, onClose, judul, keterangan, batal, utama, galat, sibuk = false, lebar = 540, children }) => {
  const id = useId();
  const ponsel = usePonsel();
  const theme = useTheme();
  const lama = theme.admin?.kurangiGerak ? 0 : 140;
  return (
    <Dialog
      open={open}
      onClose={sibuk ? undefined : onClose}
      maxWidth={false}
      transitionDuration={lama}
      aria-labelledby={id}
      sx={ponsel ? { '& .MuiDialog-container': { alignItems: 'flex-end' } } : undefined}
      slotProps={{
        paper: {
          sx: {
            width: ponsel ? '100%' : lebar,
            maxWidth: ponsel ? '100%' : 'calc(100% - 32px)',
            m: ponsel ? 0 : 4,
            maxHeight: ponsel ? '92%' : 'calc(100% - 64px)',
            borderRadius: ponsel ? '12px 12px 0 0' : '12px',
            '@keyframes naikDialog': { from: { transform: 'translateY(8px)' }, to: { transform: 'none' } },
            animation: lama ? 'naikDialog 160ms ease' : 'none',
          },
        },
      }}
    >
      {ponsel && <PeganganLembar />}
      <DialogTitle id={id} sx={{ pb: keterangan ? 0.5 : 2, overflowWrap: 'anywhere' }}>{judul}</DialogTitle>
      {keterangan && <Typography variant="body2" color="text.secondary" sx={{ px: 3, pb: 1.5 }}>{keterangan}</Typography>}
      <DialogContent>{children}</DialogContent>
      {galat && <Box sx={{ px: 3, pt: 1, flexShrink: 0 }}>{galat}</Box>}
      {(batal || utama) && (
        <DialogActions
          sx={{
            flexWrap: 'wrap', gap: 1, '& .MuiButton-root': { minHeight: 40 },
            ...(ponsel
              ? { flexDirection: 'column-reverse', alignItems: 'stretch', flexWrap: 'nowrap', p: 2, pb: 'calc(16px + env(safe-area-inset-bottom))', '& > :not(style)': { m: '0 !important', width: '100%' } }
              : { px: 3, pb: 2.5 }),
          }}
        >
          {batal}
          {utama}
        </DialogActions>
      )}
    </Dialog>
  );
};

DialogDasbor.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  judul: PropTypes.string.isRequired,
  keterangan: PropTypes.string,
  batal: PropTypes.node,
  utama: PropTypes.node,
  galat: PropTypes.node,
  sibuk: PropTypes.bool,
  lebar: PropTypes.number,
  children: PropTypes.node,
};

export default DialogDasbor;
