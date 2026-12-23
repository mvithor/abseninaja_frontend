import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton } from '@mui/material';
import { FONT_ISI, FONT_JUDUL, gayaKartu, useToken } from '../tampilan/tokenBk';

/**
 * Ringkasan angka di halaman Pemetaan Murid (prototipe .pmt-sm). Berbeda dari strip dasbor:
 * tiap sel adalah TOMBOL yang menyaring tabel di bawah, dan sel yang sedang aktif diberi latar
 * lembut plus keterangan "Disaring".
 */
const StripSaring = ({ metrik, isLoading, nilaiAktif, onPilih }) => {
  const t = useToken();
  return (
    <Box
      component="section"
      aria-label="Ringkasan dan penyaring"
      sx={{
        ...gayaKartu(t),
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' },
        overflow: 'hidden',
      }}
    >
      {metrik.map((m, i) => {
        // Sel "semua murid" (tanpa kode) hanya melepas saringan, jadi tidak pernah ditandai sedang menyaring.
        const aktif = Boolean(m.kode) && m.kode === nilaiAktif;
        return (
          <ButtonBase
            key={m.label}
            onClick={() => onPilih(aktif && m.kode ? '' : m.kode)}
            aria-pressed={aktif}
            aria-label={`${m.label}: ${m.nilai} ${m.satuan || ''}. ${aktif ? 'Hapus saringan' : 'Saring tabel'}`}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              gap: '2px',
              p: { xs: '14px', sm: '18px 22px' },
              minHeight: { xs: 96, sm: 112 },
              textAlign: 'left',
              borderRadius: 0,
              bgcolor: aktif ? t.m50 : 'transparent',
              '&:hover': { bgcolor: aktif ? t.m50 : t.kabut },
              borderLeft: {
                xs: i % 2 === 1 ? `1px solid ${t.garis}` : 0,
                lg: i === 0 ? 0 : `1px solid ${t.garis}`,
              },
              borderTop: { xs: i >= 2 ? `1px solid ${t.garis}` : 0, lg: 0 },
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', width: '100%', font: `600 13px/1.4 ${FONT_ISI}`, color: t.t7 }}>
              {m.label}
              {aktif && (
                <Box component="span" sx={{ ml: 'auto', fontSize: 14, fontWeight: 400, color: t.m700, display: { xs: 'none', sm: 'block' } }}>
                  Disaring
                </Box>
              )}
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: '8px', mt: '6px' }}>
              {isLoading ? (
                <Skeleton width={70} height={36} />
              ) : (
                <>
                  <Box component="b" sx={{ font: `600 30px/1.2 ${FONT_JUDUL}`, color: t.t9, fontVariantNumeric: 'tabular-nums' }}>
                    {m.nilai}
                  </Box>
                  {m.satuan && (
                    <Box component="span" sx={{ fontSize: 15, color: t.t5 }}>
                      {m.satuan}
                    </Box>
                  )}
                </>
              )}
            </Box>
            <Box sx={{ fontSize: 15, color: t.t5 }}>{isLoading ? <Skeleton width={110} /> : m.keterangan}</Box>
          </ButtonBase>
        );
      })}
    </Box>
  );
};

StripSaring.propTypes = {
  metrik: PropTypes.arrayOf(
    PropTypes.shape({
      kode: PropTypes.string,
      label: PropTypes.string.isRequired,
      nilai: PropTypes.node,
      satuan: PropTypes.string,
      keterangan: PropTypes.node,
    }),
  ).isRequired,
  isLoading: PropTypes.bool,
  nilaiAktif: PropTypes.string,
  onPilih: PropTypes.func.isRequired,
};

export default StripSaring;
