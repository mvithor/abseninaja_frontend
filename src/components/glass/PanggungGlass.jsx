import PropTypes from 'prop-types';
import { Box } from '@mui/material';

/**
 * Pembungkus halaman portal. Lapisan kaca (latar gradasi, sudut, bantalan, tema kontrol) sudah dilepas; desain
 * pengganti dikerjakan terpisah. Sengaja TIDAK menyediakan GlassContext, supaya ParentCard, ChildCard, dan
 * komponen pemakai `useGlass()` memakai gaya bakunya.
 *
 * `penuh` (portal wali): latar polos setinggi layar.
 */
const PanggungGlass = ({ children, penuh = false }) => (
  <Box sx={penuh ? { minHeight: '100dvh', bgcolor: 'background.default', borderRadius: 0 } : undefined}>
    {children}
  </Box>
);

PanggungGlass.propTypes = { children: PropTypes.node, penuh: PropTypes.bool };

export default PanggungGlass;
