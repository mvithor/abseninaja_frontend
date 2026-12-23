import PropTypes from 'prop-types';
import { Box, Skeleton } from '@mui/material';
import { FONT_ISI, FONT_JUDUL, gayaKartu, useToken } from '../tampilan/tokenBk';

// Garis putus-putus pengganti angka saat nilai belum ada (prototipe: SPK).
const Putus = () => {
  const t = useToken();
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        right: 20,
        top: 18,
        width: 96,
        height: 2,
        borderTop: `2px dashed ${t.garis}`,
        opacity: 0.9,
      }}
    />
  );
};

/**
 * Ringkasan angka dasbor: SATU wadah bergaris dengan empat sel berpemisah tipis,
 * bukan empat kartu terpisah (prototipe .strip). Di bawah 760px menjadi dua kolom.
 */
const StripRingkasan = ({ metrik, isLoading }) => {
  const t = useToken();
  return (
    <Box
      component="section"
      aria-label="Ringkasan"
      sx={{
        ...gayaKartu(t),
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
      }}
    >
      {metrik.map((m, i) => (
        <Box
          key={m.label}
          sx={{
            position: 'relative',
            p: { xs: '16px 18px 14px', sm: '20px 28px 18px' },
            minWidth: 0,
            // Dua kolom di ponsel: garis kiri hanya pada sel kanan, garis atas mulai baris kedua.
            borderLeft: {
              xs: i % 2 === 1 ? `1px solid ${t.garis}` : 0,
              md: i === 0 ? 0 : `1px solid ${t.garis}`,
            },
            borderTop: { xs: i >= 2 ? `1px solid ${t.garis}` : 0, md: 0 },
          }}
        >
          <Box sx={{ font: `600 13px/1.4 ${FONT_ISI}`, color: t.t5 }}>{m.label}</Box>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: '6px', mt: '2px' }}>
            {isLoading ? (
              <Skeleton width={64} height={34} />
            ) : (
              <>
                <Box
                  component="span"
                  sx={{
                    font: `600 28px/1.15 ${FONT_JUDUL}`,
                    color: m.kosong ? t.t5 : t.t9,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {m.kosong ? '–' : m.nilai}
                </Box>
                {!m.kosong && m.satuan && (
                  <Box component="span" sx={{ fontSize: 15, color: t.t7 }}>
                    {m.satuan}
                  </Box>
                )}
              </>
            )}
          </Box>
          <Box sx={{ mt: '10px', fontSize: 14, lineHeight: 1.4, color: t.t5 }}>
            {isLoading ? <Skeleton width={120} /> : m.keterangan}
          </Box>
          {!isLoading && m.kosong && <Putus />}
        </Box>
      ))}
    </Box>
  );
};

StripRingkasan.propTypes = {
  metrik: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string.isRequired,
      nilai: PropTypes.node,
      satuan: PropTypes.string,
      keterangan: PropTypes.node,
      kosong: PropTypes.bool,
    }),
  ).isRequired,
  isLoading: PropTypes.bool,
};

export default StripRingkasan;
