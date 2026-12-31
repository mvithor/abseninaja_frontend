// Penyaring jenis arsip dengan jumlah, penyaring semester, dan pencarian (rancangan gaCtlB dan .ga-tool).
import PropTypes from 'prop-types';
import IkonGuru from '../desain/IkonGuru';
import { PENYARING_JENIS, PENYARING_SEMESTER } from './arsipGuru';

const ToolbarArsip = ({ f, onUbahF, sm, onUbahSm, q, onUbahQ, jumlah }) => (
  <div className="ga-tool">
    <div className="ga-ctl">
      <div className="kx-seg gr-fl" role="group" aria-label="Jenis arsip">
        {PENYARING_JENIS.map(([kunci, label]) => (
          <button key={kunci} type="button" aria-pressed={f === kunci} onClick={() => onUbahF(kunci)}>
            {label}<span className="n">{jumlah[kunci]}</span>
          </button>
        ))}
      </div>
      <div className="kx-seg ga-sm" role="group" aria-label="Semester">
        {PENYARING_SEMESTER.map(([kunci, label]) => (
          <button key={kunci} type="button" aria-pressed={sm === kunci} onClick={() => onUbahSm(kunci)}>{label}</button>
        ))}
      </div>
    </div>
    <label className="pg-q">
      <span className="vh">Cari berkas</span>
      <IkonGuru nama="search" s={18} />
      <input type="search" placeholder="Cari berkas" value={q} autoComplete="off" onChange={(e) => onUbahQ(e.target.value)} />
    </label>
  </div>
);

ToolbarArsip.propTypes = {
  f: PropTypes.string.isRequired,
  onUbahF: PropTypes.func.isRequired,
  sm: PropTypes.string.isRequired,
  onUbahSm: PropTypes.func.isRequired,
  q: PropTypes.string.isRequired,
  onUbahQ: PropTypes.func.isRequired,
  jumlah: PropTypes.objectOf(PropTypes.number).isRequired,
};

export default ToolbarArsip;
