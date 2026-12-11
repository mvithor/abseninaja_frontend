import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { IconAlertTriangle, IconSchool, IconUserExclamation, IconUsers } from '@tabler/icons-react';
import KpiTile from './KpiTile';
import { masukBertahap } from 'src/components/glass/glassGaya';
import { persen } from './bkUi';

// Empat KPI bagian Pemetaan & Prioritas. Angka dari server (ringkasan pemetaan), bukan array.length.
const KpiPemetaanRow = ({ ringkasan, isLoading, onPerhatian, onPrioritas }) => {
  const total = ringkasan?.total_siswa ?? 0;
  const jumlahKelas = ringkasan?.per_kelas?.length ?? 0;
  const perlu = ringkasan?.total_perhatian ?? 0;
  const prioritas = ringkasan?.total_prioritas ?? 0;

  const tiles = [
    { icon: IconUsers, label: 'Siswa Binaan', nilai: total, keterangan: `${jumlahKelas} kelas` },
    { icon: IconSchool, label: 'Kelas Binaan', nilai: jumlahKelas, keterangan: 'Sesuai tanggung jawab BK' },
    {
      icon: IconAlertTriangle,
      label: 'Perlu Perhatian',
      nilai: perlu,
      unit: total ? `${persen(perlu, total)}%` : undefined,
      keterangan: '≥ 1 faktor perhatian',
      perhatian: true,
      onClick: onPerhatian,
    },
    {
      icon: IconUserExclamation,
      label: 'Prioritas Pendampingan',
      nilai: prioritas,
      unit: total ? `${persen(prioritas, total)}%` : undefined,
      keterangan: '≥ 2 faktor perhatian',
      perhatian: true,
      onClick: onPrioritas,
    },
  ];

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
        gap: { xs: 2, md: 2.5 },
        // Masuk bertahap satu per satu (fade + naik).
        ...Object.fromEntries([0, 1, 2, 3].map((i) => [`& > :nth-child(${i + 1})`, masukBertahap(80 + i * 70)])),
      }}
    >
      {tiles.map((t) => (
        <KpiTile key={t.label} {...t} isLoading={isLoading} />
      ))}
    </Box>
  );
};

KpiPemetaanRow.propTypes = {
  ringkasan: PropTypes.object,
  isLoading: PropTypes.bool,
  onPerhatian: PropTypes.func,
  onPrioritas: PropTypes.func,
};

export default KpiPemetaanRow;
