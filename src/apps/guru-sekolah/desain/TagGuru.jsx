// Tag status kecil rancangan (ph-tg): nada dan ikon dari modul murni.
import PropTypes from 'prop-types';
import IkonGuru from './IkonGuru';
import { gayaTag } from './tagKategori';

const TagGuru = ({ nada = null, ikon = null, teks }) => (
  <span className="ph-tg" style={gayaTag(nada)}>{ikon && <IkonGuru nama={ikon} s={14} w={2} />}{teks}</span>
);

TagGuru.propTypes = { nada: PropTypes.string, ikon: PropTypes.string, teks: PropTypes.string.isRequired };

export default TagGuru;
