import PropTypes from 'prop-types';
import { Box, ButtonBase, Typography } from '@mui/material';
import AvatarInisial from 'src/components/dashboard-guru-bk/AvatarInisial';
import { isiBergaris, lavender, permukaanDasborRingan, RADIUS_DASBOR } from 'src/components/glass/gayaDasbor';
import { sorotKaca } from 'src/components/glass/glassGaya';

const fmtTanggal = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(d) : null;
};

// Daftar anak (PRD Portal Wali Web §4 Layar 2) untuk tampilan desktop: nama, kelas, NIS, bagian lengkap,
// dan waktu diperbarui. Urutan mengikuti server (wali utama dulu, lalu A–Z). Klik = lihat isian anak itu.
const DaftarAnakCard = ({ daftar, terpilih, onPilih }) => (
  <Box sx={(theme) => ({ ...permukaanDasborRingan(theme), borderRadius: RADIUS_DASBOR, p: 2.5 })}>
    <Typography component="h2" sx={{ fontWeight: 600, fontSize: 20, letterSpacing: '-0.01em' }}>Daftar anak</Typography>
    <Typography sx={{ fontSize: 15, color: 'text.secondary', mt: 0.25, mb: 1.5 }}>
      {daftar.length} anak terhubung dengan akun ini
    </Typography>
    <Box role="radiogroup" aria-label="Pilih anak" sx={{ display: 'grid', gap: 0.5, mx: -1 }}>
      {daftar.map((a) => {
        const aktif = a.id === terpilih;
        const tanggal = fmtTanggal(a.diperbarui_pada);
        const pct = a.total_bagian ? Math.round((a.bagian_lengkap / a.total_bagian) * 100) : 0;
        return (
          <ButtonBase
            key={a.id}
            role="radio"
            aria-checked={aktif}
            onClick={() => onPilih(a.id)}
            sx={(theme) => ({
              display: 'grid',
              gridTemplateColumns: '36px minmax(0, 1fr) auto',
              alignItems: 'center',
              columnGap: 1.5,
              p: 1.25,
              borderRadius: '18px',
              textAlign: 'left',
              bgcolor: aktif ? (theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.1)' : '#fff') : 'transparent',
              boxShadow: aktif && theme.palette.mode !== 'dark' ? '0 4px 14px rgba(76,84,180,0.14)' : 'none',
              '&:hover': { bgcolor: aktif ? undefined : sorotKaca(theme) },
              '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
            })}
          >
            <AvatarInisial nama={a.nama} />
            <Box sx={{ minWidth: 0 }}>
              <Typography noWrap sx={{ fontWeight: aktif ? 700 : 600, fontSize: 15 }}>{a.nama}</Typography>
              <Typography noWrap sx={{ fontSize: 13, color: 'text.secondary' }}>
                {a.kelas?.nama || 'Belum ada kelas'}
                {a.nis ? ` · NIS ${a.nis}` : ''}
              </Typography>
              <Box sx={(theme) => ({ mt: 0.75, height: 6, borderRadius: '999px', bgcolor: lavender(theme.palette.mode, true), overflow: 'hidden' })}>
                <Box sx={{ height: '100%', width: `${pct}%`, borderRadius: '999px', ...isiBergaris }} />
              </Box>
              <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mt: 0.5 }}>
                {tanggal ? `Diperbarui ${tanggal}` : 'Belum pernah diisi'}
              </Typography>
            </Box>
            <Typography sx={{ fontWeight: 700, fontSize: 15, whiteSpace: 'nowrap' }}>
              {a.bagian_lengkap}/{a.total_bagian}
            </Typography>
          </ButtonBase>
        );
      })}
    </Box>
  </Box>
);

DaftarAnakCard.propTypes = {
  daftar: PropTypes.array.isRequired,
  terpilih: PropTypes.string,
  onPilih: PropTypes.func.isRequired,
};

export default DaftarAnakCard;
