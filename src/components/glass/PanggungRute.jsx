import { Outlet } from 'react-router-dom';
import { Box } from '@mui/material';
import PanggungGlass from './PanggungGlass';

/**
 * Elemen rute tanpa path yang membungkus seluruh halaman sebuah portal dengan PanggungGlass. Satu titik pasang:
 * semua ParentCard, tabel, input, dan Paper outlined di halaman anak otomatis mengikuti tema kaca.
 */
const PanggungRute = () => (
  <Box sx={{ pb: 5 }}>
    <PanggungGlass>
      <Outlet />
    </PanggungGlass>
  </Box>
);

export default PanggungRute;
