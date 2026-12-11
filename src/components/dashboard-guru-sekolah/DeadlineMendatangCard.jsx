import PropTypes from 'prop-types';
import { Box, Typography, useTheme } from '@mui/material';
import { IconCalendarOff } from '@tabler/icons-react';
import KartuDasbor, { TombolPil } from 'src/components/glass/KartuDasbor';
import KeadaanKosong from 'src/components/dashboard-guru-bk/KeadaanKosong';
import { isiBergaris, isiBergarisOranye, lavender } from 'src/components/glass/gayaDasbor';
import { formatTanggalWaktu, sisaWaktuDeadline } from 'src/components/perangkat-ajar/perangkatAjarConfig';

const TIGA_HARI_MS = 3 * 24 * 60 * 60 * 1000;

// Deadline terdekat (pola "Formation status" referensi): progress unggahan jenis itu, sisa waktu, lalu
// deadline berikutnya sebagai baris ringkas. Oranye bila ≤ 3 hari dan masih ada yang belum diunggah.
const DeadlineMendatangCard = ({ items, timezone, onLihatSemua }) => {
  const mode = useTheme().palette.mode;
  const [utama, ...lainnya] = items;
  const sudah = utama ? utama.total - utama.sisa : 0;
  const pct = utama?.total ? Math.round((sudah / utama.total) * 100) : 0;
  const mendesak = utama && utama.sisa > 0 && utama.waktu - Date.now() <= TIGA_HARI_MS;

  return (
    <KartuDasbor title="Deadline Terdekat" subtitle={utama?.jenis?.label} panahLabel="Kelola perangkat ajar" onPanah={onLihatSemua}>
      {!utama ? (
        <KeadaanKosong icon={IconCalendarOff} title="Tidak ada deadline mendatang">
          Deadline diatur oleh Waka Kurikulum per jenis perangkat ajar.
        </KeadaanKosong>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          <Box
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${sudah} dari ${utama.total} dokumen ${utama.jenis?.label} sudah diunggah`}
            sx={{ height: 48, p: '4px', borderRadius: '999px', bgcolor: mode === 'dark' ? 'rgba(255,255,255,0.08)' : '#fff', boxShadow: 'inset 0 1px 3px rgba(40,50,110,0.06)' }}
          >
            <Box
              sx={{
                height: '100%',
                width: `${Math.max(pct, 6)}%`,
                borderRadius: '999px',
                ...(pct > 0 ? (mendesak ? isiBergarisOranye : isiBergaris) : { bgcolor: lavender(mode, true) }),
                transition: 'width .6s cubic-bezier(.2,.8,.2,1)',
              }}
            />
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            <Box component="b" sx={{ color: 'text.primary', fontWeight: 600 }}>{sudah}</Box> dari {utama.total} dokumen sudah diunggah
          </Typography>

          <Box sx={{ mt: 3 }}>
            <Typography component="p" sx={{ fontSize: '1.375rem', fontWeight: 600, letterSpacing: '-0.01em', color: mendesak ? 'warning.dark' : 'text.primary' }}>
              {sisaWaktuDeadline(utama.deadline)}
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mt: 0.25 }}>
              {formatTanggalWaktu(utama.deadline, timezone)}
              {utama.sisa > 0 ? ` · ${utama.sisa} belum diunggah` : ' · lengkap'}
            </Typography>
          </Box>

          {lainnya.length > 0 && (
            <Box sx={{ mt: 2.5, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600, mb: 0.25 }}>Berikutnya</Typography>
              {lainnya.slice(0, 3).map((d) => (
                <Box key={d.jenis?.kode} sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
                  <Typography variant="body1" noWrap sx={{ flex: 1, minWidth: 0, fontWeight: 500 }}>{d.jenis?.label}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                    {sisaWaktuDeadline(d.deadline)} · {d.sisa ? `${d.sisa}/${d.total} belum` : 'lengkap'}
                  </Typography>
                </Box>
              ))}
            </Box>
          )}

          <Box sx={{ mt: 'auto', pt: 3 }}>
            <TombolPil onClick={onLihatSemua}>Buka perangkat ajar</TombolPil>
          </Box>
        </Box>
      )}
    </KartuDasbor>
  );
};

DeadlineMendatangCard.propTypes = {
  items: PropTypes.array.isRequired,
  timezone: PropTypes.string,
  onLihatSemua: PropTypes.func.isRequired,
};

export default DeadlineMendatangCard;
