// Tautan "Cara menghitung" di baris saringan (rancangan `ph-inf`): membuka penjelasan dari server dalam popover.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Popover } from '@mui/material';
import Ikon from '../desain/Ikon.jsx';
import { VARIABEL } from '../desain/variabel.js';
import '../desain/kx2.css';

const CaraMenghitung = ({ teks }) => {
  const [jangkar, setJangkar] = useState(null);
  if (typeof teks !== 'string' || teks.trim() === '') return null;
  return (
    <>
      <button type="button" className="kx-lk ph-inf" aria-haspopup="dialog" aria-expanded={Boolean(jangkar)} onClick={(e) => setJangkar(e.currentTarget)}>
        <Ikon nama="info" s={16} />Cara menghitung
      </button>
      <Popover
        open={Boolean(jangkar)} anchorEl={jangkar} onClose={() => setJangkar(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <div className="kp" style={{ ...VARIABEL, maxWidth: 320, padding: '12px 14px' }}><p style={{ margin: 0 }}>{teks}</p></div>
      </Popover>
    </>
  );
};
CaraMenghitung.propTypes = { teks: PropTypes.string };

export default CaraMenghitung;
