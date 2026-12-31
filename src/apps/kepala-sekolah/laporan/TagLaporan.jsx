// Penanda kecil (.lb-tg): w = perlu perhatian atau sementara, i = informasi atau selesai.
import PropTypes from 'prop-types';
import IkonLaporan from './IkonLaporan';

const TagLaporan = ({ jenis, teks, ikon }) => (
  <span className={`lb-tg ${jenis}`}>
    {ikon && <IkonLaporan nama={ikon} s={14} w={2} />}
    {teks}
  </span>
);

TagLaporan.propTypes = { jenis: PropTypes.oneOf(['w', 'i']).isRequired, teks: PropTypes.string.isRequired, ikon: PropTypes.string };

export default TagLaporan;
