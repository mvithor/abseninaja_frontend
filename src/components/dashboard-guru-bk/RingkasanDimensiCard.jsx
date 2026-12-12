import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Skeleton, Typography, useTheme } from '@mui/material';
import { DIMENSI } from 'src/components/pemetaan-siswa/pemetaanConfig';
import KartuBk from './KartuBk';
import { isiBergaris, lavender } from 'src/components/glass/gayaDasbor';
import GrafikKolom, { BarisTooltip } from 'src/components/glass/GrafikKolom';
import { persen } from './bkUi';

// Pemetaan per Dimensi sebagai grafik kolom (gaya referensi): tinggi kolom = jumlah siswa yang perlu
// perhatian pada dimensi itu. Kolom yang disorot berwarna ungu bergaris dengan rincian di atasnya, dan ikut
// menyorot siswa prioritas terkait (onSorot). Klik kolom membuka Pemetaan Siswa yang terfilter ke dimensi itu.
const RingkasanDimensiCard = ({ ringkasan, isLoading, onPilihDimensi, onSorot }) => {
  const theme = useTheme();
  const mode = theme.palette.mode;
  const [sorot, setSorot] = useState('');
  const total = ringkasan?.total_siswa || 0;

  const kolom = DIMENSI.map((d) => {
    const jumlah = ringkasan?.dimensi?.find((x) => x.kode === d.kode)?.jumlah_perhatian ?? 0;
    return { ...d, jumlah, pct: persen(jumlah, total) };
  });
  const tertinggi = kolom.reduce((a, b) => (b.jumlah > a.jumlah ? b : a), kolom[0]);
  const aktif = sorot || tertinggi?.kode;

  const ubahSorot = (kode) => {
    setSorot(kode);
    onSorot?.(kode);
  };

  return (
    <KartuBk
      title="Pemetaan per Dimensi"
      subtitle="Siswa yang perlu perhatian pada tiap dimensi"
      actionLabel={`Buka pemetaan dimensi ${kolom.find((k) => k.kode === aktif)?.label || ''}`.trim()}
      onAction={() => onPilihDimensi(aktif)}
    >
      {isLoading ? (
        <Skeleton variant="rounded" height={380} sx={{ borderRadius: '20px' }} />
      ) : (
        <>
          {/* Angka utama: dimensi dengan siswa perlu perhatian terbanyak */}
          <Box sx={{ mb: 3 }}>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 0.5 }}>
              Paling banyak perlu perhatian · {tertinggi?.label}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
              <Typography component="p" sx={{ fontSize: { xs: '2rem', sm: '2.5rem' }, lineHeight: 1.1, fontWeight: 600, letterSpacing: '-0.02em' }}>
                {tertinggi?.jumlah ?? 0}
                <Box component="span" sx={{ color: 'text.disabled', fontWeight: 500 }}>/{total}</Box>
              </Typography>
              <Box component="span" sx={{ px: 1, py: 0.25, borderRadius: '8px', fontSize: '0.8125rem', fontWeight: 600, color: '#fff', bgcolor: '#F0623A' }}>
                {tertinggi?.pct ?? 0}%
              </Box>
            </Box>
          </Box>

          <GrafikKolom
            ariaLabel="Siswa perlu perhatian per dimensi"
            aktif={aktif}
            onSorot={ubahSorot}
            onPilih={onPilihDimensi}
            lebarMin={72}
            kolom={kolom.map((k) => ({
              kode: k.kode,
              label: k.label,
              ikon: k.icon,
              ariaLabel: `${k.label}: ${k.jumlah} siswa perlu perhatian, ${k.pct}%. Buka pemetaan siswa`,
              segmen: [{ nilai: k.jumlah, peran: 'utama' }],
            }))}
            renderTooltip={(k) => {
              const d = kolom.find((x) => x.kode === k.kode);
              return (
                <>
                  <BarisTooltip warna={isiBergaris.backgroundColor} nilai={d.jumlah} teks="siswa" />
                  <BarisTooltip warna={lavender(mode, true)} nilai={`${d.pct}%`} teks="dari binaan" />
                </>
              );
            }}
          />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Arahkan kursor ke kolom untuk menyorot siswa prioritas terkait. Klik kolom untuk membuka pemetaan siswa per dimensi.
          </Typography>
        </>
      )}
    </KartuBk>
  );
};

RingkasanDimensiCard.propTypes = {
  ringkasan: PropTypes.object,
  isLoading: PropTypes.bool,
  onPilihDimensi: PropTypes.func.isRequired,
  onSorot: PropTypes.func,
};

export default RingkasanDimensiCard;
