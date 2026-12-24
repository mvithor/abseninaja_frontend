// Satu baris notifikasi rancangan (.row): ikon, judul berpenanda belum dibaca, keterangan, dan waktu. Gayanya mengikuti
// wadahnya (.lc di panel lonceng, .bw di Beranda orang tua).
import PropTypes from 'prop-types';

/** `ikon`: elemen ikon 18px. */
const BarisLonceng = ({ ikon, judul, ket, keadaan, waktu, baru, onClick }) => (
  <button type="button" className={`row${baru ? ' unread' : ''}`} onClick={onClick}>
    <span className="ico" aria-hidden="true">{ikon}</span>
    <span className="tx">
      <span className="tt">{judul}{baru && <span className="vh"> (belum dibaca)</span>}</span>
      <span className="mt">
        {ket && <span>{ket}</span>}
        {keadaan && <span>{keadaan}</span>}
        <span>{waktu}</span>
      </span>
    </span>
  </button>
);

BarisLonceng.propTypes = {
  ikon: PropTypes.node.isRequired, judul: PropTypes.string, ket: PropTypes.string, keadaan: PropTypes.string,
  waktu: PropTypes.string,
  baru: PropTypes.bool.isRequired, onClick: PropTypes.func.isRequired,
};

export default BarisLonceng;
