// Empat angka ringkas di atas Beranda. Tiap kotak menautkan halamannya dan punya "Cara menghitung".
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import Info from './Info.jsx';

const Kotak = ({ tujuan, label, nilai, satuan, sub, info, diperbarui }) => (
  <div className="mt-w">
    <Link className="mt-i" to={tujuan}>
      <span className="mt-l">{label}</span>
      <span className="mt-v">
        <span className="big2">{nilai}</span>
        {satuan && <span className="mt-u">{satuan}</span>}
      </span>
      <span className="mt-s">{sub}</span>
    </Link>
    <Info {...info} diperbarui={diperbarui} />
  </div>
);

Kotak.propTypes = {
  tujuan: PropTypes.string.isRequired, label: PropTypes.string.isRequired, nilai: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  satuan: PropTypes.string, sub: PropTypes.string.isRequired, info: PropTypes.object.isRequired, diperbarui: PropTypes.string,
};

const Ringkas = ({ kotak }) => (
  <div className={`strip${kotak.length === 3 ? ' tiga' : ''}`}>{kotak.map((k) => <Kotak key={k.label} {...k} />)}</div>
);
Ringkas.propTypes = { kotak: PropTypes.array.isRequired };

export default Ringkas;
