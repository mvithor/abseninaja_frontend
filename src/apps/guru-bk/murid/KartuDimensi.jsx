import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { IconAlertTriangle, IconCheck, IconLock } from '@tabler/icons-react';
import { FONT_ISI, FONT_JUDUL, RADIUS, RADIUS_TAG, gayaKartu, useToken } from '../tampilan/tokenBk';

/** Satu baris label dan nilai di dalam kartu dimensi. */
export const BarisNilai = ({ label, children }) => {
  const t = useToken();
  return (
    <Box sx={{ display: 'flex', gap: '16px', py: '5px', alignItems: 'flex-start' }}>
      <Box sx={{ flex: '0 0 150px', fontSize: 14, lineHeight: 1.6, color: t.t5 }}>{label}</Box>
      <Box sx={{ flex: 1, minWidth: 0, fontSize: 14, lineHeight: 1.6, color: t.t9, fontWeight: 500 }}>
        {children ?? '-'}
      </Box>
    </Box>
  );
};

BarisNilai.propTypes = { label: PropTypes.string.isRequired, children: PropTypes.node };

/**
 * Kartu satu dimensi pemetaan di halaman murid (prototipe): ikon dan nama dimensi, tanda apakah
 * dimensi ini menjadi faktor perhatian, penanda data rahasia, lalu daftar nilainya.
 */
const KartuDimensi = ({ icon: Ikon, label, perhatian, rahasia, belumDiisi, children }) => {
  const t = useToken();
  const Icon = Ikon;
  return (
    <Box component="section" sx={{ ...gayaKartu(t), p: { xs: '16px', sm: '20px 24px' } }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 10px', mb: '12px' }}>
        <Box sx={{ display: 'flex', color: t.m600 }}>
          <Icon size={18} />
        </Box>
        <Box component="h3" sx={{ m: 0, font: `600 16px/1.4 ${FONT_JUDUL}`, color: t.t9 }}>
          {label}
        </Box>
        {belumDiisi ? (
          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '4px', minHeight: 24, px: '8px', borderRadius: `${RADIUS_TAG}px`, bgcolor: t.kabut, color: t.t7, font: `600 12px/1 ${FONT_ISI}` }}>
            Belum diisi
          </Box>
        ) : perhatian ? (
          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '4px', minHeight: 24, px: '8px', borderRadius: `${RADIUS_TAG}px`, bgcolor: t.penanda, color: t.t9, font: `600 12px/1 ${FONT_ISI}`, '& svg': { color: t.telat } }}>
            <IconAlertTriangle size={12} /> Perlu perhatian
          </Box>
        ) : (
          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '4px', minHeight: 24, px: '8px', borderRadius: `${RADIUS_TAG}px`, bgcolor: t.kabut, color: t.t7, font: `600 12px/1 ${FONT_ISI}`, '& svg': { color: t.sukses } }}>
            <IconCheck size={12} /> Tidak ada faktor
          </Box>
        )}
        {rahasia && (
          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '4px', minHeight: 24, px: '8px', borderRadius: `${RADIUS_TAG}px`, bgcolor: t.m50, color: t.m800, font: `600 12px/1 ${FONT_ISI}`, '& svg': { color: t.m600 } }}>
            <IconLock size={12} /> Rahasia
          </Box>
        )}
      </Box>
      <Box>{children}</Box>
    </Box>
  );
};

KartuDimensi.propTypes = {
  icon: PropTypes.elementType.isRequired,
  label: PropTypes.string.isRequired,
  perhatian: PropTypes.bool,
  rahasia: PropTypes.bool,
  belumDiisi: PropTypes.bool,
  children: PropTypes.node,
};

export default KartuDimensi;
