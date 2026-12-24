// Lapisan kalender rancangan: panel 272 px menempel pada tombol tanggal (di atasnya bila tidak muat), sama di web dan
// ponsel. Modal MUI: Esc dan klik di luar menutup, fokus kembali ke tombol tanggal. Isinya baru dipasang saat dibuka,
// jadi tidak ada permintaan libur sebelum kalender dibuka.
import PropTypes from 'prop-types';
import { Popover, useTheme } from '@mui/material';
import { huruf } from '../../dasbor/umum/rancangan.js';

const LABEL = 'Pilih tanggal dari kalender';
/** Tinggi kalender enam baris, untuk memilih arah buka. */
const TINGGI_KIRA = 360;

const LapisanKalender = ({ anchorEl, onClose, children }) => {
  const theme = useTheme();
  const tanpaGerak = Boolean(theme.admin?.kurangiGerak);
  const kotak = anchorEl?.getBoundingClientRect?.();
  const keAtas = Boolean(kotak) && kotak.bottom + TINGGI_KIRA > window.innerHeight && kotak.top > TINGGI_KIRA;
  return (
    <Popover
      open={Boolean(anchorEl)}
      anchorEl={anchorEl}
      onClose={onClose}
      transitionDuration={tanpaGerak ? 0 : 120}
      anchorOrigin={{ vertical: keAtas ? 'top' : 'bottom', horizontal: 'left' }}
      transformOrigin={{ vertical: keAtas ? 'bottom' : 'top', horizontal: 'left' }}
      marginThreshold={8}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-label': LABEL,
          sx: (t) => ({
            width: 272, p: '10px', mt: keAtas ? '-6px' : '6px', border: `1px solid ${t.admin.warna.garis}`, borderRadius: '12px',
            boxShadow: '0 12px 32px rgba(23, 19, 43, 0.16)', color: t.admin.warna.tinta900, ...huruf('14px', { lineHeight: 1.5 }),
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
