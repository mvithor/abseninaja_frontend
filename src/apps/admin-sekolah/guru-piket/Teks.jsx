// Potongan teks layar guru piket.
import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import { IconAlertTriangle } from '@tabler/icons-react';

/** Peringatan dengan ikon dan teks, bukan warna saja. */
export const Penanda = ({ children }) => (
  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: '6px', mt: 0.5 }}>
    <Box component="span" sx={(t) => ({ display: 'flex', flex: '0 0 14px', mt: '3px', color: t.admin.status.alpa })}>
      <IconAlertTriangle size={14} stroke={2} aria-hidden="true" />
    </Box>
    <Typography variant="body2" component="span">{children}</Typography>
  </Box>
);
Penanda.propTypes = { children: PropTypes.node.isRequired };

export const Keterangan = ({ children }) => (
  <Typography variant="body2" component="p" color="textSecondary">{children}</Typography>
);
Keterangan.propTypes = { children: PropTypes.node.isRequired };

export const Utama = ({ children }) => <Typography variant="subtitle2" component="p">{children}</Typography>;
Utama.propTypes = { children: PropTypes.node.isRequired };
