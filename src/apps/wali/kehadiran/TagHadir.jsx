import PropTypes from 'prop-types';
import { NAMA_STATUS } from './dataKehadiran';
import { GAYA_STATUS } from './gayaStatus';

/** Tag status kehadiran; teks selalu ada, warna dan ikon hanya penguat. */
const TagHadir = ({ kode, label }) => {
  if (!kode) return null;
  const { kelas, Ikon } = GAYA_STATUS[kode] || GAYA_STATUS.lain;
  return (
    <span className={`tg ${kelas}`.trim()}>
      <Ikon size={14} stroke={2} aria-hidden="true" />
      {label || NAMA_STATUS[kode]}
    </span>
  );
};
TagHadir.propTypes = { kode: PropTypes.string, label: PropTypes.string };

export default TagHadir;
