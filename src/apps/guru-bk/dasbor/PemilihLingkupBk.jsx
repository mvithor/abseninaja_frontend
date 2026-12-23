import PropTypes from 'prop-types';
import { LINGKUP } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { Segmen } from '../tampilan/potonganBk';

const OPSI = [
  { nilai: LINGKUP.SAYA, label: 'Kelas Saya' },
  { nilai: LINGKUP.SEMUA, label: 'Semua Kelas' },
];

/**
 * Pemilih lingkup koordinator BK (rancangan .bk-sc), selebar halaman di ponsel.
 * Hanya dirender untuk koordinator.
 */
const PemilihLingkupBk = ({ value, onChange }) => (
  <Segmen opsi={OPSI} value={value} onChange={onChange} penuhDiPonsel tinggi={44} ariaLabel="Lingkup data" />
);

PemilihLingkupBk.propTypes = {
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};

export default PemilihLingkupBk;
