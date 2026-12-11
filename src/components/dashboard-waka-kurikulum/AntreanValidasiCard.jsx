import PropTypes from 'prop-types';
import { Box, Button, ButtonBase, Card, CircularProgress, Skeleton, Typography } from '@mui/material';
import { IconChecks, IconChevronRight } from '@tabler/icons-react';
import AvatarInisial from 'src/components/dashboard-guru-bk/AvatarInisial';
import KeadaanKosong from 'src/components/dashboard-guru-bk/KeadaanKosong';
import { permukaanGlass, sorotKaca } from 'src/components/glass/glassGaya';
import { waktuRelatif } from 'src/components/pengaduan-bk/pengaduanConfig';
import { RADIUS_DASBOR } from 'src/components/glass/gayaDasbor';

const KOLOM = {
  xs: '40px minmax(0, 1fr) auto',
  md: '40px minmax(0, 1.1fr) minmax(0, 1.6fr) minmax(0, 0.7fr) 96px 88px',
};

// Unggahan terbaru yang menunggu keputusan Waka, sebagai baris-baris ringkas (gaya "Recent emails" referensi).
// Klik baris = validasi langsung. Pada semester arsip validasi ditolak server, jadi baris membuka detail guru.
const AntreanValidasiCard = ({ antrean, jumlahMenunggu, isLoading, bisaValidasi, memuatId, onValidasi, onLihatSemua }) => (
  <Box>
    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5, mb: 1.5, px: 1 }}>
      <Typography component="h2" sx={{ fontSize: '1.375rem', fontWeight: 600, letterSpacing: '-0.01em' }}>
        Antrean Validasi
      </Typography>
      {!isLoading && (
        <Typography variant="body1" color="text.secondary">
          {jumlahMenunggu} dokumen menunggu
        </Typography>
      )}
      <Button size="small" onClick={onLihatSemua} endIcon={<IconChevronRight size={16} />} sx={{ ml: 'auto', fontWeight: 600 }}>
        Lihat semua
      </Button>
    </Box>

    <Card elevation={0} sx={(theme) => ({ ...permukaanGlass(theme), borderRadius: RADIUS_DASBOR, p: { xs: 1, sm: 1.5 } })}>
      {isLoading ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, p: 1 }}>
          {[1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={52} sx={{ borderRadius: '16px' }} />)}
        </Box>
      ) : antrean.length === 0 ? (
        <KeadaanKosong positif icon={IconChecks} title="Tidak ada antrean validasi">
          Semua unggahan guru sudah divalidasi. Unggahan baru akan muncul di sini.
        </KeadaanKosong>
      ) : (
        antrean.map((a) => (
          <ButtonBase
            key={a.dokumen_id}
            onClick={() => onValidasi(a)}
            aria-label={`${a.guru?.nama}: ${a.jenis?.label}, ${a.mapel?.nama} ${a.kelas?.nama || ''}. ${bisaValidasi ? 'Validasi' : 'Buka detail guru'}`}
            sx={(theme) => ({
              width: '100%',
              display: 'grid',
              gridTemplateColumns: KOLOM,
              alignItems: 'center',
              columnGap: 2,
              px: { xs: 1, sm: 1.5 },
              py: 1.25,
              borderRadius: '16px',
              textAlign: 'left',
              transition: 'background-color .15s',
              '&:hover, &.Mui-focusVisible': { bgcolor: sorotKaca(theme) },
              '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
            })}
          >
            <AvatarInisial nama={a.guru?.nama} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body1" noWrap sx={{ fontWeight: 500 }}>{a.guru?.nama}</Typography>
              <Typography variant="body2" color="text.secondary" noWrap sx={{ display: { md: 'none' } }}>
                {a.jenis?.label} · {a.mapel?.nama} {a.kelas?.nama || ''}
              </Typography>
            </Box>
            <Typography variant="body1" noWrap sx={{ display: { xs: 'none', md: 'block' } }}>
              {a.jenis?.label} · {a.mapel?.nama}
            </Typography>
            <Typography variant="body1" color="text.secondary" noWrap sx={{ display: { xs: 'none', md: 'block' } }}>
              {a.kelas?.nama || '-'}
            </Typography>
            <Typography
              variant="body1"
              noWrap
              sx={{ display: { xs: 'none', md: 'block' }, color: a.terlambat ? 'error.main' : 'text.secondary', fontWeight: a.terlambat ? 600 : 400 }}
            >
              {a.terlambat ? 'Terlambat' : `Versi ${a.versi}`}
            </Typography>
            <Box sx={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
              {memuatId === a.dokumen_id ? (
                <CircularProgress size={18} />
              ) : (
                <Typography variant="body2" color="text.secondary">{waktuRelatif(a.diunggah_pada)}</Typography>
              )}
            </Box>
          </ButtonBase>
        ))
      )}
    </Card>
  </Box>
);

AntreanValidasiCard.propTypes = {
  antrean: PropTypes.array.isRequired,
  jumlahMenunggu: PropTypes.number,
  isLoading: PropTypes.bool,
  bisaValidasi: PropTypes.bool,
  memuatId: PropTypes.string,
  onValidasi: PropTypes.func.isRequired,
  onLihatSemua: PropTypes.func.isRequired,
};

export default AntreanValidasiCard;
