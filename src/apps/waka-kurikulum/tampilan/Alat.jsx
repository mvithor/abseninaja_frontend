// Kendali yang dipakai lebih dari satu halaman: kolom cari (.wcari), pilihan bersegmen berhitungan, dan avatar inisial.
import PropTypes from 'prop-types';
import { inisial } from '../../../layouts/admin-sekolah/gayaBersama.js';
import IkonWaka from './IkonWaka.jsx';

export const KolomCari = ({ nilai, onUbah, petunjuk, label, kelas = '' }) => (
  <label className={`wcari ${kelas}`.trim()}>
    <IkonWaka nama="cari" />
    <input type="search" value={nilai} onChange={(e) => onUbah(e.target.value)} placeholder={petunjuk} aria-label={label} />
  </label>
);
KolomCari.propTypes = {
  nilai: PropTypes.string.isRequired, onUbah: PropTypes.func.isRequired, petunjuk: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired, kelas: PropTypes.string,
};

/** `opsi`: `[{ nilai, label, jumlah? }]`. */
export const Segmen = ({ opsi, nilai, onPilih, label }) => (
  <div className="wseg-pilih" role="group" aria-label={label}>
    {opsi.map((o) => (
      <button type="button" key={o.nilai} aria-pressed={o.nilai === nilai} onClick={() => onPilih(o.nilai)}>
        {o.label}
        {o.jumlah !== undefined && <span>{o.jumlah}</span>}
      </button>
    ))}
  </div>
);
Segmen.propTypes = {
  opsi: PropTypes.arrayOf(PropTypes.shape({
    nilai: PropTypes.string.isRequired, label: PropTypes.string.isRequired, jumlah: PropTypes.number,
  })).isRequired,
  nilai: PropTypes.string.isRequired,
  onPilih: PropTypes.func.isRequired,
  label: PropTypes.string.isRequired,
};

export const AvatarGuru = ({ nama, kecil = false }) => (
  <span className={kecil ? 'avt s' : 'avt'} aria-hidden="true">{inisial(nama)}</span>
);
AvatarGuru.propTypes = { nama: PropTypes.string, kecil: PropTypes.bool };
