import PropTypes from 'prop-types';
import { STATUS_TENGGAT } from '../aturanTenggat.js';

// Tulisan saja: rancangan menyembunyikan ikon di label status.
const LabelTenggat = ({ status }) => <span className={`tg-st s${status}`}>{STATUS_TENGGAT[status]}</span>;
LabelTenggat.propTypes = { status: PropTypes.oneOf(Object.keys(STATUS_TENGGAT)).isRequired };

export default LabelTenggat;
