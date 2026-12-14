// Spanduk "n sesi menunggu pengganti" (.sx-bn). Nama guru dari server tampil sebagai teks biasa.
import PropTypes from 'prop-types';
import { IconUserX } from '@tabler/icons-react';
import { kalimatPengganti } from './aturanDaftar.js';

const SpandukPengganti = ({ ringkas, onLihat }) => {
  const kalimat = kalimatPengganti(ringkas);
  if (!kalimat) return null;
  return (
    <div className="sx-bn" role="note">
      <IconUserX size={18} stroke={1.6} aria-hidden="true" />
      <span>
        <b>{kalimat.judul}</b>{' '}
        {kalimat.bagian.map((b, i) => (b.tebal ? <b key={i}>{b.teks}</b> : b.teks))}
      </span>
      <button type="button" className="sx-lk" onClick={onLihat}>Lihat sesi</button>
    </div>
  );
};

SpandukPengganti.propTypes = {
  ringkas: PropTypes.shape({ jumlah: PropTypes.number.isRequired, guru: PropTypes.arrayOf(PropTypes.string).isRequired }).isRequired,
  onLihat: PropTypes.func.isRequired,
};

export default SpandukPengganti;
