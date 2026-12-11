import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton, Typography } from '@mui/material';
import { IconAlertTriangle, IconClockExclamation, IconMessageReport, IconUsers } from '@tabler/icons-react';
import { masukBertahap, permukaanGlass } from 'src/components/glass/glassGaya';
import { persen } from './wakaUi';
import { RADIUS_DASBOR } from 'src/components/glass/gayaDasbor';

// Empat KPI monitoring perangkat ajar (gaya referensi: ikon garis besar, angka besar, label abu dua baris).
// Angka dari server (ringkasan). Tile membuka Daftar Guru; yang berstatus tertentu langsung terfilter.
const KpiWakaRow = ({ data, isLoading, onBuka }) => {
  const r = data?.ringkasan;
  const total = r?.total ?? 0;
  const pct = (n) => (total ? `${persen(n ?? 0, total)}% dokumen` : undefined);

  const tiles = [
    { icon: IconUsers, nilai: data?.total_guru ?? 0, label: 'Guru wajib mengumpulkan', status: '' },
    { icon: IconMessageReport, nilai: r?.menunggu_validasi ?? 0, label: 'Dokumen menunggu validasi', unit: pct(r?.menunggu_validasi), status: 'menunggu_validasi', perhatian: true },
    { icon: IconAlertTriangle, nilai: r?.perlu_revisi ?? 0, label: 'Dokumen perlu revisi', unit: pct(r?.perlu_revisi), status: 'perlu_revisi' },
    { icon: IconClockExclamation, nilai: r?.terlambat ?? 0, label: 'Dokumen melewati deadline', unit: pct(r?.terlambat), status: 'terlambat' },
  ];

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
        gap: { xs: 2, md: 2.5 },
        ...Object.fromEntries([0, 1, 2, 3].map((i) => [`& > :nth-of-type(${i + 1})`, masukBertahap(80 + i * 70)])),
      }}
    >
      {tiles.map(({ icon, nilai, label, unit, status, perhatian }) => {
        const Icon = icon;
        return (
        <ButtonBase
          key={label}
          onClick={() => onBuka(status)}
          aria-label={`${nilai} ${label}. Lihat daftar guru`}
          sx={(theme) => ({
            ...permukaanGlass(theme),
            borderRadius: RADIUS_DASBOR,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            textAlign: 'left',
            gap: 1.5,
            p: { xs: 2.25, sm: 3 },
            minHeight: { sm: 200 },
            transition: 'transform .25s cubic-bezier(.2,.8,.2,1), box-shadow .25s',
            '&:hover, &.Mui-focusVisible': {
              transform: 'translateY(-4px)',
              boxShadow: `0 18px 44px ${theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.5)' : 'rgba(94,92,230,0.22)'}, inset 0 1px 0 rgba(255,255,255,0.9)`,
            },
            '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
          })}
        >
          <Box sx={{ position: 'relative', display: 'inline-flex', color: 'text.primary' }} aria-hidden>
            <Icon size={40} stroke={1.5} />
            {perhatian && !isLoading && nilai > 0 && (
              <Box sx={{ position: 'absolute', top: 0, right: -2, width: 9, height: 9, borderRadius: '50%', bgcolor: 'error.main', boxShadow: '0 0 0 2px #fff' }} />
            )}
          </Box>
          <Typography component="p" sx={{ mt: 'auto', fontSize: { xs: '1.75rem', sm: '2.25rem' }, lineHeight: 1.1, fontWeight: 700, letterSpacing: '-0.02em' }}>
            {isLoading ? <Skeleton width={56} /> : nilai}
          </Typography>
          <Box>
            <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.4 }}>{label}</Typography>
            {!isLoading && unit && (
              <Typography variant="body2" sx={{ mt: 0.25, color: 'text.secondary', opacity: 0.8 }}>{unit}</Typography>
            )}
          </Box>
        </ButtonBase>
        );
      })}
    </Box>
  );
};

KpiWakaRow.propTypes = {
  data: PropTypes.object,
  isLoading: PropTypes.bool,
  onBuka: PropTypes.func.isRequired,
};

export default KpiWakaRow;
