// Penanda kecil Laporan Kalender (.lk-tg): w = peringatan atau berjalan, i = selesai atau tatap muka, nn = libur atau tidak efektif, b = belum.
import PropTypes from 'prop-types';
import IkonLaporan from '../IkonLaporan';

const TagKalender = ({ tag }) => (
  <span className={`lk-tg ${tag.jenis}`}>
    {tag.ikon && <IkonLaporan nama={tag.ikon} s={14} w={2} />}
    {tag.teks}
  </span>
);

TagKalender.propTypes = { tag: PropTypes.shape({ jenis: PropTypes.string, teks: PropTypes.string, ikon: PropTypes.string }).isRequired };

export default TagKalender;
