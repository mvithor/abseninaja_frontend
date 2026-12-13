// Cangkang dialog (hal 11 dan 12): 540px di tengah pada desktop, lembar bawah selebar layar di ponsel. Fokus terkunci,
// Esc menutup, dan fokus kembali ke pemicu ditangani Dialog MUI.
import PropTypes from 'prop-types';
import { Box, Dialog, DialogActions, DialogContent, DialogTitle, useTheme } from '@mui/material';
import { MEDIA } from '../../../theme/admin/token.js';

const PONSEL = `@media ${MEDIA.ponsel}`;

const Lembar = ({ open, onClose, judul, idJudul, aksi, galat, lebar = 540, children }) => {
  const theme = useTheme();
  const diam = Boolean(theme.admin.kurangiGerak);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby={idJudul}
      maxWidth={false}
      transitionDuration={diam ? 0 : 140}
      sx={{ [PONSEL]: { '& .MuiDialog-container': { alignItems: 'flex-end' } } }}
      slotProps={{
        paper: {
          sx: {
            width: lebar,
            maxWidth: 'calc(100% - 32px)',
            m: 2,
            '@keyframes naikPengumuman': { from: { transform: 'translateY(8px)' }, to: { transform: 'none' } },
            animation: diam ? 'none' : 'naikPengumuman 160ms ease',
            [`@media ${MEDIA.kurangiGerak}`]: { animation: 'none' },
            [PONSEL]: { width: '100%', maxWidth: '100%', maxHeight: '92%', m: 0, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
          },
        },
      }}
    >
      <Box
        aria-hidden="true"
        sx={{
          display: 'none', flexShrink: 0, width: 36, height: 4, mx: 'auto', mt: 1, borderRadius: '2px',
          bgcolor: theme.admin.warna.garisKontrol, [PONSEL]: { display: 'block' },
        }}
      />
      <DialogTitle id={idJudul} sx={{ px: 3, pt: 2.5, pb: 1.5, overflowWrap: 'anywhere', [PONSEL]: { px: 2, pt: 1.5 } }}>{judul}</DialogTitle>
      <DialogContent sx={{ px: 3, [PONSEL]: { px: 2 } }}>{children}</DialogContent>
      {galat && <Box sx={{ px: 3, pt: 1, flexShrink: 0, [PONSEL]: { px: 2 } }}>{galat}</Box>}
      <DialogActions
        disableSpacing
        sx={{
          px: 3, py: 2, gap: 1, flexWrap: 'wrap',
          '& .MuiButton-root': { minHeight: 40, px: 1.75 },
          // Di ponsel tombol utama (anak terakhir) di atas, batal di bawah.
          [PONSEL]: {
            flexDirection: 'column-reverse', alignItems: 'stretch', px: 2,
            pb: 'calc(16px + env(safe-area-inset-bottom, 0px))',
          },
        }}
      >
        {aksi}
      </DialogActions>
    </Dialog>
  );
};

Lembar.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  judul: PropTypes.node.isRequired,
  idJudul: PropTypes.string.isRequired,
  aksi: PropTypes.node.isRequired,
  galat: PropTypes.node,
  lebar: PropTypes.number,
  children: PropTypes.node,
};

export default Lembar;
