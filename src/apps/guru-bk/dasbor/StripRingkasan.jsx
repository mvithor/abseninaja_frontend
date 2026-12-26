import PropTypes from 'prop-types';
import { Box, Skeleton } from '@mui/material';
import { FONT_ISI, FONT_JUDUL, MINI_BK, PONSEL_BK, TUMPUK_BK, gayaKartu, useToken } from '../tampilan/tokenBk';

// Garis putus-putus pengganti angka saat nilai belum ada (rancangan SPK).
const Putus = () => {
  const t = useToken();
  return (
    <Box
      component="svg"
      aria-hidden="true"
      viewBox="0 0 96 32"
      preserveAspectRatio="none"
      sx={{
        position: 'absolute',
        right: 20,
        top: 18,
        width: 96,
        height: 32,
        color: t.garis,
        [TUMPUK_BK]: { top: 36, right: 14, width: 58, height: 20 },
        [PONSEL_BK]: { top: 'clamp(30px,8.6vw,34px)', right: 12, width: 'clamp(40px,13vw,52px)', height: 18 },
      }}
    >
      <path d="M2 24H94" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="3 6" strokeLinecap="round" />
    </Box>
  );
};

/**
 * Ringkasan angka dasbor (rancangan .strip): SATU wadah bergaris dengan empat sel berpemisah tipis,
 * bukan empat kartu terpisah. Di bawah 900px menjadi dua kolom.
 */
const StripRingkasan = ({ metrik }) => {
  const t = useToken();
  const garis = `1px solid ${t.garis}`;
  return (
    <Box
      component="section"
      aria-label="Ringkasan"
      sx={{
        ...gayaKartu(t),
        display: 'grid',
        gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
        [TUMPUK_BK]: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
      }}
    >
      {metrik.map((m, i) => (
        <Box
          key={m.label}
          sx={{
            position: 'relative',
            p: '20px 28px 18px',
            minWidth: 0,
            borderRadius: '0px',
            borderLeft: i === 0 ? 0 : garis,
            [TUMPUK_BK]: {
              p: '16px 16px 14px',
              borderLeft: i % 2 === 1 ? garis : 0,
              borderTop: i >= 2 ? garis : 0,
            },
            [PONSEL_BK]: { p: '16px clamp(12px,3.6vw,14px) 12px' },
          }}
        >
          <Box
            sx={{
              font: `600 13px/1.4 ${FONT_ISI}`,
              color: t.t5,
              [PONSEL_BK]: { fontSize: '12px' },
              [MINI_BK]: { fontSize: '11.5px' },
            }}
          >
            {m.label}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: '6px', mt: '2px' }}>
            {m.memuat ? (
              <Skeleton width={64} height={34} />
            ) : (
              <>
                <Box
                  component="span"
                  sx={{
                    font: `600 28px/1.15 ${FONT_JUDUL}`,
                    color: m.kosong ? t.t5 : t.t9,
                    fontVariantNumeric: 'tabular-nums',
                    [TUMPUK_BK]: { fontSize: '24px' },
                    [PONSEL_BK]: { fontSize: 'clamp(20px,5.6vw,22px)' },
                  }}
                >
                  {m.kosong ? '–' : m.nilai}
                </Box>
                {!m.kosong && m.satuan && (
                  <Box component="span" sx={{ fontSize: 15, color: t.t7, [PONSEL_BK]: { fontSize: 14 } }}>
                    {m.satuan}
                  </Box>
                )}
              </>
            )}
          </Box>
          <Box
            sx={{
              mt: '10px',
              fontSize: 14,
              lineHeight: 1.6,
              color: t.t5,
              [TUMPUK_BK]: { mt: '8px', lineHeight: 1.35 },
              [PONSEL_BK]: { fontSize: 13 },
            }}
          >
            {m.memuat ? <Skeleton width={120} /> : m.keterangan}
          </Box>
          {!m.memuat && m.kosong && <Putus />}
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
      memuat: PropTypes.bool,
    }),
  ).isRequired,
};

export default StripRingkasan;
