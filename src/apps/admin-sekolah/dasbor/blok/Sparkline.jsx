// Garis tujuh hari dengan titik aktif dan tooltip. Penunjuk menggeser titik per hari; di ponsel lewat ketukan.
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Tooltip, Typography } from '@mui/material';
import { ruasGaris, titikGaris } from '../sumber/ringkasan.js';
import { PONSEL } from '../umum/layar.js';

const LEBAR = 96;
const TINGGI = 32;

const Sparkline = ({ seri }) => {
  const [aktif, setAktif] = useState(null);
  const sentuh = useRef(false);
  const titik = titikGaris(seri, LEBAR, TINGGI);
  if (!titik) {
    return <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>Belum ada riwayat</Typography>;
  }
  const pilih = titik.find((t) => t.indeks === aktif) ?? titik[titik.length - 1];
  const { teks, catatan } = seri[pilih.indeks];

  const geser = (e) => {
    const kotak = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - kotak.left) / kotak.width) * LEBAR;
    setAktif(titik.reduce((dekat, t) => (Math.abs(t.x - x) < Math.abs(dekat.x - x) ? t : dekat)).indeks);
  };

  return (
    <Tooltip title={catatan ? `${teks}. ${catatan}` : teks} placement="top" enterTouchDelay={0} leaveTouchDelay={2500}>
      <Box
        component="span"
        aria-hidden
        onPointerDown={(e) => { sentuh.current = e.pointerType === 'touch'; geser(e); }}
        onPointerMove={geser}
        onPointerLeave={() => setAktif(null)}
        // Ketukan pada garis menampilkan nilai, bukan membuka tautan sel.
        onClick={(e) => {
          if (!sentuh.current) return;
          e.preventDefault();
          e.stopPropagation();
        }}
        sx={(t) => ({ color: t.admin.warna.fokus, display: 'block', width: 'clamp(56px, 6.6vw, 96px)', lineHeight: 0, [PONSEL]: { width: 48 } })}
      >
        <svg viewBox={`0 0 ${LEBAR} ${TINGGI}`} width="100%" focusable="false">
          {ruasGaris(titik).map((ruas) => (ruas.length === 1
            ? <circle key={ruas[0].indeks} cx={ruas[0].x} cy={ruas[0].y} r="1.4" fill="currentColor" />
            : (
              <polyline
                key={ruas[0].indeks}
                points={ruas.map((t) => `${t.x},${t.y}`).join(' ')}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )))}
          <circle cx={pilih.x} cy={pilih.y} r="3" fill="currentColor" />
        </svg>
      </Box>
    </Tooltip>
  );
};

Sparkline.propTypes = {
  seri: PropTypes.arrayOf(PropTypes.shape({ nilai: PropTypes.number, teks: PropTypes.string, catatan: PropTypes.string })).isRequired,
};

export default Sparkline;
