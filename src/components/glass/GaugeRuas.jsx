import PropTypes from 'prop-types';
import { Box, Typography, useTheme } from '@mui/material';
import { lavender, ORANYE, oranyePucat, UNGU } from './gayaDasbor';

const JUMLAH_RUAS = 22;
const SUDUT_AWAL = 200; // derajat, kiri bawah
const SUDUT_AKHIR = -20; // kanan bawah
const PUSAT = { x: 150, y: 150 };
const R_DALAM = 96;
const R_LUAR = 128;
const LEBAR = 300;
const TINGGI = 196;

const titik = (sudut, r) => {
  const rad = (sudut * Math.PI) / 180;
  return { x: PUSAT.x + r * Math.cos(rad), y: PUSAT.y - r * Math.sin(rad) };
};

/**
 * Gauge ruas setengah lingkaran (gaya referensi "Success Rate"): ruas terisi = persentase, label pil di
 * ujung isian, angka besar + keterangan di tengah. `nada: 'perhatian'` = oranye. Dekoratif bagi pembaca
 * layar: angka di tengah adalah teks biasa.
 */
const GaugeRuas = ({ persen, keterangan, nada = 'primer' }) => {
  const mode = useTheme().palette.mode;
  const pct = Math.max(0, Math.min(100, Math.round(persen || 0)));
  const terisi = Math.round((pct / 100) * JUMLAH_RUAS);
  const langkah = (SUDUT_AWAL - SUDUT_AKHIR) / (JUMLAH_RUAS - 1);
  const ruas = Array.from({ length: JUMLAH_RUAS }, (_, i) => SUDUT_AWAL - i * langkah);
  const penanda = titik(SUDUT_AWAL - Math.max(terisi - 1, 0) * langkah, R_LUAR + 18);
  const warna = nada === 'perhatian' ? ORANYE : UNGU;
  const pucat = nada === 'perhatian' ? oranyePucat : lavender;

  return (
    <Box sx={{ position: 'relative', width: '100%', maxWidth: 320, mx: 'auto' }}>
      <Box component="svg" viewBox={`0 0 ${LEBAR} ${TINGGI}`} sx={{ width: '100%', display: 'block' }} aria-hidden>
        {ruas.map((sudut, i) => {
          const a = titik(sudut, R_DALAM);
          const b = titik(sudut, R_LUAR);
          return (
            <line
              key={sudut}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              strokeWidth={13}
              strokeLinecap="round"
              stroke={i < terisi ? warna : pucat(mode, true)}
              opacity={i < terisi ? 0.55 + (0.45 * (i + 1)) / Math.max(terisi, 1) : 1}
            />
          );
        })}
      </Box>

      {terisi > 0 && (
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            left: `${(penanda.x / LEBAR) * 100}%`,
            top: `${(penanda.y / TINGGI) * 100}%`,
            transform: 'translate(-50%, -50%)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.75,
            px: 1.25,
            py: 0.5,
            borderRadius: '10px',
            bgcolor: mode === 'dark' ? '#2A3150' : '#fff',
            boxShadow: '0 6px 18px rgba(40,50,110,0.14)',
            fontSize: '0.8125rem',
            fontWeight: 600,
            whiteSpace: 'nowrap',
          }}
        >
          <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: warna }} />
          {pct}%
        </Box>
      )}

      <Box sx={{ position: 'absolute', left: 0, right: 0, top: '50%', textAlign: 'center' }}>
        <Typography component="p" sx={{ fontSize: { xs: '2.5rem', sm: '3rem' }, lineHeight: 1, fontWeight: 600, letterSpacing: '-0.03em' }}>
          {pct}%
        </Typography>
        {keterangan && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
            {keterangan}
          </Typography>
        )}
      </Box>
    </Box>
  );
};

GaugeRuas.propTypes = {
  persen: PropTypes.number,
  keterangan: PropTypes.node,
  nada: PropTypes.oneOf(['primer', 'perhatian']),
};

/** Dua angka ringkas berdampingan di kaki kartu gauge. */
export const StatKaki = ({ items }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, width: '100%', mt: 'auto', pt: 3 }}>
    {items.map((s) => (
      <Box key={s.label} sx={{ textAlign: 'center', minWidth: 0 }}>
        <Typography variant="body1" color="text.secondary" noWrap>{s.label}</Typography>
        <Typography component="p" noWrap sx={{ fontSize: '1.75rem', fontWeight: 600, letterSpacing: '-0.02em', mt: 0.25 }}>
          {typeof s.nilai === 'number' ? s.nilai.toLocaleString('id-ID') : s.nilai}
        </Typography>
      </Box>
    ))}
  </Box>
);

StatKaki.propTypes = {
  items: PropTypes.arrayOf(PropTypes.shape({ label: PropTypes.string, nilai: PropTypes.node })).isRequired,
};

export default GaugeRuas;
