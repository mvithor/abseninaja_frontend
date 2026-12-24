// Bingkai bersama halaman Tugas, Penilaian, dan Nilai guru: desain kepala sekolah dan guru dibatasi ke .kp, lalu kepala
// halaman, galat, dan keadaan memuat atau kosong.
import PropTypes from 'prop-types';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/pg.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import 'src/apps/guru-sekolah/desain/guru.css';
import './penilaian.css';

export const Kepala = ({ judul, sub = [], aksi = null }) => (
  <div className="kepala">
    <div>
      <h1 className="ju">{judul}</h1>
      {sub.length > 0 && <div className="kx-sub">{sub.map((t) => <span key={t}>{t}</span>)}</div>}
    </div>
    {aksi && <div className="pn-aksi">{aksi}</div>}
  </div>
);
Kepala.propTypes = { judul: PropTypes.string.isRequired, sub: PropTypes.arrayOf(PropTypes.string), aksi: PropTypes.node };

export const Kosong = ({ judul, pesan, children }) => (
  <section className="kt gr-card"><div className="kx-ok"><b>{judul}</b><span>{pesan}</span>{children}</div></section>
);
Kosong.propTypes = { judul: PropTypes.string.isRequired, pesan: PropTypes.string, children: PropTypes.node };

export const Memuat = ({ tinggi = [72, 72] }) => (
  <div className="gr-sk" aria-busy="true">
    {tinggi.map((t, i) => <span key={i} className="sk" style={{ height: t, borderRadius: 12 }} />)}
  </div>
);
Memuat.propTypes = { tinggi: PropTypes.arrayOf(PropTypes.number) };

const HalamanPenilaian = ({ judul, keterangan, lebar = false, children }) => (
  <HalamanKepsek judul={judul} keterangan={keterangan}>
    <div className={`ct kx pn${lebar ? ' pn-lebar' : ''}`}>{children}</div>
  </HalamanKepsek>
);
HalamanPenilaian.propTypes = {
  judul: PropTypes.string.isRequired, keterangan: PropTypes.string.isRequired, lebar: PropTypes.bool, children: PropTypes.node,
};

export default HalamanPenilaian;
