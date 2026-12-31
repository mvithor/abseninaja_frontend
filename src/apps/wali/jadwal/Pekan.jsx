import PropTypes from 'prop-types';
import { IconCalendar } from '@tabler/icons-react';
import { rentangTanggal } from './dataJadwal';

/** "Pekan ini 21 – 25 Des 2026" di kanan bilah anak. */
const Pekan = ({ pekan }) => (
  <div className="sem">
    <IconCalendar size={18} stroke={1.8} aria-hidden="true" />
    <span>{pekan.depan ? 'Pekan depan' : 'Pekan ini'}</span>
    <small>{rentangTanggal(pekan.hari[0].iso, pekan.hari.at(-1).iso)}</small>
  </div>
);
Pekan.propTypes = { pekan: PropTypes.object.isRequired };

export default Pekan;
