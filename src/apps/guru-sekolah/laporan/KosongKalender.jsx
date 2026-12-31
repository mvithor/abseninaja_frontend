// Keadaan kosong kalender dengan kalimat sendiri (gaya sama dengan keadaan kosong layar kepala sekolah).
import PropTypes from 'prop-types';
import IkonLaporan from '../../kepala-sekolah/laporan/IkonLaporan';

const KosongKalender = ({ judul, pesan }) => (
  <div className="kx-ok">
    <span className="ico"><IkonLaporan nama="cal" s={22} w={1.8} /></span>
    <b>{judul}</b>
    <span>{pesan}</span>
  </div>
);

KosongKalender.propTypes = { judul: PropTypes.string.isRequired, pesan: PropTypes.string.isRequired };

export default KosongKalender;
