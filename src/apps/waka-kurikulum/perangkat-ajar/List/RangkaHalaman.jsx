// Rangka memuat halaman guru menurut rancangan: satu kartu lebar lalu dua kolom.
import PropTypes from 'prop-types';
import { Rangka } from '../../tampilan/Keadaan.jsx';

const RangkaHalaman = ({ teks }) => (
  <>
    <div className="kt wskl" aria-hidden="true">
      <Rangka tinggi={22} lebar="30%" />
      <Rangka tinggi={96} />
    </div>
    <div className="wg2">
      <div className="kt wskl" aria-hidden="true">
        <Rangka tinggi={22} lebar="40%" />
        <Rangka />
        <Rangka />
        <Rangka />
      </div>
      <div className="kt wskl" aria-hidden="true">
        <Rangka tinggi={22} lebar="50%" />
        <Rangka tinggi={128} lebar={128} />
        <Rangka tinggi={16} lebar="70%" />
      </div>
    </div>
    <span className="vh" role="status">{teks}</span>
  </>
);

RangkaHalaman.propTypes = { teks: PropTypes.string.isRequired };

export default RangkaHalaman;
