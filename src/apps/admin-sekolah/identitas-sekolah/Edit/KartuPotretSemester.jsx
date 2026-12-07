import PropTypes from 'prop-types';
import ParentCard from 'src/components/shared/ParentCard';

const KartuPotretSemester = () => <ParentCard title="Tanda tangan rekap per semester" />;

KartuPotretSemester.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
};

export default KartuPotretSemester;
