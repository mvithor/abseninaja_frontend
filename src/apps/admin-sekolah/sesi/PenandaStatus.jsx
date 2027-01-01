// Lencana status sesi (kelas .sxt rancangan). `teks` dan `ikon` mengganti bawaan (mis. "Sekarang, 11:30"); `kecil` = .xs.
import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { IconCircleCheck, IconClock, IconUserX } from '@tabler/icons-react';
import { HURUF_ISI } from '../../../theme/admin/token.js';
import { labelSesi, rupaStatus } from './status.js';
import { IkonBerhalangan, IkonBerlangsung } from './Ikon.jsx';
import { usePortalSesi } from './konteksPortal.js';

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

const PenandaStatus = ({ status, alasan, penggantian, teks, ikon, kecil = false }) => {
  const { statusTanpaIkon = false } = usePortalSesi();
  const { jenis } = rupaStatus(status);
  // "Guru izin" dan "Guru sakit" (guru_berhalangan) sewarna dengan "Guru nonaktif", tetapi berikon sendiri.
  const Ikon = ikon ?? (status === 'guru_berhalangan' ? IkonBerhalangan : IKON[jenis]);
  return (
    <Box
      component="span"
      sx={(t) => {
        const [latar, warnaTeks, warnaIkon] = warnaJenis(t, jenis);
        return {
          display: 'inline-flex', alignItems: 'center', gap: '5px', maxWidth: '100%', minWidth: 0, whiteSpace: 'normal', overflowWrap: 'anywhere',
          minHeight: kecil ? 22 : 26, p: kecil ? '0 7px' : '0 9px', borderRadius: '6px', background: latar, color: warnaTeks,
          fontFamily: HURUF_ISI, fontWeight: 600, fontSize: '12px', lineHeight: 1.3, '& svg': { flex: 'none', color: warnaIkon },
        };
      }}
    >
      {!statusTanpaIkon && <Ikon size={kecil ? 12 : 14} stroke={kecil ? 2 : 1.9} />}
      {teks ?? labelSesi(status, alasan, penggantian)}
    </Box>
  );
};

PenandaStatus.propTypes = {
  status: PropTypes.string.isRequired, alasan: PropTypes.string, penggantian: PropTypes.object, teks: PropTypes.string, ikon: PropTypes.elementType, kecil: PropTypes.bool,
};

export default PenandaStatus;
