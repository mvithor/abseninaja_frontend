import PropTypes from 'prop-types';
import {
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from '@mui/material';

/** Tabel laporan sederhana; bergeser mendatar di layar sempit. `kolom`: { kunci, label, angka?, isi(baris) }. */
const TabelLaporan = ({
  label, kolom, baris, kunciBaris,
}) => (
  <TableContainer sx={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label={label}>
    <Table size="small" aria-label={label}>
      <TableHead>
        <TableRow>
          {kolom.map((k) => (
            <TableCell key={k.kunci} align={k.angka ? 'right' : 'left'} sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{k.label}</TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {baris.map((b, i) => (
          <TableRow key={kunciBaris(b, i)} hover>
            {kolom.map((k) => <TableCell key={k.kunci} align={k.angka ? 'right' : 'left'}>{k.isi(b)}</TableCell>)}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </TableContainer>
);

TabelLaporan.propTypes = {
  label: PropTypes.string.isRequired,
  kolom: PropTypes.arrayOf(PropTypes.shape({
    kunci: PropTypes.string.isRequired, label: PropTypes.string.isRequired, angka: PropTypes.bool, isi: PropTypes.func.isRequired,
  })).isRequired,
  baris: PropTypes.arrayOf(PropTypes.object).isRequired,
  kunciBaris: PropTypes.func.isRequired,
};

export default TabelLaporan;
