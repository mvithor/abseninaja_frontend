import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton, Typography, useTheme } from '@mui/material';
import { IconFileOff } from '@tabler/icons-react';
import KeadaanKosong from 'src/components/dashboard-guru-bk/KeadaanKosong';
import KartuDasbor from 'src/components/glass/KartuDasbor';
import { persen, SEGMEN_STATUS, terunggah, warnaStatus } from './wakaUi';
import GrafikKolom, { BarisTooltip } from 'src/components/glass/GrafikKolom';

/** Angka besar dengan bagian "/total" yang dipudarkan (meniru "$12,201.00" pada referensi). */
const AngkaUtama = ({ label, nilai, total, chip, nadaChip }) => (
  <Box>
    <Typography variant="body1" color="text.secondary" sx={{ mb: 0.5 }}>{label}</Typography>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
      <Typography component="p" sx={{ fontSize: { xs: '2rem', sm: '2.5rem' }, lineHeight: 1.1, fontWeight: 600, letterSpacing: '-0.02em' }}>
        {nilai}
        <Box component="span" sx={{ color: 'text.disabled', fontWeight: 500 }}>/{total}</Box>
      </Typography>
      <Box
        component="span"
        sx={{
          px: 1,
          py: 0.25,
          borderRadius: '8px',
          fontSize: '0.8125rem',
          fontWeight: 600,
          color: '#fff',
          bgcolor: nadaChip === 'baik' ? '#4CAF50' : '#F0623A',
        }}
      >
        {chip}
      </Box>
    </Box>
  </Box>
);

AngkaUtama.propTypes = {
  label: PropTypes.string,
  nilai: PropTypes.number,
  total: PropTypes.number,
  chip: PropTypes.string,
  nadaChip: PropTypes.oneOf(['baik', 'buruk']),
};

// Progres per jenis perangkat ajar sebagai kolom: bagian bawah = sudah diunggah, atas = belum diunggah.
// Kolom yang disorot (hover/fokus) berwarna ungu bergaris dan menampilkan rincian status di atasnya.
// Legenda status di bawah grafik membuka Daftar Guru yang terfilter ke status itu.
const ProgresPerJenisCard = ({ ringkasan, perJenis, isLoading, onBukaDaftar }) => {
  const theme = useTheme();
  const mode = theme.palette.mode;
  const [aktifKode, setAktifKode] = useState('');
  const total = ringkasan?.total || 0;
  const disetujui = ringkasan?.disetujui || 0;
  const belum = ringkasan?.belum_unggah || 0;

  // Default: jenis dengan dokumen belum diunggah terbanyak (yang paling perlu dikejar).
  const bawaan = perJenis.reduce((a, b) => ((b.ringkasan?.belum_unggah || 0) > (a?.ringkasan?.belum_unggah || 0) ? b : a), perJenis[0]);
  const aktif = aktifKode || bawaan?.jenis?.kode || '';

  return (
    <KartuDasbor
      title="Progres Perangkat Ajar"
      subtitle="Dokumen yang sudah dan belum diunggah per jenis"
      panahLabel="Buka daftar guru"
      onPanah={() => onBukaDaftar('')}
    >
      {isLoading ? (
        <Skeleton variant="rounded" height={380} sx={{ borderRadius: '20px' }} />
      ) : total === 0 ? (
        <KeadaanKosong icon={IconFileOff} title="Belum ada dokumen perangkat ajar">
          Dokumen muncul otomatis setelah guru memiliki penugasan mapel di semester ini.
        </KeadaanKosong>
      ) : (
        <>
          <Box sx={{ display: 'flex', gap: { xs: 3, sm: 6 }, flexWrap: 'wrap', mb: 3 }}>
            <AngkaUtama label="Disetujui" nilai={disetujui} total={total} chip={`${persen(disetujui, total)}%`} nadaChip="baik" />
            <AngkaUtama label="Belum diunggah" nilai={belum} total={total} chip={`${persen(belum, total)}%`} nadaChip="buruk" />
          </Box>

          <GrafikKolom
            ariaLabel="Progres per jenis perangkat ajar"
            aktif={aktif}
            onSorot={setAktifKode}
            kolom={perJenis.map(({ jenis, ringkasan: r }) => {
              const sudah = terunggah(r);
              return {
                kode: jenis.kode,
                label: jenis.label_singkat || jenis.label,
                ariaLabel: `${jenis.label}: ${sudah} dari ${r.total} dokumen diunggah, ${r.disetujui || 0} disetujui`,
                segmen: [
                  { nilai: sudah, peran: 'utama' },
                  { nilai: r.total - sudah, peran: 'sisa' },
                ],
              };
            })}
            renderTooltip={(k) => {
              const r = perJenis.find((p) => p.jenis.kode === k.kode)?.ringkasan || {};
              return SEGMEN_STATUS.map((s) => (
                <BarisTooltip key={s.kode} warna={warnaStatus(s.dasar, mode)} nilai={r[s.kode] || 0} teks={s.label.toLowerCase()} />
              ));
            }}
          />

          {/* Legenda status: buka daftar guru terfilter */}
          <Box role="group" aria-label="Buka daftar guru per status" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 3 }}>
            {SEGMEN_STATUS.map((s) => (
              <ButtonBase
                key={s.kode}
                onClick={() => onBukaDaftar(s.kode)}
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 1,
                  px: 1.75,
                  minHeight: 38,
                  borderRadius: '999px',
                  bgcolor: mode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.75)',
                  border: '1px solid',
                  borderColor: mode === 'dark' ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.9)',
                  transition: 'border-color .2s',
                  '&:hover': { borderColor: warnaStatus(s.dasar, mode) },
                  '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
                }}
              >
                <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: warnaStatus(s.dasar, mode) }} />
                <Typography variant="body2" sx={{ fontWeight: 500, color: 'text.primary' }}>{s.label}</Typography>
                <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.primary' }}>{ringkasan?.[s.kode] || 0}</Typography>
              </ButtonBase>
            ))}
          </Box>
        </>
      )}
    </KartuDasbor>
  );
};

ProgresPerJenisCard.propTypes = {
  ringkasan: PropTypes.object,
  perJenis: PropTypes.array.isRequired,
  isLoading: PropTypes.bool,
  onBukaDaftar: PropTypes.func.isRequired,
};

export default ProgresPerJenisCard;
