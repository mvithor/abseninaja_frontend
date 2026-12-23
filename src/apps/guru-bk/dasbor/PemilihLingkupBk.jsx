import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { LINGKUP } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { FONT_ISI, RADIUS, useToken } from '../tampilan/tokenBk';

const OPSI = [
  { nilai: LINGKUP.SAYA, label: 'Kelas Saya' },
  { nilai: LINGKUP.SEMUA, label: 'Semua Kelas' },
];

/**
 * Pemilih lingkup koordinator BK dalam bentuk kontrol tersegmen (prototipe .bk-sc):
 * wadah berlatar kabut, opsi terpilih berlatar kertas. Hanya dirender untuk koordinator.
 */
const PemilihLingkupBk = ({ value, onChange }) => {
  const t = useToken();
  return (
    <Box
      sx={{
        display: 'inline-flex',
        borderRadius: `${RADIUS}px`,
        bgcolor: t.kabut,
        p: '3px',
        gap: '2px',
        flex: '0 0 auto',
        width: { xs: '100%', sm: 'auto' },
      }}
    >
      {OPSI.map((o) => {
        const aktif = o.nilai === value;
        return (
          <ButtonBase
            key={o.nilai}
            onClick={() => onChange(o.nilai)}
            aria-pressed={aktif}
            sx={{
              flex: { xs: 1, sm: '0 0 auto' },
              minHeight: 44,
              px: '16px',
              borderRadius: '10px',
              bgcolor: aktif ? t.kertas : 'transparent',
              color: aktif ? t.m800 : t.t7,
              font: `600 13px/1 ${FONT_ISI}`,
              whiteSpace: 'nowrap',
              '&:hover': { bgcolor: aktif ? t.kertas : t.m50 },
            }}
          >
            {o.label}
          </ButtonBase>
        );
      })}
    </Box>
  );
};

PemilihLingkupBk.propTypes = {
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};

export default PemilihLingkupBk;
