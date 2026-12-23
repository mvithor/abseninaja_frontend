import PropTypes from 'prop-types';
import { tanggalRingkas } from 'src/components/dashboard-guru-bk/bkUi';
import { Tag } from '../tampilan/potonganBk';
import { telatHari } from './hitungBk';

/** Tanggal tindak lanjut: "Terlambat N hari", "Hari ini", "3 Feb", atau "Tanpa tanggal". */
const TagTenggat = ({ tanggal, hariIni }) => {
  const telat = tanggal ? telatHari(tanggal, hariIni) : 0;
  if (telat > 0) return <Tag>Terlambat {telat} hari</Tag>;
  return <Tag nada="netral">{!tanggal ? 'Tanpa tanggal' : tanggal === hariIni ? 'Hari ini' : tanggalRingkas(tanggal)}</Tag>;
};

TagTenggat.propTypes = { tanggal: PropTypes.string, hariIni: PropTypes.string.isRequired };

export default TagTenggat;
