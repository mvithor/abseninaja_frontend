import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { IconLock } from '@tabler/icons-react';
import { FONT_ISI, FONT_JUDUL, PONSEL_BK, TUMPUK_BK, useToken } from './tokenBk';

export const TEKS_RAHASIA = 'Data rahasia: hanya guru BK yang dapat melihat halaman ini';

/**
 * Kepala halaman (rancangan .kepala): judul, subjudul, penanda data rahasia, dan aksi di kanan.
 * Menumpuk di 900px; di ponsel aksi selebar halaman.
 */
const KepalaHalamanBk = ({ judul, sub, rahasia = false, children }) => {
  const t = useToken();
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: '16px',
        [TUMPUK_BK]: { flexDirection: 'column', alignItems: 'flex-start', gap: '14px' },
        [PONSEL_BK]: { alignItems: 'stretch' },
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Box
          component="h1"
          sx={{
            m: 0,
            font: `600 26px/1.25 ${FONT_JUDUL}`,
            color: t.t9,
            overflowWrap: 'anywhere',
            [PONSEL_BK]: { fontSize: 'clamp(17px,4.8vw,20px)', lineHeight: 1.3 },
          }}
        >
          {judul}
        </Box>
        {sub && (
          <Box sx={{ mt: '2px', font: `400 15px/1.6 ${FONT_ISI}`, color: t.t5, [PONSEL_BK]: { fontSize: '14px', lineHeight: 1.5 } }}>
            {sub}
          </Box>
        )}
        {rahasia && (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              mt: '4px',
              fontSize: 14,
              color: t.t5,
              '& svg': { color: t.m600, flex: '0 0 14px' },
            }}
          >
            <IconLock size={14} stroke={1.8} aria-hidden="true" />
            {TEKS_RAHASIA}
          </Box>
        )}
      </Box>
      {children}
    </Box>
  );
};

KepalaHalamanBk.propTypes = {
  judul: PropTypes.node.isRequired,
  sub: PropTypes.node,
  rahasia: PropTypes.bool,
  children: PropTypes.node,
};

export default KepalaHalamanBk;
