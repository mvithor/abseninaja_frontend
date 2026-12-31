import { useId } from 'react';
import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { warnaRingkasan } from '../ringkasan/gayaRingkasan';

/** Satu langkah di tab Rapor (RDM): judul h3, keterangan singkat, lalu isinya. */
export default function Bagian({ judul, keterangan, children }) {
  const w = warnaRingkasan(useTheme());
  const id = useId();
  return (
    <Box component="section" aria-labelledby={id} sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0, borderTop: `1px solid ${w.garis}`, pt: 2.5, borderRadius: 0 }}>
      <Box>
        <Typography id={id} component="h3" sx={{ fontSize: '1.0625rem', fontWeight: 600, lineHeight: 1.5, color: w.ink, m: 0 }}>{judul}</Typography>
        {keterangan && <Typography sx={{ mt: 0.5, fontSize: 14, lineHeight: 1.5, color: w.sekunder, maxWidth: '80ch' }}>{keterangan}</Typography>}
      </Box>
      {children}
    </Box>
  );
}

Bagian.propTypes = {
  judul: PropTypes.string.isRequired,
  keterangan: PropTypes.node,
  children: PropTypes.node,
};
