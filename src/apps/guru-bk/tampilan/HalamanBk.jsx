import { useEffect } from 'react';
import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import PageContainer from '../../../components/container/PageContainer';
import { PenyediaToast } from '../../admin-sekolah/dasbor/umum/Toast.jsx';
import { FONT_ISI, PONSEL_BK, muatFontBk, useToken } from './tokenBk';

/**
 * Wadah halaman portal BK (rancangan .ct): judul peramban, jarak antarbagian, font, dan toast
 * (`useToast` dari admin-sekolah/dasbor/umum/konteksToast.js). Jarak tepi diatur kerangka.
 */
const HalamanBk = ({ judulPeramban, keterangan, children }) => {
  const t = useToken();
  useEffect(() => muatFontBk(), []);
  return (
    <PageContainer title={judulPeramban} description={keterangan ?? judulPeramban}>
      <PenyediaToast>
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: '28px',
            minWidth: 0,
            font: `400 14px/1.6 ${FONT_ISI}`,
            color: t.t9,
            [PONSEL_BK]: { gap: 'clamp(16px,4.6vw,20px)' },
          }}
        >
          {children}
        </Box>
      </PenyediaToast>
    </PageContainer>
  );
};

HalamanBk.propTypes = {
  judulPeramban: PropTypes.string.isRequired,
  keterangan: PropTypes.string,
  children: PropTypes.node,
};

export default HalamanBk;
