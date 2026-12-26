// Penanda status rancangan: segmen per dokumen (.wseg), batang kelengkapan (.wpb), dan legendanya (.wlg2). Dipakai daftar guru
// dan rincian guru.
import PropTypes from 'prop-types';
import './segmen.css';

const LEGENDA = [
  ['D', 'disetujui', 'Disetujui'], ['M', 'menunggu_validasi', 'Menunggu validasi'], ['R', 'perlu_revisi', 'Perlu revisi'],
  ['B', 'belum_unggah', 'Belum diunggah'],
];

/** `huruf`: larik 'D' | 'M' | 'R' | 'B', satu segmen per butir. */
export const Segmen = ({ huruf }) => (
  <span className="wseg" aria-hidden="true">
    {huruf.map((h, i) => <i key={i} className={`s${h}`} />)}
  </span>
);
Segmen.propTypes = { huruf: PropTypes.arrayOf(PropTypes.string).isRequired };

export const BatangLengkap = ({ r }) => (
  <span className="wpb wpb-t" aria-hidden="true">
    {LEGENDA.slice(0, 3).map(([h, kunci]) => (r?.[kunci]
      ? <i key={h} className={`s${h}`} style={{ width: `${(r[kunci] / (r.total || 1)) * 100}%` }} />
      : null))}
  </span>
);
BatangLengkap.propTypes = { r: PropTypes.object };

export const LegendaSegmen = ({ r }) => (
  <ul className="wlg2" aria-label="Keterangan segmen">
    {LEGENDA.map(([h, kunci, label]) => (
      <li key={h}>
        <Segmen huruf={[h]} />
        <span>{label}</span>
        <b>{r?.[kunci] ?? 0}</b>
      </li>
    ))}
  </ul>
);
LegendaSegmen.propTypes = { r: PropTypes.object };
