import PropTypes from 'prop-types';
import { Chip } from '@mui/material';
import {
  IconAlertOctagon,
  IconAlertTriangle,
  IconCalendar,
  IconCheck,
  IconClock,
  IconMessageDots,
  IconX,
} from '@tabler/icons-react';

// Peta warna status design system. Selalu pakai komponen ini, jangan menyusun warna status sendiri.
// Setiap nilai punya teks dan ikon (bukan warna saja). Isian merah tegas hanya untuk Darurat.
const PETA = {
  jadwal: {
    terjadwal: { color: 'primary', icon: IconClock },
    selesai: { color: 'success', icon: IconCheck },
    tidak_hadir: { color: 'error', icon: IconAlertTriangle },
    dibatalkan: { color: 'default', icon: IconX, coret: true },
  },
  urgensi: {
    darurat: { color: 'error', icon: IconAlertOctagon, terisi: true },
    tinggi: { color: 'warning', icon: IconAlertTriangle },
    normal: { color: 'default' },
  },
  tindak: {
    terlewat: { color: 'error', icon: IconAlertTriangle, soft: true },
    akan_datang: { color: 'warning', icon: IconCalendar },
    tanpa_tanggal: { color: 'warning', icon: IconCalendar },
  },
  pesan: {
    baru: { color: 'error', icon: IconMessageDots },
  },
};

const StatusChipBk = ({ kind, value, label }) => {
  const meta = PETA[kind]?.[value] || { color: 'default' };
  const Icon = meta.icon;
  return (
    <Chip
      size="small"
      label={label}
      color={meta.color}
      variant={meta.terisi ? 'filled' : 'outlined'}
      icon={Icon ? <Icon size={15} /> : undefined}
      sx={(theme) => ({
        // Abu (Normal, Dibatalkan): teks ink-secondary, garis border-strong.
        ...(meta.color === 'default' && {
          color: 'text.secondary',
          borderColor: theme.custom.borderStrong,
          '& .MuiChip-icon': { color: 'inherit' },
        }),
        // Terlewat: error-soft + error-ink (bukan isian merah tegas, yang khusus Darurat).
        ...(meta.soft && {
          bgcolor: 'error.light',
          borderColor: 'transparent',
          color: 'error.dark',
        }),
        ...(meta.coret && { '& .MuiChip-label': { textDecoration: 'line-through' } }),
      })}
    />
  );
};

StatusChipBk.propTypes = {
  kind: PropTypes.oneOf(['jadwal', 'urgensi', 'tindak', 'pesan']).isRequired,
  value: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
};

export default StatusChipBk;
