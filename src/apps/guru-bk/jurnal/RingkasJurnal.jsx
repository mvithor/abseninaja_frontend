import PropTypes from 'prop-types';
import { Alert, Box, Button, Skeleton } from '@mui/material';
import { FONT_ISI, FONT_JUDUL, PONSEL_BK, gayaKartu, useToken } from '../tampilan/tokenBk';

/**
 * Tiga angka ringkas Jurnal Harian dalam satu kartu (prototipe .jr-ks): angka besar di atas,
 * nama metrik, lalu keterangan. Semua dihitung server atas seluruh hasil saringan periode ini.
 */
const RingkasJurnal = ({ metrik, isLoading, gagal = false, onCobaLagi }) => {
  const t = useToken();
  const galat = gagal && (
    <Alert severity="error" action={<Button color="inherit" size="small" onClick={onCobaLagi}>Coba lagi</Button>}>
      Angka ringkasan gagal dimuat.
    </Alert>
  );
  // Tanpa angka sama sekali: galat menggantikan kartu, bukan rangka yang tidak pernah selesai.
  if (gagal && isLoading) return galat;
  const kartu = (
    <Box
      component="section"
      aria-label="Ringkasan jurnal"
      sx={{
        ...gayaKartu(t),
        display: 'grid',
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
        gap: '12px 32px',
        p: '24px 28px',
        [PONSEL_BK]: { gap: '8px 12px', p: '20px 16px' },
      }}
    >
      {metrik.map((m) => (
        <Box key={m.label} sx={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0, borderRadius: '0px' }}>
          <Box component="b" sx={{ font: `600 28px/1.3 ${FONT_JUDUL}`, color: t.t9, fontVariantNumeric: 'tabular-nums', [PONSEL_BK]: { fontSize: '24px' } }}>
            {isLoading ? <Skeleton width={56} /> : (m.nilai ?? '-')}
          </Box>
          <Box component="span" sx={{ font: `600 13px/1.5 ${FONT_ISI}`, color: t.t9, [PONSEL_BK]: { fontSize: '14px', lineHeight: 1.4 } }}>
            {m.label}
          </Box>
          <Box component="small" sx={{ fontSize: 14, lineHeight: 1.6, color: t.t5, [PONSEL_BK]: { display: 'none' } }}>
            {m.keterangan}
          </Box>
        </Box>
      ))}
    </Box>
  );
  if (!gagal) return kartu;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {galat}
      {kartu}
    </Box>
  );
};

RingkasJurnal.propTypes = {
  metrik: PropTypes.arrayOf(
    PropTypes.shape({ label: PropTypes.string, nilai: PropTypes.node, keterangan: PropTypes.string }),
  ).isRequired,
  isLoading: PropTypes.bool,
  gagal: PropTypes.bool,
  onCobaLagi: PropTypes.func,
};

export default RingkasJurnal;
