import PropTypes from 'prop-types';
import { Box, Skeleton, Typography } from '@mui/material';
import KartuDasbor from 'src/components/glass/KartuDasbor';
import GaugeRuas, { StatKaki } from 'src/components/glass/GaugeRuas';
import { terunggah } from './wakaUi';

const pesanKelengkapan = (pct) => {
  if (pct >= 100) return 'Semua dokumen perangkat ajar sudah diunggah. Tinggal menuntaskan validasi.';
  if (pct >= 80) return 'Hampir semua dokumen sudah masuk. Kejar sisa guru yang belum mengunggah.';
  if (pct >= 50) return 'Lebih dari separuh dokumen sudah masuk. Ingatkan guru sebelum deadline.';
  return 'Sebagian besar dokumen belum diunggah. Ingatkan guru sebelum deadline terdekat.';
};

// Kelengkapan dokumen sebagai gauge ruas (gaya referensi "Success Rate"). Angka dari server.
const GaugeKelengkapanCard = ({ data, isLoading, onBuka }) => {
  const r = data?.ringkasan;
  const pct = Math.max(0, Math.min(100, data?.kelengkapan_persen ?? 0));

  return (
    <KartuDasbor
      title="Kelengkapan Dokumen"
      subtitle="Dokumen yang sudah diunggah guru"
      panahLabel="Lihat dokumen belum diunggah"
      onPanah={() => onBuka('belum_unggah')}
    >
      {isLoading ? (
        <Skeleton variant="rounded" height={300} sx={{ borderRadius: '20px' }} />
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1 }}>
          <GaugeRuas persen={pct} keterangan={`${terunggah(r)} dari ${r?.total ?? 0} dokumen`} />
          <Typography variant="body1" color="text.secondary" sx={{ textAlign: 'center', mt: 2, maxWidth: 340 }}>
            {pesanKelengkapan(pct)}
          </Typography>
          <StatKaki
            items={[
              { label: 'Guru wajib', nilai: data?.total_guru ?? 0 },
              { label: 'Disetujui', nilai: r?.disetujui ?? 0 },
            ]}
          />
        </Box>
      )}
    </KartuDasbor>
  );
};

GaugeKelengkapanCard.propTypes = {
  data: PropTypes.object,
  isLoading: PropTypes.bool,
  onBuka: PropTypes.func.isRequired,
};

export default GaugeKelengkapanCard;
