// Kerangka dialog bersama dengan kelas gaya isian halaman Waka.
import PropTypes from 'prop-types';
import KerangkaDialog from '../../../components/ui/Dialog.jsx';
import './waka.css';

const DialogWaka = ({ kelas = '', ...lain }) => <KerangkaDialog {...lain} kelas={`wk wk-dlg ${kelas}`.trim()} />;

DialogWaka.propTypes = { kelas: PropTypes.string };

export default DialogWaka;
