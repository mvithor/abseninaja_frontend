import PropTypes from 'prop-types';
import { Box, Chip, Divider, Stack, Typography } from '@mui/material';
import { IconCalendarDue } from '@tabler/icons-react';
import DashboardCard from 'src/components/shared/DashboardCard';
import { formatTanggalWaktu, sisaWaktuDeadline } from 'src/components/perangkat-ajar/perangkatAjarConfig';

const TIGA_HARI_MS = 3 * 24 * 60 * 60 * 1000;

// Tenggat per jenis perangkat ajar yang belum lewat, beserta sisa dokumen yang belum diunggah.
const DeadlineMendatangCard = ({ items, timezone }) => (
  <DashboardCard title="Tenggat Mendatang">
    {items.length === 0 ? (
      <Box sx={{ textAlign: 'center', py: 3 }}>
        <IconCalendarDue size={40} color="#94A3B8" />
        <Typography variant="subtitle1" sx={{ mt: 1 }}>Tidak ada tenggat mendatang</Typography>
      </Box>
    ) : (
      <Stack divider={<Divider flexItem />} spacing={1.5}>
        {items.map((item) => {
          const mendesak = item.waktu - Date.now() <= TIGA_HARI_MS;
          const lengkap = item.sisa === 0;
          return (
            <Box key={item.jenis?.kode} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1, minWidth: 0 }}>
              <Box sx={{ minWidth: 0, flex: '1 1 160px' }}>
                <Typography variant="subtitle1" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>{item.jenis?.label}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {formatTanggalWaktu(item.deadline, timezone)} · {sisaWaktuDeadline(item.deadline)}
                </Typography>
              </Box>
              <Chip
                size="small"
                label={lengkap ? 'Lengkap' : `${item.sisa} dari ${item.total} belum diunggah`}
                color={lengkap ? 'success' : mendesak ? 'error' : 'warning'}
                variant={lengkap ? 'filled' : 'outlined'}
                sx={{ maxWidth: '100%' }}
              />
            </Box>
          );
        })}
      </Stack>
    )}
  </DashboardCard>
);

DeadlineMendatangCard.propTypes = {
  items: PropTypes.array.isRequired,
  timezone: PropTypes.string,
};

export default DeadlineMendatangCard;
