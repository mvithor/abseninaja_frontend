import PropTypes from 'prop-types';
import { Box, ButtonBase, Typography, useTheme } from '@mui/material';
import { batasAtasSumbu, isiBergaris, isiBergarisOranye, lavender, oranyePucat, unguTeks } from './gayaDasbor';

/**
 * Grafik kolom bergaya referensi dashboard: kolom lavender pucat, kolom yang disorot ungu bergaris dengan
 * rincian (tooltip) mengambang di atasnya, garis bantu putus-putus dan sumbu Y berangka bulat.
 *
 * Tiap kolom tersusun dari bawah ke atas oleh `segmen`: segmen `utama` mendapat isian bergaris saat disorot,
 * segmen `sisa` tetap pucat. `nada: 'perhatian'` mengganti ungu dengan oranye (kategori perlu perhatian).
 *
 * `aktif` = kolom yang disorot (dikendalikan induk lewat onSorot). `dipilih` = kolom yang sedang menjadi
 * filter (diberi garis tepi). Klik kolom memanggil onPilih.
 */
const GrafikKolom = ({ kolom, aktif, dipilih = '', onSorot, onPilih, renderTooltip, ariaLabel, tinggi = 260, lebarMin = 64 }) => {
  const theme = useTheme();
  const mode = theme.palette.mode;
  const atas = batasAtasSumbu(Math.max(1, ...kolom.map((k) => k.segmen.reduce((n, s) => n + s.nilai, 0))));
  const garisY = [4, 3, 2, 1, 0].map((i) => (atas / 4) * i);
  const latarTooltip = mode === 'dark' ? '#2A3150' : '#fff';
  const jarak = { xs: 1, sm: 2 };

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '36px minmax(0, 1fr)', columnGap: 1.5, overflowX: 'auto', pt: 1 }}>
      <Box aria-hidden sx={{ position: 'relative', height: tinggi }}>
        {garisY.map((v) => (
          <Typography
            key={v}
            variant="caption"
            sx={{ position: 'absolute', right: 0, top: `${(1 - v / atas) * 100}%`, transform: 'translateY(-50%)', color: 'text.secondary', fontSize: '0.8125rem' }}
          >
            {Math.round(v)}
          </Typography>
        ))}
      </Box>

      <Box sx={{ position: 'relative', height: tinggi, minWidth: kolom.length * lebarMin }}>
        {garisY.map((v) => (
          <Box
            key={v}
            aria-hidden
            sx={{ position: 'absolute', left: 0, right: 0, top: `${(1 - v / atas) * 100}%`, borderTop: '1px dashed', borderColor: mode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(110,122,170,0.22)' }}
          />
        ))}

        <Box
          role="group"
          aria-label={ariaLabel}
          onMouseLeave={() => onSorot?.('')}
          sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', gap: jarak }}
        >
          {kolom.map((k) => {
            const nyala = aktif === k.kode;
            const terpilih = dipilih === k.kode;
            const perhatian = k.nada === 'perhatian';
            const total = k.segmen.reduce((n, s) => n + s.nilai, 0);
            const persenTinggi = (n) => `${(n / atas) * 100}%`;
            const isiNyala = perhatian ? isiBergarisOranye : isiBergaris;
            const pucat = perhatian ? oranyePucat : lavender;
            return (
              <ButtonBase
                key={k.kode}
                onClick={onPilih ? () => onPilih(k.kode) : undefined}
                onMouseEnter={() => onSorot?.(k.kode)}
                onFocus={() => onSorot?.(k.kode)}
                onBlur={() => onSorot?.('')}
                aria-label={k.ariaLabel}
                aria-pressed={onPilih ? terpilih : undefined}
                sx={{
                  position: 'relative',
                  flex: 1,
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                  alignItems: 'stretch',
                  gap: '6px',
                  borderRadius: '12px',
                  cursor: onPilih ? 'pointer' : 'default',
                  '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 3 },
                }}
              >
                {nyala && renderTooltip && (
                  <Box
                    sx={{
                      position: 'absolute',
                      left: '50%',
                      bottom: `calc(${persenTinggi(total)} + 18px)`,
                      transform: 'translateX(-50%)',
                      zIndex: 2,
                      px: 1.5,
                      py: 1,
                      borderRadius: '12px',
                      bgcolor: latarTooltip,
                      boxShadow: '0 8px 24px rgba(40,50,110,0.16)',
                      whiteSpace: 'nowrap',
                      pointerEvents: 'none',
                      fontSize: '0.8125rem',
                      lineHeight: 1.7,
                      textAlign: 'left',
                      '&::after': {
                        content: '""',
                        position: 'absolute',
                        left: '50%',
                        bottom: -12,
                        width: 8,
                        height: 8,
                        ml: '-4px',
                        borderRadius: '50%',
                        bgcolor: latarTooltip,
                        boxShadow: `inset 0 0 0 2px ${isiNyala.backgroundColor}`,
                      },
                    }}
                  >
                    {renderTooltip(k)}
                  </Box>
                )}
                {[...k.segmen].reverse().map((s, i) =>
                  s.nilai > 0 ? (
                    <Box
                      key={`${s.peran}-${i}`}
                      sx={{
                        height: persenTinggi(s.nilai),
                        minHeight: 6,
                        borderRadius: '12px',
                        transition: 'background-color .25s, box-shadow .25s',
                        ...(s.peran === 'utama' && nyala
                          ? { ...isiNyala, boxShadow: `0 10px 24px ${perhatian ? 'rgba(217,72,15,0.3)' : 'rgba(94,92,230,0.32)'}` }
                          : { bgcolor: pucat(mode, s.peran === 'utama' || nyala) }),
                        ...(terpilih && s.peran === 'utama' && { outline: `2px solid ${isiNyala.backgroundColor}`, outlineOffset: 2 }),
                      }}
                    />
                  ) : null,
                )}
              </ButtonBase>
            );
          })}
        </Box>
      </Box>

      <Box />
      <Box aria-hidden sx={{ display: 'flex', gap: jarak, mt: 1.25, minWidth: kolom.length * lebarMin }}>
        {kolom.map((k) => {
          const Icon = k.ikon;
          const sorot = aktif === k.kode || dipilih === k.kode;
          return (
            <Box
              key={k.kode}
              sx={{
                flex: 1,
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 0.25,
                color: sorot ? (k.nada === 'perhatian' ? (mode === 'dark' ? 'warning.dark' : '#C2410C') : unguTeks(mode)) : 'text.secondary',
              }}
            >
              {Icon && <Icon size={18} stroke={1.6} />}
              <Typography variant="body2" sx={{ maxWidth: '100%', textAlign: 'center', fontWeight: sorot ? 600 : 400, color: 'inherit', lineHeight: 1.3 }}>
                {k.label}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
};

GrafikKolom.propTypes = {
  kolom: PropTypes.arrayOf(
    PropTypes.shape({
      kode: PropTypes.string.isRequired,
      label: PropTypes.node.isRequired,
      ikon: PropTypes.elementType,
      nada: PropTypes.oneOf(['primer', 'perhatian']),
      ariaLabel: PropTypes.string,
      segmen: PropTypes.arrayOf(PropTypes.shape({ nilai: PropTypes.number, peran: PropTypes.oneOf(['utama', 'sisa']) })).isRequired,
    }),
  ).isRequired,
  aktif: PropTypes.string,
  dipilih: PropTypes.string,
  onSorot: PropTypes.func,
  onPilih: PropTypes.func,
  renderTooltip: PropTypes.func,
  ariaLabel: PropTypes.string,
  tinggi: PropTypes.number,
  lebarMin: PropTypes.number,
};

/** Satu baris rincian di tooltip: titik warna, angka tebal, keterangan. */
export const BarisTooltip = ({ warna, nilai, teks }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
    <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: warna, flexShrink: 0 }} />
    <Box component="b" sx={{ fontWeight: 600, color: 'text.primary' }}>{nilai}</Box>
    <Box component="span" sx={{ color: 'text.secondary' }}>{teks}</Box>
  </Box>
);

BarisTooltip.propTypes = { warna: PropTypes.string, nilai: PropTypes.node, teks: PropTypes.node };

export default GrafikKolom;
