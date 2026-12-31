// Blok "Jenis perangkat ajar" (.tg-ut) di rincian tenggat, dialog tenggat, serta kartu dan dialog buka kunci.
import PropTypes from 'prop-types';
import IkonWaka from '../tampilan/IkonWaka.jsx';

const BlokJenis = ({ judul, children }) => (
  <div className="tg-ut">
    <span className="tg-ut-i" aria-hidden="true"><IkonWaka nama="buku" s={20} /></span>
    <div>
      <small>Jenis perangkat ajar</small>
      <h3>{judul}</h3>
      {children}
    </div>
  </div>
);
BlokJenis.propTypes = { judul: PropTypes.string, children: PropTypes.node };

export default BlokJenis;
