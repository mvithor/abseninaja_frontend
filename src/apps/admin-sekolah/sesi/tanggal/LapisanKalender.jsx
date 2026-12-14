// Lapisan kalender: popover 328 px di bawah tombol tanggal (di atasnya bila tidak muat), di ponsel lembar dari bawah.
// Keduanya modal MUI: Esc dan klik di luar menutup, fokus kembali ke tombol tanggal. Isinya baru dipasang saat
// dibuka, jadi tidak ada permintaan libur sebelum kalender dibuka.
import PropTypes from 'prop-types';
import { Box, Drawer, Popover, useTheme } from '@mui/material';
import useMediaQuery from '@mui/material/useMediaQuery';
import { MEDIA } from '../../../../theme/admin/token.js';
import { huruf } from '../../dasbor/umum/rancangan.js';

const LABEL = 'Pilih tanggal dari kalender';
/** Tinggi kalender enam baris, untuk memilih arah buka. */
const TINGGI_KIRA = 440;

const LapisanKalender = ({ anchorEl, onClose, children }) => {
  const ponsel = useMediaQuery(MEDIA.ponsel, { noSsr: true });
  const theme = useTheme();
  const tanpaGerak = Boolean(theme.admin?.kurangiGerak);
  const buka = Boolean(anchorEl);

  if (ponsel) {
    return (
      <Drawer
        anchor="bottom"
        open={buka}
        onClose={onClose}
        transitionDuration={tanpaGerak ? 0 : 200}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-modal': true,
            'aria-label': LABEL,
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
      transitionDuration={tanpaGerak ? 0 : 120}
      anchorOrigin={{ vertical: keAtas ? 'top' : 'bottom', horizontal: 'left' }}
      transformOrigin={{ vertical: keAtas ? 'bottom' : 'top', horizontal: 'left' }}
      marginThreshold={12}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-label': LABEL,
          sx: (t) => ({
            width: 328, p: '16px', mt: keAtas ? '-6px' : '6px', border: `1px solid ${t.admin.warna.garis}`, borderRadius: '12px',
            color: t.admin.warna.tinta900, ...huruf('14px', { lineHeight: 1.6 }),
          }),
        },
      }}
    >
      {children}
    </Popover>
  );
};

LapisanKalender.propTypes = {
  anchorEl: PropTypes.any,
  onClose: PropTypes.func.isRequired,
  children: PropTypes.node,
};

export default LapisanKalender;
