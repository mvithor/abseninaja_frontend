import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton, Typography, useTheme } from '@mui/material';
import { IconMoodSmile } from '@tabler/icons-react';
import AvatarInisial from 'src/components/dashboard-guru-bk/AvatarInisial';
import KeadaanKosong from 'src/components/dashboard-guru-bk/KeadaanKosong';
import { sorotKaca } from 'src/components/glass/glassGaya';
import KartuDasbor from 'src/components/glass/KartuDasbor';
import { isiBergaris, lavender } from 'src/components/glass/gayaDasbor';

const MAKS_TAMPIL = 5;

// Guru dengan dokumen belum diunggah terbanyak (urut dari server). Klik = detail perangkat ajar guru.
const GuruBelumLengkapCard = ({ guruList, isLoading, onBuka, onLihatSemua }) => {
  const mode = useTheme().palette.mode;
  return (
    <KartuDasbor
      title="Guru Belum Lengkap"
      subtitle={isLoading ? undefined : <><b>{guruList.length}</b> guru masih punya dokumen belum diunggah</>}
      panahLabel="Lihat semua guru belum lengkap"
      onPanah={onLihatSemua}
    >
      {isLoading ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {[1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={56} sx={{ borderRadius: '16px' }} />)}
        </Box>
      ) : guruList.length === 0 ? (
        <KeadaanKosong positif icon={IconMoodSmile} title="Semua guru sudah melengkapi">
          Tidak ada guru yang masih punya dokumen belum diunggah.
        </KeadaanKosong>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', mx: -1 }}>
          {guruList.slice(0, MAKS_TAMPIL).map((g) => (
            <ButtonBase
              key={g.guru_id}
              onClick={() => onBuka(g.guru_id)}
              aria-label={`${g.nama}: ${g.belum_unggah} dokumen belum diunggah, kelengkapan ${g.kelengkapan_persen} persen. Buka detail`}
              sx={(theme) => ({
                display: 'grid',
                gridTemplateColumns: '36px minmax(0, 1fr) auto',
                alignItems: 'center',
                columnGap: 1.5,
                px: 1,
                py: 1,
                borderRadius: '16px',
                textAlign: 'left',
                '&:hover, &.Mui-focusVisible': { bgcolor: sorotKaca(theme) },
                '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
              })}
            >
              <AvatarInisial nama={g.nama} />
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body1" noWrap sx={{ fontWeight: 500 }}>{g.nama}</Typography>
                <Box sx={{ mt: 0.75, height: 6, borderRadius: '999px', bgcolor: lavender(mode, true), overflow: 'hidden' }}>
                  <Box sx={{ height: '100%', width: `${g.kelengkapan_persen}%`, borderRadius: '999px', ...isiBergaris }} />
                </Box>
              </Box>
              <Box sx={{ textAlign: 'right' }}>
                <Typography variant="body1" sx={{ fontWeight: 600 }}>{g.kelengkapan_persen}%</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{g.belum_unggah} belum</Typography>
              </Box>
            </ButtonBase>
          ))}
        </Box>
      )}
    </KartuDasbor>
  );
};

GuruBelumLengkapCard.propTypes = {
  guruList: PropTypes.array.isRequired,
  isLoading: PropTypes.bool,
  onBuka: PropTypes.func.isRequired,
  onLihatSemua: PropTypes.func.isRequired,
};

export default GuruBelumLengkapCard;
