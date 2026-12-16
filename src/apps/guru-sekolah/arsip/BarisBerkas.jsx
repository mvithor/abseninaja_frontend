// Satu baris berkas rekap (rancangan gaRowB): ikon jenis, judul, "siapa", dan tombol unduh PDF. Baris yang datanya belum
// ada tampil redup dengan alasannya. Tanpa kotak centang: pilih banyak belum ada di backend.
import PropTypes from 'prop-types';
import IkonGuru, { TiGuru } from '../desain/IkonGuru';

const IKON_JENIS = Object.freeze({ jurnal: 'book', absensi: 'cal', nilai: 'lst' });

const BarisBerkas = ({ unit }) => {
  if (!unit.ok) {
    return (
      <li className="ga-lr off">
        <TiGuru nama={IKON_JENIS[unit.c]} />
        <span className="tx"><b>{unit.judul}</b><small>{unit.siapa}</small></span>
        <span className="ga-no" title={unit.alasan}><IkonGuru nama="no" s={16} w={1.8} />{unit.alasan}</span>
      </li>
    );
  }
  return (
    <li className="ga-lr">
      <TiGuru nama={IKON_JENIS[unit.c]} />
      <span className="tx"><b>{unit.judul}</b><small>{`${unit.siapa} · PDF`}</small></span>
    </li>
  );
};

BarisBerkas.propTypes = {
  unit: PropTypes.shape({
    c: PropTypes.string.isRequired, ok: PropTypes.bool.isRequired, judul: PropTypes.string.isRequired,
    siapa: PropTypes.string.isRequired, alasan: PropTypes.string,
  }).isRequired,
};

export default BarisBerkas;
