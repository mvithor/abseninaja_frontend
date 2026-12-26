import PropTypes from 'prop-types';
import AnakTunggal from './AnakTunggal';
import { PilihAnak } from './komponen';

/** Bilah anak rancangan: tab bila dua anak atau lebih, satu kartu nama bila hanya satu. */
const BilahPilihAnak = ({ daftar, terpilih, onPilih, kelas }) => {
  if (daftar.length > 1) return <PilihAnak daftar={daftar} terpilih={terpilih} onPilih={onPilih} />;
  if (!daftar.length) return null;
  return <AnakTunggal id={daftar[0].id} nama={daftar[0].nama} kelas={kelas} />;
};

BilahPilihAnak.propTypes = { daftar: PropTypes.array.isRequired, terpilih: PropTypes.string, onPilih: PropTypes.func.isRequired, kelas: PropTypes.string };

export default BilahPilihAnak;
