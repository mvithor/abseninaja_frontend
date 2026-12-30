// Portal Admin Kantin memakai kerangka desain terbaru (KerangkaAdmin: sidebar, bilah atas, laci responsif, tema terang).
import PropTypes from 'prop-types';
import KerangkaAdmin from 'src/layouts/admin-sekolah/KerangkaAdmin';
import { PORTAL_KANTIN } from './portalKantin.js';

const KerangkaKantin = ({ halaman }) => <KerangkaAdmin halaman={halaman} portal={PORTAL_KANTIN} />;

KerangkaKantin.propTypes = { halaman: PropTypes.node.isRequired };

export default KerangkaKantin;
