import PropTypes from 'prop-types';
import { Box, Skeleton } from '@mui/material';
import { FONT_ISI, FONT_JUDUL, gayaKartu, useToken } from '../tampilan/tokenBk';

/**
 * Tiga angka ringkas Jurnal Harian dalam satu kartu (prototipe .jr-ks): angka besar di atas,
 * nama metrik, lalu keterangan. Semua dihitung server atas seluruh hasil saringan periode ini.
 */
const RingkasJurnal = ({ metrik, isLoading }) => {
  const t = useToken();
  return (
    <Box
      component="section"
      aria-label="Ringkasan jurnal"
      sx={{
        ...gayaKartu(t),
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' },
        gap: '12px 32px',
        p: { xs: '20px', sm: '24px 28px' },
      }}
    >
      {metrik.map((m) => (
        <Box key={m.label} sx={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
          <Box component="b" sx={{ font: `600 28px/1.3 ${FONT_JUDUL}`, color: t.t9, fontVariantNumeric: 'tabular-nums' }}>
            {isLoading ? <Skeleton width={56} /> : (m.nilai ?? '-')}
          </Box>
          <Box component="span" sx={{ font: `600 13px/1.5 ${FONT_ISI}`, color: t.t9 }}>
            {m.label}
          </Box>
          <Box component="small" sx={{ fontSize: 14, lineHeight: 1.6, color: t.t5 }}>
            {m.keterangan}
          </Box>
        </Box>
      ))}
    </Box>
  );
};

RingkasJurnal.propTypes = {
  metrik: PropTypes.arrayOf(
    PropTypes.shape({ label: PropTypes.string, nilai: PropTypes.node, keterangan: PropTypes.string }),
  ).isRequired,
  isLoading: PropTypes.bool,
};

export default RingkasJurnal;
