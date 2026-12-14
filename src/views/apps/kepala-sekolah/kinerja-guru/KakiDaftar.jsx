// Kaki daftar rancangan (`kgMore`): 10 baris dulu, lalu "Tampilkan semua".
import PropTypes from 'prop-types';
import 'src/apps/kepala-sekolah/desain/kh.css';
import { BARIS_AWAL } from './useBarisTampil';

const KakiDaftar = ({ tampil, semua, alih, jumlah }) => (jumlah <= BARIS_AWAL ? null : (
  <div className="kh-ft">
    <span className="kx-fo" style={{ margin: 0 }}>{semua ? `Menampilkan semua ${jumlah} guru.` : `Menampilkan ${tampil.length} dari ${jumlah} guru.`}</span>
    <button type="button" className="kx-lk" onClick={alih}>{semua ? 'Tampilkan lebih sedikit' : `Tampilkan semua ${jumlah} guru`}</button>
  </div>
));
KakiDaftar.propTypes = { tampil: PropTypes.array.isRequired, semua: PropTypes.bool.isRequired, alih: PropTypes.func.isRequired, jumlah: PropTypes.number.isRequired };

export default KakiDaftar;
