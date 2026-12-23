import PropTypes from 'prop-types';
import { inisial } from 'src/layouts/admin-sekolah/gayaBersama';
import { PilihAnak } from './komponen';
import './bilahPilihAnak.css';

/** Bilah anak rancangan: tab bila dua anak atau lebih, satu kartu nama bila hanya satu. */
const BilahPilihAnak = ({ daftar, terpilih, onPilih, kelas }) => {
  if (daftar.length > 1) return <PilihAnak daftar={daftar} terpilih={terpilih} onPilih={onPilih} />;
  if (!daftar.length) return null;
  return (
    <div className="kidone">
      <span className="avt" aria-hidden="true">{inisial(daftar[0].nama)}</span>
      <span>
        <b>{daftar[0].nama}</b>
        {kelas && <small>{kelas}</small>}
      </span>
    </div>
  );
};

BilahPilihAnak.propTypes = { daftar: PropTypes.array.isRequired, terpilih: PropTypes.string, onPilih: PropTypes.func.isRequired, kelas: PropTypes.string };

export default BilahPilihAnak;
