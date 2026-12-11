import { useState } from 'react';
import { Link as RouterLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Badge, Box, ButtonBase, Container, Divider, IconButton, ListItemIcon, Menu, MenuItem, Typography } from '@mui/material';
import { IconBell, IconChevronDown, IconLogout, IconUserCircle, IconUsers } from '@tabler/icons-react';
import PanggungGlass from 'src/components/glass/PanggungGlass';
import AvatarInisial from 'src/components/dashboard-guru-bk/AvatarInisial';
import { UNGU_TUA } from 'src/components/glass/gayaDasbor';
import useLogout from 'src/hooks/useLogout';
import { useNotifSummary } from 'src/components/wali-mobile/useMobileWali';
import { MENU_LAINNYA, MENU_WALI, menuAktif, URL_WALI } from 'src/apps/wali/navWali';

// Kerangka portal Orang Tua / Wali. Ponsel/tablet: satu kolom (maks 560px) + bilah navigasi bawah.
// Desktop (≥ 1200px): lebar dashboard (maks 1200px), navigasi di bilah atas.
// Bilah atas & bawah hampir solid (tanpa backdrop-filter) supaya menggulir tetap mulus di ponsel kelas menengah.
const LEBAR = { xs: 560, lg: 1200 };

const permukaanBilah = (theme) => ({
  bgcolor: theme.palette.mode === 'dark' ? 'rgba(23,28,51,0.96)' : 'rgba(244,246,255,0.96)',
  borderColor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(110,122,170,0.14)',
});

const pilAktif = (theme) => ({
  color: '#fff',
  background: `linear-gradient(135deg, #7C7AF5, ${UNGU_TUA})`,
  boxShadow: '0 6px 14px rgba(94,92,230,0.28)',
  '&:hover': { color: '#fff' },
  ...(theme.palette.mode === 'dark' ? {} : {}),
});

const LayoutWali = () => {
  const user = useSelector((state) => state.user);
  const logout = useLogout();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [akunAnchor, setAkunAnchor] = useState(null);
  const [lainAnchor, setLainAnchor] = useState(null);
  const notif = useNotifSummary();
  const belumDibaca = notif.data?.data?.semua?.unread || 0;
  const aktif = menuAktif(pathname);
  // Halaman isian punya bilah Simpan sendiri di bawah layar.
  const tanpaBilahBawah = pathname.includes(`${URL_WALI}/isi/`);
  const menuDesktopLain = MENU_WALI.filter((m) => !m.desktop);
  const lainAktif = menuDesktopLain.some((m) => m.kode === aktif);

  return (
    <PanggungGlass penuh>
      <Box component="header" sx={(theme) => ({ position: 'sticky', top: 0, zIndex: 10, pt: 'env(safe-area-inset-top)', borderBottom: '1px solid', ...permukaanBilah(theme) })}>
        <Container maxWidth={false} sx={{ maxWidth: LEBAR, display: 'flex', alignItems: 'center', gap: { xs: 1, lg: 2 }, minHeight: { xs: 60, lg: 72 } }}>
          <ButtonBase component={RouterLink} to={URL_WALI} aria-label="Beranda" sx={{ gap: 1.25, borderRadius: '999px', pr: 1, justifyContent: 'flex-start' }}>
            <Box aria-hidden sx={{ width: 40, height: 40, borderRadius: '50%', display: 'grid', placeItems: 'center', color: '#fff', background: 'linear-gradient(135deg, #7C7AF5, #5E5CE6)', boxShadow: '0 6px 14px rgba(94,92,230,0.32)' }}>
              <IconUsers size={20} stroke={1.8} />
            </Box>
            <Box sx={{ textAlign: 'left' }}>
              <Typography sx={{ fontWeight: 700, fontSize: 16, lineHeight: 1.2, letterSpacing: '-0.01em' }}>AbseninAja</Typography>
              <Typography sx={{ fontSize: 13, color: 'text.secondary', lineHeight: 1.2 }}>Orang Tua / Wali</Typography>
            </Box>
          </ButtonBase>

          {/* Navigasi desktop */}
          <Box component="nav" aria-label="Menu utama" sx={{ display: { xs: 'none', lg: 'flex' }, flex: 1, justifyContent: 'center', gap: 0.5 }}>
            {MENU_WALI.filter((m) => m.desktop).map((m) => (
              <ButtonBase
                key={m.kode}
                component={RouterLink}
                to={m.path}
                aria-current={aktif === m.kode ? 'page' : undefined}
                sx={(theme) => ({ minHeight: 42, px: 1.75, borderRadius: '999px', fontSize: 14.5, fontWeight: 600, color: 'text.secondary', '&:hover': { color: 'text.primary', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : '#fff' }, ...(aktif === m.kode ? pilAktif(theme) : {}) })}
              >
                {m.label}
              </ButtonBase>
            ))}
            <ButtonBase
              aria-haspopup="menu"
              aria-expanded={Boolean(lainAnchor)}
              onClick={(e) => setLainAnchor(e.currentTarget)}
              sx={(theme) => ({ minHeight: 42, px: 1.75, gap: 0.5, borderRadius: '999px', fontSize: 14.5, fontWeight: 600, color: 'text.secondary', '&:hover': { color: 'text.primary', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : '#fff' }, ...(lainAktif ? pilAktif(theme) : {}) })}
            >
              Lainnya <IconChevronDown size={16} aria-hidden />
            </ButtonBase>
            <Menu anchorEl={lainAnchor} open={Boolean(lainAnchor)} onClose={() => setLainAnchor(null)} slotProps={{ paper: { sx: { borderRadius: '18px', minWidth: 260, p: 0.5 } } }}>
              {menuDesktopLain.map((m) => {
                const Ikon = m.ikon;
                return (
                  <MenuItem key={m.kode} selected={aktif === m.kode} onClick={() => { setLainAnchor(null); navigate(m.path); }} sx={{ minHeight: 52, borderRadius: '12px', gap: 1 }}>
                    <ListItemIcon sx={{ color: UNGU_TUA }}><Ikon size={20} /></ListItemIcon>
                    <Box>
                      <Typography sx={{ fontWeight: 600, fontSize: 15 }}>{m.label}</Typography>
                      <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>{m.sub}</Typography>
                    </Box>
                  </MenuItem>
                );
              })}
            </Menu>
          </Box>
          <Box sx={{ flex: 1, display: { lg: 'none' } }} />

          <IconButton
            component={RouterLink}
            to={`${URL_WALI}/notifikasi`}
            aria-label={belumDibaca ? `Notifikasi, ${belumDibaca} belum dibaca` : 'Notifikasi'}
            sx={(theme) => ({ width: 48, height: 48, color: aktif === 'notifikasi' || pathname.endsWith('/notifikasi') ? UNGU_TUA : 'text.primary', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : '#fff', boxShadow: theme.palette.mode === 'dark' ? 'none' : '0 4px 14px rgba(76,84,180,0.12)', '&:hover': { bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.14)' : '#fff' } })}
          >
            <Badge color="error" badgeContent={belumDibaca} max={99} overlap="circular">
              <IconBell size={22} />
            </Badge>
          </IconButton>

          <ButtonBase
            aria-label="Menu akun"
            aria-haspopup="menu"
            onClick={(e) => setAkunAnchor(e.currentTarget)}
            sx={(theme) => ({ gap: 0.5, pl: 0.5, pr: 1, minHeight: 48, borderRadius: '999px', color: 'text.primary', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : '#fff', boxShadow: theme.palette.mode === 'dark' ? 'none' : '0 4px 14px rgba(76,84,180,0.12)' })}
          >
            <AvatarInisial nama={user?.name || 'Wali'} />
            <IconChevronDown size={18} aria-hidden />
          </ButtonBase>
          <Menu anchorEl={akunAnchor} open={Boolean(akunAnchor)} onClose={() => setAkunAnchor(null)} slotProps={{ paper: { sx: { borderRadius: '16px', minWidth: 230 } } }}>
            <Box sx={{ px: 2, py: 1 }}>
              <Typography sx={{ fontWeight: 700, fontSize: 15 }}>{user?.name || 'Orang Tua / Wali'}</Typography>
              <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{user?.email}</Typography>
            </Box>
            <MenuItem onClick={() => { setAkunAnchor(null); navigate(`${URL_WALI}/profil`); }} sx={{ minHeight: 48, gap: 1.25, fontWeight: 600 }}>
              <IconUserCircle size={20} />
              Profil saya
            </MenuItem>
            <Divider />
            <MenuItem onClick={logout} sx={{ minHeight: 48, gap: 1.25, color: 'error.dark', fontWeight: 600 }}>
              <IconLogout size={20} />
              Keluar
            </MenuItem>
          </Menu>
        </Container>
      </Box>

      <Container
        maxWidth={false}
        component="main"
        sx={{ maxWidth: LEBAR, pt: { xs: 2.5, lg: 4 }, pb: { xs: 'calc(env(safe-area-inset-bottom) + 120px)', lg: 6 } }}
      >
        <Outlet />
      </Container>

      {/* Bilah navigasi bawah (ponsel/tablet) */}
      {!tanpaBilahBawah && (
        <Box
          component="nav"
          aria-label="Menu utama"
          sx={(theme) => ({ display: { xs: 'block', lg: 'none' }, position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 11, borderTop: '1px solid', pb: 'env(safe-area-inset-bottom)', ...permukaanBilah(theme) })}
        >
          <Box sx={{ maxWidth: 560, mx: 'auto', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', px: 0.5 }}>
            {[...MENU_WALI.filter((m) => m.ponsel), MENU_LAINNYA].map((m) => {
              const Ikon = m.ikon;
              const sedang = aktif === m.kode || (m.kode === 'lainnya' && aktif && !MENU_WALI.find((x) => x.kode === aktif)?.ponsel);
              return (
                <ButtonBase
                  key={m.kode}
                  component={RouterLink}
                  to={m.path}
                  aria-current={sedang ? 'page' : undefined}
                  sx={{ flexDirection: 'column', gap: 0.25, minHeight: 64, color: sedang ? UNGU_TUA : 'text.secondary' }}
                >
                  <Box sx={{ width: 52, height: 30, borderRadius: '999px', display: 'grid', placeItems: 'center', bgcolor: sedang ? 'rgba(124,122,245,0.16)' : 'transparent', transition: 'background-color .2s' }}>
                    <Ikon size={22} stroke={sedang ? 2.2 : 1.8} />
                  </Box>
                  <Typography sx={{ fontSize: 12, fontWeight: sedang ? 700 : 600, color: 'inherit' }}>{m.label}</Typography>
                </ButtonBase>
              );
            })}
          </Box>
        </Box>
      )}
    </PanggungGlass>
  );
};

export default LayoutWali;
