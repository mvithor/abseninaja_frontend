import { useContext } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, ButtonBase, Typography } from '@mui/material';
import { IconBell, IconChevronRight, IconLogout, IconUserCircle } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { merahTeks, ubinIkon, UNGU_TUA } from 'src/components/glass/gayaDasbor';
import useLogout from 'src/hooks/useLogout';
import { JudulHalaman, KartuWali } from 'src/apps/wali/pantau/komponen';
import { MENU_WALI, URL_WALI } from 'src/apps/wali/navWali';
import { KonteksKantinWali } from 'src/apps/kantin-gerbang/konteksKantinWali';

// Menu lengkap untuk ponsel (bilah bawah hanya memuat 4 menu utama + "Lainnya").
const BARIS = [
  ...MENU_WALI.filter((m) => !m.ponsel),
  { kode: 'notifikasi', label: 'Notifikasi', path: `${URL_WALI}/notifikasi`, ikon: IconBell, sub: 'Informasi sekolah dan tugas' },
  { kode: 'profil', label: 'Profil saya', path: `${URL_WALI}/profil`, ikon: IconUserCircle, sub: 'Data diri dan anak yang terhubung' },
];

const gayaBaris = { width: '100%', justifyContent: 'flex-start', textAlign: 'left', gap: 1.5, p: 1.25, borderRadius: '12px', '&:hover': { bgcolor: 'action.hover' } };

const LainnyaWali = () => {
  const logout = useLogout();
  const kantin = useContext(KonteksKantinWali);
  return (
    <PageContainer title="Menu · Orang Tua / Wali" description="Semua menu portal orang tua">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2, maxWidth: 640, mx: 'auto', width: '100%' }}>
        <JudulHalaman judul="Menu lainnya" />
        <KartuWali tunda={40} sx={{ p: { xs: 1, sm: 1.5 } }}>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {BARIS.filter((m) => kantin || m.kode !== 'kantin').map((m) => {
              const Ikon = m.ikon;
              return (
                <Box component="li" key={m.kode}>
                  <ButtonBase component={RouterLink} to={m.path} sx={gayaBaris}>
                    <Box aria-hidden sx={(theme) => ubinIkon(theme, UNGU_TUA, 44)}>
                      <Ikon size={22} />
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 700, fontSize: 15.5 }}>{m.label}</Typography>
                      {m.sub && <Typography sx={{ fontSize: 13.5, color: 'text.secondary' }}>{m.sub}</Typography>}
                    </Box>
                    <IconChevronRight size={20} aria-hidden />
                  </ButtonBase>
                </Box>
              );
            })}
          </Box>
        </KartuWali>
        <KartuWali tunda={80} sx={{ p: { xs: 1, sm: 1.5 } }}>
          <ButtonBase onClick={logout} sx={({ palette }) => ({ ...gayaBaris, color: merahTeks(palette) })}>
            <Box aria-hidden sx={(theme) => ubinIkon(theme, theme.palette.error.dark, 44)}>
              <IconLogout size={22} />
            </Box>
            <Typography sx={{ flex: 1, fontWeight: 700, fontSize: 15.5, color: 'inherit' }}>Keluar</Typography>
          </ButtonBase>
        </KartuWali>
      </Box>
    </PageContainer>
  );
};

export default LainnyaWali;
