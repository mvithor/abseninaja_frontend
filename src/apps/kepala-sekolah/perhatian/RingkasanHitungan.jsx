// Ringkasan di atas daftar (rancangan `phSum` tanpa cacah tindak lanjut): jumlah murid dan murid di dua daftar atau lebih.
// Hanya hitungan, tanpa nama.
import PropTypes from 'prop-types';
import Ikon from '../desain/Ikon.jsx';
import '../desain/kx2.css';
import '../desain/kh.css';

const tulis = (nilai) => (Number.isFinite(nilai) ? nilai.toLocaleString('id-ID') : '-');
const RingkasanHitungan = ({ hitungan: h, totalMurid = null }) => (
  <div className="kh-sp va">
    <div className="kh-hero on">
      <span className="tx">
        <small>Murid perlu perhatian</small>
        <b>{tulis(h.total)}<em>{Number.isFinite(totalMurid) && totalMurid >= h.total ? ` dari ${tulis(totalMurid)} murid` : ' murid'}</em></b>
      </span>
    </div>
    <div className="kh-side" style={{ gridTemplateColumns: '1fr' }}>
      <div className="kh-it">
        <span className="kh-ti" style={{ background: 'var(--alpa-l)', color: 'var(--alpa-t)' }}><Ikon nama="users" s={18} w={1.9} /></span>
        <span className="tx"><small>Ada di 2 daftar atau lebih</small><b>{tulis(h.ganda)}</b></span>
      </div>
    </div>
  </div>
);

RingkasanHitungan.propTypes = { hitungan: PropTypes.object.isRequired, totalMurid: PropTypes.number };

export default RingkasanHitungan;
