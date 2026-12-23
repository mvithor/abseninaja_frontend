// Potongan bersama isi laci pengaduan (rancangan .ad-c, .fld, .txa, .ad-dr .btn-*).
import PropTypes from 'prop-types';
import { Box, InputBase } from '@mui/material';
import { FONT_ISI, FONT_JUDUL, PONSEL_BK, RADIUS, useToken } from '../../tampilan/tokenBk';

/** Satu bagian detail; bagian berikutnya dipisah garis. */
export const Bagian = ({ judul, children }) => {
  const t = useToken();
  return (
    <Box
      component="section"
      sx={{ minWidth: 0, borderRadius: '0px', '& + &': { mt: '24px', pt: '24px', borderTop: `1px solid ${t.garis}` } }}
    >
      {judul && (
        <Box component="h3" sx={{ m: '0 0 16px', font: `600 15px/1.5 ${FONT_JUDUL}`, color: t.t9 }}>{judul}</Box>
      )}
      {children}
    </Box>
  );
};
Bagian.propTypes = { judul: PropTypes.string, children: PropTypes.node };

export const Isian = ({ label, untuk, children, sx }) => (
  <Box sx={{ mb: '16px', minWidth: 0, ...sx }}>
    <Box component="label" htmlFor={untuk} sx={{ display: 'block', mb: '8px', font: `600 13px/1.4 ${FONT_ISI}` }}>
      {label}
    </Box>
    {children}
  </Box>
);
Isian.propTypes = { label: PropTypes.node.isRequired, untuk: PropTypes.string, children: PropTypes.node, sx: PropTypes.object };

/** Isian teks bertingkat (rancangan .txa). */
export const IsianTeks = ({ baris = 3, sx, ...lainnya }) => {
  const t = useToken();
  return (
    <InputBase
      multiline
      rows={baris}
      fullWidth
      {...lainnya}
      sx={{
        alignItems: 'flex-start',
        p: '10px 14px',
        border: `1px solid ${t.t4}`,
        borderRadius: `${RADIUS}px`,
        bgcolor: t.kertas,
        color: t.t9,
        font: `400 14px/1.5 ${FONT_ISI}`,
        '&:hover': { borderColor: t.t7 },
        '&.Mui-focused': { borderColor: t.m500, boxShadow: `0 0 0 3px ${t.m100}` },
        '& textarea': { p: 0, resize: 'vertical' },
        '& textarea::placeholder': { color: t.t5, opacity: 1 },
        [PONSEL_BK]: { fontSize: '16px' },
        ...sx,
      }}
    />
  );
};
IsianTeks.propTypes = { baris: PropTypes.number, sx: PropTypes.object };
