// Lencana status sesi (kelas .sxt rancangan). `teks` mengganti label bawaan (mis. "Sekarang, 11:30"); `kecil` = .xs.
import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { IconCircleCheck, IconClock, IconUserX } from '@tabler/icons-react';
import { HURUF_ISI } from '../../../theme/admin/token.js';
import { rupaStatus } from './status.js';

// Tabler tidak punya lingkaran berisi segitiga putar; digambar sama dengan rancangan.
const IkonBerlangsung = ({ size, stroke }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3a9 9 0 1 0 0.01 0M10 8.5v7l6-3.5z" />
  </svg>
);
IkonBerlangsung.propTypes = { size: PropTypes.number.isRequired, stroke: PropTypes.number.isRequired };

const IKON = {
  diisi: IconCircleCheck, lewat: IconClock, berlangsung: IkonBerlangsung, menunggu: IconClock, nonaktif: IconUserX,
};

/** Latar, teks, dan warna ikon per jenis. */
const warnaJenis = (t, jenis) => {
  const { warna: w, merek: m } = t.admin;
  return {
    diisi: [w.kabut, w.tinta700, m[600]],
    lewat: [t.admin.penanda, w.tinta900, t.admin.status.terlambat],
    berlangsung: [m[100], m[800], m[600]],
    menunggu: [w.kabut, w.tinta500, w.tinta500],
    nonaktif: [w.kabut, w.tinta900, w.tinta500],
  }[jenis];
};

const PenandaStatus = ({ status, teks, kecil = false }) => {
  const { label, jenis } = rupaStatus(status);
  const Ikon = IKON[jenis];
  return (
    <Box
      component="span"
      sx={(t) => {
        const [latar, warnaTeks, warnaIkon] = warnaJenis(t, jenis);
        return {
          display: 'inline-flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap',
          minHeight: kecil ? 22 : 26, p: kecil ? '0 7px' : '0 9px', borderRadius: '6px', background: latar, color: warnaTeks,
          fontFamily: HURUF_ISI, fontWeight: 600, fontSize: '12px', lineHeight: 1, '& svg': { flex: 'none', color: warnaIkon },
        };
      }}
    >
      <Ikon size={kecil ? 12 : 14} stroke={kecil ? 2 : 1.9} />
      {teks ?? label}
    </Box>
  );
};

PenandaStatus.propTypes = { status: PropTypes.string.isRequired, teks: PropTypes.string, kecil: PropTypes.bool };

export default PenandaStatus;
