// Tabler tidak punya lingkaran berisi segitiga putar; sama dengan ikon di lencana status (PenandaStatus).
import PropTypes from 'prop-types';

const IkonBerlangsung = ({ size, stroke }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3a9 9 0 1 0 0.01 0M10 8.5v7l6-3.5z" />
  </svg>
);

IkonBerlangsung.propTypes = { size: PropTypes.number.isRequired, stroke: PropTypes.number.isRequired };

export default IkonBerlangsung;
