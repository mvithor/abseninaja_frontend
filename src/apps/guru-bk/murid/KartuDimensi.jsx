import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { FONT_ISI, FONT_JUDUL, RADIUS_TAG, gayaKartu, useToken } from '../tampilan/tokenBk';

/** Satu pasang label dan nilai (rancangan .pf-r). `kosong`: tulisan redup untuk nilai yang belum ada. */
export const BarisNilai = ({ label, children, kosong = false }) => {
  const t = useToken();
  const belumAda = kosong || children === null || children === undefined || children === '';
  return (
    <>
      <Box component="dt" sx={{ color: t.t5 }}>{label}</Box>
      <Box component="dd" sx={{ m: 0, minWidth: 0, color: belumAda ? t.t5 : t.t9, overflowWrap: 'anywhere' }}>
        {children ?? '-'}
      </Box>
    </>
  );
};

BarisNilai.propTypes = { label: PropTypes.string.isRequired, children: PropTypes.node, kosong: PropTypes.bool };

/** Tanda keadaan dimensi (rancangan .fz): tulisan saja. */
const Tanda = ({ latar, teks, children }) => (
  <Box
    component="span"
    sx={{
      display: 'inline-flex',
      alignItems: 'center',
      minHeight: 28,
      px: '8px',
      borderRadius: `${RADIUS_TAG}px`,
      bgcolor: latar,
      color: teks,
      font: `600 12px/1 ${FONT_ISI}`,
    }}
  >
    {children}
  </Box>
);

Tanda.propTypes = { latar: PropTypes.string, teks: PropTypes.string, children: PropTypes.node };

/**
 * Kartu satu dimensi pemetaan di halaman murid (rancangan .pf-2 .kt): ikon dan nama dimensi, tanda apakah dimensi ini
 * menjadi faktor perhatian, penanda data rahasia, lalu daftar nilainya. `children` berisi `BarisNilai`.
 */
const KartuDimensi = ({ icon: Ikon, label, perhatian, rahasia, belumDiisi, children }) => {
  const t = useToken();
  const Icon = Ikon;
  return (
    <Box component="section" sx={{ ...gayaKartu(t), p: '20px 24px' }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 10px', m: '0 0 10px' }}>
        <Box
          component="h3"
          sx={{ display: 'flex', alignItems: 'center', gap: '10px', m: 0, font: `600 15px/1.4 ${FONT_JUDUL}`, color: t.t9 }}
        >
          <Box component="span" aria-hidden sx={{ display: 'flex', color: t.m600 }}>
            <Icon size={20} />
          </Box>
          {label}
        </Box>
        {belumDiisi ? (
          <Tanda latar={t.kabut} teks={t.t7}>Belum diisi</Tanda>
        ) : perhatian ? (
          <Tanda latar={t.penanda} teks={t.t9}>Perlu perhatian</Tanda>
        ) : (
          <Tanda latar={t.kabut} teks={t.t7}>Tidak ada faktor</Tanda>
        )}
        {rahasia && <Tanda latar={t.m50} teks={t.m800}>Rahasia</Tanda>}
      </Box>
      <Box
        component="dl"
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 160px) minmax(0, 1fr)',
          gap: '6px 16px',
          m: 0,
          fontSize: 14,
          lineHeight: 1.55,
        }}
      >
        {children}
      </Box>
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
