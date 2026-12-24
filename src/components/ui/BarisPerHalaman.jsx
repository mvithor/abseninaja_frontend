// Kaki daftar rancangan: menu baris per halaman di kiri; rentang dan tombol halaman di kanan. Untuk daftar yang bukan
// TablePagination (kartu, tabel rancangan). `halaman` mulai 0; `perHalaman` -1 = semua.
import PropTypes from 'prop-types';
import { Box, MenuItem, Select } from '@mui/material';
import { MEDIA } from '../../theme/admin/token.js';
import TablePaginationActions from '../table-pagination-actions/TablePaginationActions.jsx';
import { PILIHAN_BARIS_PER_HALAMAN, rentangBaris } from './barisPerHalaman.js';

const BarisPerHalaman = ({ total, halaman, perHalaman, onHalaman, onPerHalaman, label = 'Baris per halaman' }) => (
  <Box
    sx={{
      display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px 12px', mt: '8px',
      fontSize: 14, color: 'text.secondary',
      [MEDIA.ponsel]: { justifyContent: 'center' },
    }}
  >
    <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <Box component="span" sx={{ [MEDIA.ponsel]: { display: 'none' } }}>{label}</Box>
      <Select
        size="small"
        value={perHalaman}
        onChange={(e) => onPerHalaman(Number(e.target.value))}
        inputProps={{ 'aria-label': label }}
        SelectDisplayProps={{ 'aria-label': label }}
        MenuProps={{ anchorOrigin: { vertical: 'top', horizontal: 'left' }, transformOrigin: { vertical: 'bottom', horizontal: 'left' } }}
        // Kelas ditulis ganda: aturan bawaan MUI (`min-height: 1.4375em`) sama kuatnya dan menang bila tidak.
        sx={{ width: 84, fontSize: 13, '& .MuiSelect-select.MuiSelect-select': { minHeight: 36, display: 'flex', alignItems: 'center', py: 0 } }}
      >
        {PILIHAN_BARIS_PER_HALAMAN.map((p) => {
          const nilai = p.value ?? p;
          return <MenuItem key={nilai} value={nilai} sx={{ fontSize: 13 }}>{p.label ?? p}</MenuItem>;
        })}
      </Select>
    </Box>
    <Box sx={{ display: 'flex', alignItems: 'center', ml: 'auto', [MEDIA.ponsel]: { ml: 0 } }}>
      <Box component="span" sx={{ fontVariantNumeric: 'tabular-nums' }} aria-live="polite">
        {rentangBaris({ total, halaman, perHalaman })}
      </Box>
      <TablePaginationActions
        count={total}
        page={halaman}
        rowsPerPage={perHalaman < 0 ? Math.max(1, total) : perHalaman}
        onPageChange={(_e, tujuan) => onHalaman(tujuan)}
      />
    </Box>
  </Box>
);

BarisPerHalaman.propTypes = {
  total: PropTypes.number.isRequired,
  halaman: PropTypes.number.isRequired,
  perHalaman: PropTypes.number.isRequired,
  onHalaman: PropTypes.func.isRequired,
  onPerHalaman: PropTypes.func.isRequired,
  label: PropTypes.string,
};

export default BarisPerHalaman;
