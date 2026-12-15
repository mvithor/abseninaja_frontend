// Bentuk prop kelompok Bantuan (hasil `susunBantuan`).
import PropTypes from 'prop-types';

const BUTIR = PropTypes.shape({
  id: PropTypes.string.isRequired,
  judul: PropTypes.string.isRequired,
  arti: PropTypes.string,
  rumus: PropTypes.string,
  sumber: PropTypes.string,
  catatan: PropTypes.string,
});
export const BENTUK_KELOMPOK = PropTypes.arrayOf(PropTypes.shape({
  kunci: PropTypes.string.isRequired, judul: PropTypes.string.isRequired, deskripsi: PropTypes.string, butir: PropTypes.arrayOf(BUTIR).isRequired,
}));
