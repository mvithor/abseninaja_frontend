// Hasil kiriman terakhir: berhasil atau keterangan (status), penolakan (alert). Teks penolakan dari server.
import PropTypes from 'prop-types';

const PesanSimpan = ({ hasil = null }) => {
  if (!hasil) return null;
  if (hasil.jenis === 'galat') return <div className="kx-er ia-pesan" role="alert">{hasil.pesan}</div>;
  return <div className={`gp-note ia-pesan ${hasil.jenis === 'berhasil' ? 'strong' : 'mute'}`} role="status"><p>{hasil.pesan}</p></div>;
};

PesanSimpan.propTypes = { hasil: PropTypes.shape({ jenis: PropTypes.string, pesan: PropTypes.string }) };

export default PesanSimpan;
