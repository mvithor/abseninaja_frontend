// Sel bersama tabel rancangan Kinerja Guru: avatar inisial dengan nama, dan bilah persen (`kgBar`).
import PropTypes from 'prop-types';
import { inisialNama } from 'src/apps/admin-sekolah/sesi/aturan';
import 'src/apps/kepala-sekolah/desain/kg.css';
import 'src/apps/kepala-sekolah/desain/ph.css';

export const SelGuru = ({ nama }) => (
  <span className="who" role="cell">
    <span className="ph-av" aria-hidden="true">{inisialNama(nama)}</span>
    <span><b title={nama}>{nama}</b></span>
  </span>
);
SelGuru.propTypes = { nama: PropTypes.string.isRequired };

/** `nada`: '' (baik), 'w' (perlu dipantau), 'r' (rendah). */
export const Bilah = ({ persen, nada = '' }) => (
  <span className={`kg-bar${nada ? ` ${nada}` : ''}`} aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, persen ?? 0))}%` }} /></span>
);
Bilah.propTypes = { persen: PropTypes.number, nada: PropTypes.string };
