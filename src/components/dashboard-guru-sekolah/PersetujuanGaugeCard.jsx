import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import KartuDasbor from 'src/components/glass/KartuDasbor';
import GaugeRuas, { StatKaki } from 'src/components/glass/GaugeRuas';

const pesan = (pct) => {
  if (pct >= 100) return 'Semua perangkat ajar Anda sudah disetujui Waka Kurikulum.';
  if (pct >= 50) return 'Lebih dari separuh perangkat ajar sudah disetujui. Pantau revisi bila ada.';
  return 'Sebagian besar perangkat ajar belum disetujui. Unggah yang belum dan tindak lanjuti revisi.';
};

// Persentase dokumen yang sudah disetujui Waka (gauge ruas gaya referensi "Success Rate").
const PersetujuanGaugeCard = ({ ringkasan }) => {
  const { jumlah, persenDisetujui, persenTerunggah } = ringkasan;
  return (
    <KartuDasbor title="Persetujuan Waka" subtitle="Dokumen yang sudah divalidasi">
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1 }}>
        <GaugeRuas persen={persenDisetujui} keterangan={`${jumlah.disetujui} dari ${jumlah.total} dokumen`} />
        <Typography variant="body1" color="text.secondary" sx={{ textAlign: 'center', mt: 2, maxWidth: 340 }}>
          {pesan(persenDisetujui)}
        </Typography>
        <StatKaki
          items={[
            { label: 'Terunggah', nilai: `${persenTerunggah}%` },
            { label: 'Menunggu', nilai: jumlah.menunggu_validasi || 0 },
          ]}
        />
      </Box>
    </KartuDasbor>
  );
};

PersetujuanGaugeCard.propTypes = { ringkasan: PropTypes.object.isRequired };

export default PersetujuanGaugeCard;
