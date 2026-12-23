import PropTypes from 'prop-types';
import { IconAlertCircle } from '@tabler/icons-react';

// Satu isian: label, kontrol, lalu pesan galat atau keterangan. `id` dipakai untuk menggulir ke isian yang salah.
// `grup` = kontrolnya sekumpulan tombol (bukan satu isian), jadi labelnya bukan <label>.
const PertanyaanBlok = ({ id, judul, bantuan, galat, penuh = false, grup = false, htmlFor, children }) => (
  <div id={id} className={`daf${penuh ? ' penuh' : ''}${galat ? ' bad' : ''}`}>
    {grup ? <span className="daf-l">{judul}</span> : <label className="daf-l" htmlFor={htmlFor}>{judul}</label>}
    {children}
    {galat ? (
      <p className="daer" role="alert">
        <IconAlertCircle size={15} aria-hidden="true" />
        {galat}
      </p>
    ) : (
      bantuan && <p className="dah">{bantuan}</p>
    )}
  </div>
);

PertanyaanBlok.propTypes = {
  id: PropTypes.string.isRequired,
  judul: PropTypes.string.isRequired,
  bantuan: PropTypes.string,
  galat: PropTypes.string,
  penuh: PropTypes.bool,
  grup: PropTypes.bool,
  htmlFor: PropTypes.string,
  children: PropTypes.node,
};

export default PertanyaanBlok;
