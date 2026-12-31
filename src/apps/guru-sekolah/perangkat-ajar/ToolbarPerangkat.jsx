// Pencarian dan segmen status dengan jumlah (rancangan gpTool). Segmen selain Semua dan Disetujui disembunyikan pada
// semester arsip, karena tidak ada yang bisa ditindaklanjuti.
import PropTypes from 'prop-types';
import IkonGuru from '../desain/IkonGuru';

const SEGMEN = [
  ['semua', 'Semua'], ['belum_unggah', 'Belum Unggah'], ['terkunci', 'Terkunci'], ['perlu_revisi', 'Perlu Revisi'],
  ['menunggu_validasi', 'Menunggu Validasi'], ['disetujui', 'Disetujui'],
];

const ToolbarPerangkat = ({ q, onUbahQ, penyaring, onUbahPenyaring, jumlah, arsip }) => (
  <div className="gp-tool">
    <label className="pg-q">
      <span className="vh">Cari mapel, kelas, atau jenis</span>
      <IkonGuru nama="search" s={18} />
      <input type="search" placeholder="Cari mapel, kelas, atau jenis" value={q} autoComplete="off" onChange={(e) => onUbahQ(e.target.value)} />
    </label>
    <div className="kx-seg gr-fl" role="group" aria-label="Penyaring status">
      {SEGMEN.filter(([k]) => !arsip || k === 'semua' || k === 'disetujui').map(([k, label]) => (
        <button key={k} type="button" aria-pressed={penyaring === k} onClick={() => onUbahPenyaring(k)}>
          {label}<span className="n">{jumlah[k]}</span>
        </button>
      ))}
    </div>
  </div>
);

ToolbarPerangkat.propTypes = {
  q: PropTypes.string.isRequired,
  onUbahQ: PropTypes.func.isRequired,
  penyaring: PropTypes.string.isRequired,
  onUbahPenyaring: PropTypes.func.isRequired,
  jumlah: PropTypes.objectOf(PropTypes.number).isRequired,
  arsip: PropTypes.bool,
};

export default ToolbarPerangkat;
