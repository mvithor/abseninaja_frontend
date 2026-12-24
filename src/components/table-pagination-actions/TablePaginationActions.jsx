import PropTypes from 'prop-types';
import { Box, IconButton } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { IconChevronLeft, IconChevronRight, IconChevronsLeft, IconChevronsRight } from '@tabler/icons-react';

// Tombol halaman rancangan: pertama, sebelumnya, berikutnya, terakhir; 36 px bersudut 6 (area sentuh 44 px). Terpasang
// bawaan di semua TablePagination lewat tema.
const GAYA = {
  width: 36, height: 36, p: 0, borderRadius: '6px', color: 'text.secondary', position: 'relative',
  '&::after': { content: '""', position: 'absolute', inset: '-4px' },
  '&.Mui-disabled': { opacity: 0.4, color: 'text.secondary' },
};

export default function TablePaginationActions({ count, page, rowsPerPage, onPageChange }) {
  const rtl = useTheme().direction === 'rtl';
  const sekarang = typeof page === 'number' ? page : 0;
  const akhir = rowsPerPage > 0 ? Math.max(0, Math.ceil(count / rowsPerPage) - 1) : 0;
  const Awal = rtl ? IconChevronsRight : IconChevronsLeft;
  const Kiri = rtl ? IconChevronRight : IconChevronLeft;
  const Kanan = rtl ? IconChevronLeft : IconChevronRight;
  const Ujung = rtl ? IconChevronsLeft : IconChevronsRight;
  const tombol = (label, Ikon, tujuan, mati) => (
    <IconButton onClick={(e) => onPageChange(e, tujuan)} disabled={mati} aria-label={label} sx={GAYA}>
      <Ikon size={18} stroke={1.6} aria-hidden="true" />
    </IconButton>
  );

  return (
    <Box sx={{ display: 'flex', flexShrink: 0, gap: '4px', ml: '8px' }}>
      {tombol('halaman pertama', Awal, 0, sekarang === 0)}
      {tombol('halaman sebelumnya', Kiri, sekarang - 1, sekarang === 0)}
      {tombol('halaman berikutnya', Kanan, sekarang + 1, sekarang >= akhir)}
      {tombol('halaman terakhir', Ujung, akhir, sekarang >= akhir)}
    </Box>
  );
}

TablePaginationActions.propTypes = {
  count: PropTypes.number.isRequired,
  onPageChange: PropTypes.func.isRequired,
  page: PropTypes.number.isRequired,
  rowsPerPage: PropTypes.number.isRequired,
};
