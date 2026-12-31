// Tombol halaman rancangan: pertama, sebelumnya, berikutnya, terakhir; 36 px bersudut 6 (area sentuh 44 px). Terpasang
// bawaan di semua TablePagination lewat tema. Tanpa JSX supaya modul tema bisa dimuat Node apa adanya.
import { createElement } from 'react';
import PropTypes from 'prop-types';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import { useTheme } from '@mui/material/styles';
import { IconChevronLeft, IconChevronRight, IconChevronsLeft, IconChevronsRight } from '@tabler/icons-react';

const GAYA = {
  width: 36, height: 36, p: 0, borderRadius: '6px', color: 'text.secondary', position: 'relative',
  '&::after': { content: '""', position: 'absolute', inset: '-4px' },
  '&.Mui-disabled': { opacity: 0.4, color: 'text.secondary' },
};

export default function TablePaginationActions({ count, page, rowsPerPage, onPageChange }) {
  const rtl = useTheme().direction === 'rtl';
  const sekarang = typeof page === 'number' ? page : 0;
  const akhir = rowsPerPage > 0 ? Math.max(0, Math.ceil(count / rowsPerPage) - 1) : 0;
  const tombol = (label, Ikon, tujuan, mati) => createElement(
    IconButton,
    { onClick: (e) => onPageChange(e, tujuan), disabled: mati, 'aria-label': label, sx: GAYA },
    createElement(Ikon, { size: 18, stroke: 1.6, 'aria-hidden': 'true' }),
  );

  return createElement(
    Box,
    { sx: { display: 'flex', flexShrink: 0, gap: '4px', ml: '8px' } },
    tombol('halaman pertama', rtl ? IconChevronsRight : IconChevronsLeft, 0, sekarang === 0),
    tombol('halaman sebelumnya', rtl ? IconChevronRight : IconChevronLeft, sekarang - 1, sekarang === 0),
    tombol('halaman berikutnya', rtl ? IconChevronLeft : IconChevronRight, sekarang + 1, sekarang >= akhir),
    tombol('halaman terakhir', rtl ? IconChevronsLeft : IconChevronsRight, akhir, sekarang >= akhir),
  );
}

TablePaginationActions.propTypes = {
  count: PropTypes.number.isRequired,
  onPageChange: PropTypes.func.isRequired,
  page: PropTypes.number.isRequired,
  rowsPerPage: PropTypes.number.isRequired,
};
