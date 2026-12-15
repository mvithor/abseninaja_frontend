// Sel bersama tabel rancangan Kinerja Guru: avatar inisial dengan nama, dan bilah persen (`kgBar`).
import PropTypes from 'prop-types';
import { inisialNama } from 'src/apps/admin-sekolah/sesi/aturan';
import 'src/apps/kepala-sekolah/desain/kg.css';
import 'src/apps/kepala-sekolah/desain/ph.css';

/** `mapel`: teks mapel di bawah nama (rancangan: `<small>`); null berarti tidak ada baris kedua. */
export const SelGuru = ({ nama, mapel = null }) => (
  <span className="who" role="cell">
    <span className="ph-av" aria-hidden="true">{inisialNama(nama)}</span>
    <span><b title={nama}>{nama}</b>{mapel && <small>{mapel}</small>}</span>
  </span>
);
SelGuru.propTypes = { nama: PropTypes.string.isRequired, mapel: PropTypes.string };

/** `nada`: '' (baik), 'w' (perlu dipantau), 'r' (rendah). */
export const Bilah = ({ persen, nada = '' }) => (
  <span className={`kg-bar${nada ? ` ${nada}` : ''}`} aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, persen ?? 0))}%` }} /></span>
);
Bilah.propTypes = { persen: PropTypes.number, nada: PropTypes.string };
