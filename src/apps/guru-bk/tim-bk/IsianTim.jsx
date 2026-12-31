import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { FONT_ISI, PONSEL_BK, useToken } from '../tampilan/tokenBk';

/** Isian dialog Tim BK (rancangan .tm-dlg .fld): label 13px berjarak 8px, antarisian 24px (20px di ponsel). */
export const Isian = ({ label, tambahan, children }) => {
  const t = useToken();
  return (
    <Box sx={{ mb: '16px', '& + &': { mt: '24px', [PONSEL_BK]: { mt: '20px' } } }}>
      <Box sx={{ mb: '8px', font: `600 13px/1.4 ${FONT_ISI}`, [PONSEL_BK]: { fontSize: '12.5px' } }}>
        {label}
        {tambahan && <Box component="span" sx={{ ml: '6px', fontSize: 14, fontWeight: 400, color: t.t5 }}>{tambahan}</Box>}
      </Box>
      {children}
    </Box>
  );
};

Isian.propTypes = { label: PropTypes.string.isRequired, tambahan: PropTypes.string, children: PropTypes.node };

/** Catatan di bawah isian (rancangan .tm-h). */
export const Petunjuk = ({ children }) => {
  const t = useToken();
  return <Box component="p" sx={{ m: '8px 0 0', fontSize: 14, lineHeight: 1.7, color: t.t5 }}>{children}</Box>;
};

Petunjuk.propTypes = { children: PropTypes.node };
