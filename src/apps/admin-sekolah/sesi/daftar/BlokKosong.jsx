// Blok keadaan (.sx-em): ikon, judul, keterangan, paling banyak satu aksi. Gayanya dari wadah daftar (gayaKosong).
import PropTypes from 'prop-types';

const BlokKosong = ({ ikon, judul, teks, aksi = null, ringkas = false, galat = false }) => {
  // Komponen ikon dari pemanggil.
  const Ikon = ikon;
  return (
    <div className={`sx-em${ringkas ? ' sx-xs' : ''}${galat ? ' sx-er' : ''}`} role={galat ? 'alert' : 'status'}>
      <div className="sx-ei" aria-hidden="true"><Ikon size={28} stroke={1.5} /></div>
      <h2>{judul}</h2>
      <p>{teks}</p>
      {aksi && <div className="sx-ea">{aksi}</div>}
    </div>
  );
};

BlokKosong.propTypes = {
  ikon: PropTypes.elementType.isRequired,
  judul: PropTypes.string.isRequired,
  teks: PropTypes.string.isRequired,
  aksi: PropTypes.node,
  ringkas: PropTypes.bool,
  galat: PropTypes.bool,
};

export default BlokKosong;
