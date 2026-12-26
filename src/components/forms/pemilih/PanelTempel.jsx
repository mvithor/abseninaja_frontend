// Panel kecil yang menempel pada isian atau tombolnya: di bawah, atau di atas bila tidak muat. Fokus terkurung di panel,
// Escape dan klik di luar menutup, lalu fokus kembali ke pemicunya (ditangani Popover MUI).
import PropTypes from 'prop-types';
import { Popover } from '@mui/material';
import { VARIABEL } from '../../../theme/admin/variabel.js';
import './pemilih.css';

/** Sasaran fokus awal: butir terpilih, atau tombol pertama yang bisa dipakai. */
const fokusAwal = (simpul) => {
  const sasaran = simpul.querySelector('[data-fokus]:not(:disabled)')
    ?? simpul.querySelector('button:not(:disabled)');
  sasaran?.focus({ preventScroll: true });
};

const PanelTempel = ({ jangkar, tinggi, lebar = false, label, onTutup, children }) => {
  const kotak = jangkar?.getBoundingClientRect?.();
  const layar = globalThis.window?.innerHeight ?? 0;
  const keAtas = Boolean(kotak) && kotak.bottom + 6 + tinggi > layar - 8 && kotak.top - 6 - tinggi >= 8;
  return (
    <Popover
      open={Boolean(jangkar)}
      anchorEl={jangkar}
      onClose={onTutup}
      transitionDuration={0}
      disableScrollLock
      marginThreshold={8}
      anchorOrigin={{ vertical: keAtas ? 'top' : 'bottom', horizontal: 'left' }}
      transformOrigin={{ vertical: keAtas ? 'bottom' : 'top', horizontal: 'left' }}
      slotProps={{
        transition: { onEntering: fokusAwal },
        paper: {
          className: lebar ? 'pm-kotak lebar' : 'pm-kotak',
          role: 'dialog',
          'aria-label': label,
          style: VARIABEL,
          sx: { mt: keAtas ? '-6px' : '6px' },
        },
      }}
    >
      {children}
    </Popover>
  );
};

PanelTempel.propTypes = {
  jangkar: PropTypes.object,
  /** Perkiraan tinggi panel, untuk memilih di atas atau di bawah. */
  tinggi: PropTypes.number.isRequired,
  lebar: PropTypes.bool,
  label: PropTypes.string.isRequired,
  onTutup: PropTypes.func.isRequired,
  children: PropTypes.node,
};

export default PanelTempel;
