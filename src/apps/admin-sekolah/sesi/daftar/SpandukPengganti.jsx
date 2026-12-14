// Spanduk "n sesi menunggu pengganti" (.sx-bn).
import PropTypes from 'prop-types';
import { IconUserX } from '@tabler/icons-react';
import { kalimatPengganti } from './aturanDaftar.js';

const SpandukPengganti = ({ ringkas, onLihat }) => {
  const kalimat = kalimatPengganti(ringkas);
  if (!kalimat) return null;
  return (
    <div className="sx-bn" role="note">
      <IconUserX size={18} stroke={1.6} aria-hidden="true" />
      <span><b>{kalimat.judul}</b>{` ${kalimat.teks}`}</span>
      <button type="button" className="sx-lk" onClick={onLihat}>Lihat sesi</button>
    </div>
  );
};

const bentukSebab = PropTypes.shape({ sesi: PropTypes.number.isRequired, guru: PropTypes.number.isRequired });

SpandukPengganti.propTypes = {
  ringkas: PropTypes.shape({
    jumlah: PropTypes.number.isRequired, nonaktif: bentukSebab.isRequired, berhalangan: bentukSebab.isRequired,
  }).isRequired,
  onLihat: PropTypes.func.isRequired,
};

export default SpandukPengganti;
