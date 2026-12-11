import PropTypes from 'prop-types';
import { Box, Skeleton, Typography } from '@mui/material';
import { IconCalendarOff } from '@tabler/icons-react';
import KeadaanKosong from 'src/components/dashboard-guru-bk/KeadaanKosong';
import { formatTanggalWaktu, sisaWaktuDeadline } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import KartuDasbor, { TombolPil } from 'src/components/glass/KartuDasbor';
import { persen, terunggah } from './wakaUi';
import { isiBergaris, lavender } from 'src/components/glass/gayaDasbor';

const TIGA_HARI_MS = 3 * 24 * 60 * 60 * 1000;

// Deadline berikutnya yang belum lewat: progress unggahan jenis itu (bar bergaris), sisa waktu, dan aksi.
const DeadlineTerdekatCard = ({ deadline, perJenis = [], isLoading, timezone, bisaAtur, onAtur }) => {
  const sisaMs = deadline ? new Date(deadline.deadline).getTime() - Date.now() : null;
  const mendesak = sisaMs !== null && sisaMs <= TIGA_HARI_MS;
  const r = perJenis.find((p) => p.jenis?.kode === deadline?.jenis?.kode)?.ringkasan;
  const pct = r ? persen(terunggah(r), r.total) : null;

  return (
    <KartuDasbor
      title="Deadline Terdekat"
      subtitle={deadline?.jenis?.label}
      panahLabel={bisaAtur ? 'Atur deadline' : undefined}
      onPanah={bisaAtur ? onAtur : undefined}
    >
      {isLoading ? (
        <Skeleton variant="rounded" height={220} sx={{ borderRadius: '20px' }} />
      ) : !deadline ? (
        <KeadaanKosong icon={IconCalendarOff} title="Tidak ada deadline mendatang">
          Atur deadline per jenis agar unggahan guru terkunci otomatis setelah batas waktu.
        </KeadaanKosong>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          {pct !== null && (
            <>
              <Box
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${pct}% dokumen ${deadline.jenis?.label} sudah diunggah`}
                sx={(theme) => ({
                  height: 48,
                  p: '4px',
                  borderRadius: '999px',
                  bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : '#fff',
                  boxShadow: 'inset 0 1px 3px rgba(40,50,110,0.06)',
                })}
              >
                <Box
                  sx={(theme) => ({
                    height: '100%',
                    width: `${Math.max(pct, 6)}%`,
                    borderRadius: '999px',
                    ...(pct > 0 ? isiBergaris : { bgcolor: lavender(theme.palette.mode, true) }),
                    transition: 'width .6s cubic-bezier(.2,.8,.2,1)',
                  })}
                />
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                <Box component="b" sx={{ color: 'text.primary', fontWeight: 600 }}>{terunggah(r)}</Box> dari {r.total} dokumen sudah diunggah ({pct}%)
              </Typography>
            </>
          )}

          <Box sx={{ mt: 3 }}>
            <Typography component="p" sx={{ fontSize: '1.375rem', fontWeight: 600, letterSpacing: '-0.01em', color: mendesak ? 'warning.dark' : 'text.primary' }}>
              {sisaWaktuDeadline(deadline.deadline)}
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mt: 0.25 }}>
              {formatTanggalWaktu(deadline.deadline, timezone)}
              {mendesak && ' · segera ingatkan guru'}
            </Typography>
          </Box>

          {bisaAtur && (
            <Box sx={{ mt: 'auto', pt: 3 }}>
            <TombolPil onClick={onAtur}>Lihat semua deadline</TombolPil>
            </Box>
          )}
        </Box>
      )}
    </KartuDasbor>
  );
};

DeadlineTerdekatCard.propTypes = {
  deadline: PropTypes.shape({ jenis: PropTypes.object, deadline: PropTypes.string }),
  perJenis: PropTypes.array,
  isLoading: PropTypes.bool,
  timezone: PropTypes.string,
  bisaAtur: PropTypes.bool,
  onAtur: PropTypes.func,
};

export default DeadlineTerdekatCard;
