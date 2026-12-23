import { useState } from 'react';
import PropTypes from 'prop-types';
import { Menu, MenuItem } from '@mui/material';
import { IconCheck, IconChevronDown, IconFilter2 } from '@tabler/icons-react';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { HARI } from './dataEkskul';

/** Saring hari latihan: tombol berikon di ponsel, berlabel di desktop. Hari tanpa ekskul tidak bisa dipilih. */
const SaringHari = ({ nilai, jumlah, onUbah }) => {
  const [jangkar, setJangkar] = useState(null);
  const teks = nilai || 'Semua hari';
  const pilih = (h) => {
    onUbah(h);
    setJangkar(null);
  };
  return (
    <div className="ekf">
      <button
        type="button"
        className={`ekf-b${nilai ? ' on' : ''}`}
        aria-haspopup="menu"
        aria-expanded={Boolean(jangkar)}
        aria-label={`Saring hari latihan: ${teks}`}
        onClick={(e) => setJangkar(e.currentTarget)}
      >
        <IconFilter2 size={20} aria-hidden="true" />
        <span className="ekf-t">{teks}</span>
        <IconChevronDown className="ekf-c" size={18} aria-hidden="true" />
      </button>
      <Menu
        anchorEl={jangkar}
        open={Boolean(jangkar)}
        onClose={() => setJangkar(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { className: 'bw ekf-m', style: VARIABEL, sx: { width: 280, borderRadius: '12px' } } }}
      >
        {['', ...HARI].map((h) => (
          <MenuItem key={h || 'semua'} role="menuitemradio" aria-checked={nilai === h} selected={nilai === h} disabled={Boolean(h) && !jumlah[h]} onClick={() => pilih(h)}>
            <span>{h || 'Semua hari'}</span>
            <small>{h ? (jumlah[h] ? `${jumlah[h]} ekskul` : 'Tidak ada') : ''}</small>
            <i>{nilai === h && <IconCheck size={18} stroke={2.4} aria-hidden="true" />}</i>
          </MenuItem>
        ))}
      </Menu>
    </div>
  );
};

SaringHari.propTypes = { nilai: PropTypes.string.isRequired, jumlah: PropTypes.object.isRequired, onUbah: PropTypes.func.isRequired };

export default SaringHari;
