import { Outlet } from 'react-router-dom';
import { Box } from '@mui/material';

/**
 * Elemen rute tanpa path di Router. Tinggal memberi jarak bawah (layout utama tidak memberikannya).
 */
const PanggungRute = () => (
  <Box sx={{ pb: 5 }}>
    <Outlet />
  </Box>
);

export default PanggungRute;
