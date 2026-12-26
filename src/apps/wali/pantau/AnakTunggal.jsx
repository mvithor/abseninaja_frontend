import PropTypes from 'prop-types';
import { useRingkasanAnak } from 'src/apps/wali/dasbor/useAgregat';
import { inisial } from 'src/layouts/admin-sekolah/gayaBersama';
import './bilahPilihAnak.css';

/** Kartu identitas bila hanya satu anak: nama, kelas, dan wali kelas (dicocokkan lewat id anak). */
const AnakTunggal = ({ id, nama, kelas }) => {
  const waliKelas = useRingkasanAnak()[id]?.waliKelas;
  const ket = [kelas, waliKelas && `Wali kelas ${waliKelas}`].filter(Boolean).join(' · ');
  return (
    <div className="kidone">
      <span className="avt" aria-hidden="true">{inisial(nama)}</span>
      <div>
        <b>{nama}</b>
        {ket && <small>{ket}</small>}
      </div>
    </div>
  );
};
AnakTunggal.propTypes = { id: PropTypes.string, nama: PropTypes.string.isRequired, kelas: PropTypes.string };

export default AnakTunggal;
