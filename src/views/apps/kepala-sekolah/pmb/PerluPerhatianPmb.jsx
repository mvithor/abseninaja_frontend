// Kartu "Perlu perhatian" (rancangan pmAttCard). Kepala sekolah tidak mengingatkan panitia, jadi barisnya tanpa tombol.
import PropTypes from 'prop-types';
import Kartu from 'src/apps/kepala-sekolah/desain/Kartu';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/pm.css';

const PerluPerhatianPmb = ({ butir }) => (
  <Kartu judul="Perlu perhatian" sub="Hal yang bisa menahan penerimaan murid." kelas="pm-card">
    {butir.length === 0 ? (
      <p className="kx-fo">Tidak ada yang perlu perhatian saat ini.</p>
    ) : (
      <ul className="pm-at">
        {butir.map((b) => (
          <li key={b.kunci}>
            <span className="tx"><b>{b.judul}</b>{b.rincian && <small>{b.rincian}</small>}</span>
          </li>
        ))}
      </ul>
    )}
  </Kartu>
);

PerluPerhatianPmb.propTypes = {
  butir: PropTypes.arrayOf(PropTypes.shape({ kunci: PropTypes.string.isRequired, judul: PropTypes.string.isRequired, rincian: PropTypes.string })).isRequired,
};

export default PerluPerhatianPmb;
