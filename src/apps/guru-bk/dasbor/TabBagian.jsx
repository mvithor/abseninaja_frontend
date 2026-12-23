import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconAlertTriangle } from '@tabler/icons-react';
import { FONT_ISI, RADIUS_TAG, useToken } from '../tampilan/tokenBk';

/**
 * Pemilih bagian dasbor sebagai tab bergaris bawah (prototipe .tabs), menggantikan tiga tombol
 * besar. Lencana merah "⚠ n" pada tab Layanan Hari Ini terlihat dari bagian mana pun, sesuai
 * batasan keselamatan murid di brief. `galat` (kode -> pesan) menandai tab yang angkanya gagal dimuat,
 * supaya tanda yang hilang tidak terbaca sebagai nol.
 */
const TabBagian = ({ bagianList, value, onChange, darurat = 0, jumlah = {}, galat = {} }) => {
  const t = useToken();
  return (
    <Box
      role="tablist"
      aria-label="Bagian dasbor"
      sx={{
        display: 'flex',
        gap: '4px',
        borderBottom: `1px solid ${t.garis}`,
        overflowX: 'auto',
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': { display: 'none' },
      }}
    >
      {bagianList.map((b) => {
        const aktif = b.kode === value;
        const n = jumlah[b.kode];
        const adaDarurat = b.kode === 'layanan' && darurat > 0;
        const pesanGalat = adaDarurat ? undefined : galat[b.kode];
        return (
          <ButtonBase
            key={b.kode}
            role="tab"
            aria-selected={aktif}
            onClick={() => onChange(b.kode)}
            sx={{
              px: '14px',
              minHeight: 44,
              font: `600 13px/1.4 ${FONT_ISI}`,
              color: aktif ? t.m600 : t.t5,
              borderBottom: `2px solid ${aktif ? t.m500 : 'transparent'}`,
              mb: '-1px',
              whiteSpace: 'nowrap',
              borderRadius: 0,
            }}
          >
            {b.label}
            {adaDarurat && (
              <Box
                component="span"
                aria-label={`${darurat} pengaduan darurat`}
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  ml: '6px',
                  px: '5px',
                  py: '1px',
                  borderRadius: `${RADIUS_TAG}px`,
                  bgcolor: t.darurat,
                  color: t.kertas,
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                <IconAlertTriangle size={12} stroke={2.2} />
                {darurat}
              </Box>
            )}
            {pesanGalat && (
              <Box
                component="span"
                role="img"
                aria-label={pesanGalat}
                title={pesanGalat}
                sx={{ display: 'inline-flex', ml: '6px', color: t.telat }}
              >
                <IconAlertTriangle size={14} stroke={2.2} />
              </Box>
            )}
            {!adaDarurat && !pesanGalat && n > 0 && (
              <Box component="span" sx={{ ml: '6px', fontSize: 13, fontWeight: 600, color: t.t5 }}>
                {n}
              </Box>
            )}
          </ButtonBase>
        );
      })}
    </Box>
  );
};

TabBagian.propTypes = {
  bagianList: PropTypes.arrayOf(PropTypes.shape({ kode: PropTypes.string, label: PropTypes.string }))
    .isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  darurat: PropTypes.number,
  jumlah: PropTypes.object,
  galat: PropTypes.object,
};

export default TabBagian;
