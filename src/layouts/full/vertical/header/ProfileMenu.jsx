import { useState } from 'react';
import PropTypes from 'prop-types';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { Box, Menu, MenuItem, Avatar, Typography, Divider, Button, IconButton, useMediaQuery } from '@mui/material';
import * as dropdownData from './data';
import { IconLock, IconLogout, IconMail, IconSwitchHorizontal } from '@tabler/icons-react';
import { Stack } from '@mui/system';
import ProfileImg from 'src/assets/images/profile/user-1.jpg'
import isiAvatarProfil from '../../isiAvatarProfil.js';
import Scrollbar from 'src/components/custom-scroll/Scrollbar';
import useLogout from 'src/hooks/useLogout';
import { getUserPortals, labelPortal } from 'src/portals/registry';
import { sesiPresensiSaja } from 'src/apps/presensi-pegawai/sesiPresensi';
import { bersihkanKinerjaGuru } from 'src/apps/kepala-sekolah/penjagaKinerjaGuru';
import { bersihkanCachePrivat } from 'src/utils/cacheSesi';
import { MEDIA } from 'src/theme/admin/token';
import { mintaPindah } from 'src/utils/penjagaPindah';


// `avatar`: isi tombol pemicu pengganti, dipakai kerangka admin sekolah (inisial). Menunya mengikuti rancangan admin:
// kartu 320 px berisi daftar 260 px tanpa judul dan foto, pilihan 44 px; di ponsel lembar dari bawah. Tanpa prop ini
// tampilan lama untuk portal lain. `pilihan`: tautan pengganti "Ganti Password" (portal orang tua), hanya pada menu ber-`avatar`.
// Kekhususan ganda: MuiMenuItem menyetel min-height auto pada layar lebar.
const PILIHAN_AKUN = (ponsel) => (t) => ({
  '&.MuiMenuItem-root': { minHeight: ponsel ? 42 : 44 }, '&.Mui-focusVisible': { outlineOffset: -2 },
  gap: '10px', px: '10px', py: 0, borderRadius: '6px', fontSize: '14px', lineHeight: 1, color: t.admin.warna.tinta900,
  '&:hover': { backgroundColor: t.admin.warna.aktifLatar, color: t.admin.warna.aktifTeks },
});

const GARIS_MENU = (t) => ({ '&&': { m: '6px 0' }, borderColor: t.admin.warna.garis });

const kertasMenu = (ponsel) => (t) => ({
  border: `1px solid ${t.admin.warna.garis}`, borderRadius: '12px',
  ...(ponsel
    // Popover menulis posisinya sebagai gaya sebaris, jadi lembar bawah harus menimpanya.
    ? {
      position: 'fixed', top: 'auto !important', left: '0 !important', right: 0, bottom: 0, width: '100%',
      maxWidth: '100% !important', m: 0, borderRadius: '12px 12px 0 0', borderWidth: '1px 0 0',
      p: '12px 18px calc(20px + env(safe-area-inset-bottom))',
      '&::before': { content: '""', display: 'block', width: 36, height: 4, borderRadius: '2px', background: t.admin.warna.garis, m: '0 auto 12px' },
    }
    : { width: 320, mt: '6px', p: '16px' }),
});

/** Penanda akun, bukan pilihan. `disabled` dan `muiSkipListHighlight` hanya dibaca Menu agar fokus melewatinya. */
const KepalaAkun = ({ nama, keterangan }) => (
  <Box
    component="li"
    role="presentation"
    sx={(t) => ({ p: '8px 10px 12px', mb: '6px', borderBottom: `1px solid ${t.admin.warna.garis}`, borderRadius: 0, fontSize: '14px', lineHeight: 1.6 })}
  >
    <Box component="b" sx={{ display: 'block', fontWeight: 600, overflowWrap: 'anywhere' }}>{nama}</Box>
    <Box component="span" sx={(t) => ({ color: t.admin.warna.tinta500, overflowWrap: 'anywhere' })}>{keterangan}</Box>
  </Box>
);
KepalaAkun.propTypes = { nama: PropTypes.string.isRequired, keterangan: PropTypes.string.isRequired, disabled: PropTypes.bool };
KepalaAkun.muiSkipListHighlight = true;
const ProfileMenu = ({ avatar, keteranganAkun, pilihan }) => {
  const ponsel = useMediaQuery(MEDIA.ponsel);
  const user = useSelector((state) => state.user)
  const [anchorEl2, setAnchorEl2] = useState(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const handleLogout = useLogout();
  const queryClient = useQueryClient();

  // Portal yang boleh diakses akun ini (lihat src/portals/registry.js)
  const portals = getUserPortals(user);
  const activePortal = portals.find((portal) => pathname.startsWith(portal.path));
  const otherPortals = portals.filter((portal) => portal.key !== activePortal?.key);
  const roleLabel = portals.map((portal) => labelPortal(portal, user)).join(', ') || user?.role || 'User';
  // Sesi presensi terbatas menerima 403 pada rute ganti sandi, jadi tautannya disembunyikan.
  const tautanProfil = sesiPresensiSaja(user?.accessToken) ? [] : dropdownData.profileAdmin;

  const fotoProfil = isiAvatarProfil(user, ProfileImg);

  const handleClick2 = (event) => {
    setAnchorEl2(event.currentTarget);
  };
  const handleClose2 = () => {
    setAnchorEl2(null);
  };
  const handleSwitchPortal = (path) => {
    handleClose2();
    // Halaman yang punya isian belum dikirim menahan dulu; cache baru dibuang bila pindah benar-benar dilakukan.
    mintaPindah(() => {
      // Pindah portal: nama guru dan peringkat Kinerja Guru tidak boleh tinggal di cache portal lain.
      bersihkanKinerjaGuru(queryClient, { userId: user?.userId ?? undefined });
      // Dan semua kueri privat lain (daftar murid, data portal asal) dibuang; hanya kunci netral bertahan, konteks disegarkan.
      bersihkanCachePrivat(queryClient);
      navigate(path);
    });
  };
  const keluar = () => {
    handleClose2();
    mintaPindah(handleLogout);
  };

  return (
    <Box>
      <IconButton
        size="large"
        aria-label="Buka menu profil"
        color="inherit"
        aria-controls="msgs-menu"
        aria-haspopup="true"
        sx={{
          ...(typeof anchorEl2 === 'object' && {
            color: 'primary.main',
          }),
          // Avatar 36 px + 4 px: tombol 44 px, muat di bilah ponsel 56 px.
          ...(avatar && { p: '4px' }),
        }}
        onClick={handleClick2}
      >
        {avatar ?? (
          <Avatar
            {...fotoProfil}
            alt={user?.name || 'User'}
            sx={{
              width: 35,
              height: 35,
              ...fotoProfil.sx,
            }}
          />
        )}
      </IconButton>
      {avatar && (
        <Menu
          id="msgs-menu"
          anchorEl={anchorEl2}
          open={Boolean(anchorEl2)}
          onClose={handleClose2}
          anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
          transformOrigin={{ horizontal: 'right', vertical: 'top' }}
          slotProps={{
            paper: { sx: kertasMenu(ponsel) },
            list: { sx: { width: ponsel ? '100%' : 260, p: ponsel ? 0 : '8px' } },
            backdrop: { invisible: !ponsel },
          }}
        >
          <KepalaAkun disabled nama={user?.name || 'Pengguna'} keterangan={keteranganAkun || user?.email || roleLabel} />
          {(pilihan || tautanProfil).map((profile) => {
            const Ikon = profile.ikon || IconLock;
            return (
              <MenuItem key={profile.title} component={Link} to={profile.href} onClick={handleClose2} sx={PILIHAN_AKUN(ponsel)}>
                <Ikon size={18} stroke={1.6} aria-hidden="true" />
                {profile.title}
              </MenuItem>
            );
          })}
          {portals.length > 1 && otherPortals.map((portal) => (
            <MenuItem key={portal.key} onClick={() => handleSwitchPortal(portal.path)} sx={PILIHAN_AKUN(ponsel)}>
              <IconSwitchHorizontal size={18} stroke={1.6} aria-hidden="true" />
              {`Beralih ke ${labelPortal(portal, user)}`}
            </MenuItem>
          ))}
          <Divider component="li" sx={GARIS_MENU} />
          <MenuItem onClick={keluar} sx={PILIHAN_AKUN(ponsel)}>
            <IconLogout size={18} stroke={1.6} aria-hidden="true" />
            Keluar
          </MenuItem>
        </Menu>
      )}
      {/* ------------------------------------------- */}
      {/* Profile Dropdown */}
      {/* ------------------------------------------- */}
      {!avatar && <Menu
        id="msgs-menu"
        anchorEl={anchorEl2}
        keepMounted
        open={Boolean(anchorEl2)}
        onClose={handleClose2}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        sx={{
          '& .MuiMenu-paper': {
            width: '360px',
            mt: 2
          },
        }}
      >
        <Scrollbar sx={{ height: '100%', maxHeight: '85vh' }}>
          <Box p={3}>
            <Typography variant="h5">User Profile</Typography>
            <Stack direction="row" py={3} spacing={2} alignItems="center">
              <Avatar {...fotoProfil} alt={user?.name || 'User'} sx={{ width: 95, height: 95, ...fotoProfil.sx, fontSize: '2rem' }} />
              <Box>
                <Typography variant="subtitle2" color="textPrimary" fontWeight={600}>
                {user?.name || 'Guest'}
                </Typography>
                <Typography variant="subtitle2" color="textSecondary">
                {roleLabel}
                </Typography>
                <Typography
                  variant="subtitle2"
                  color="textSecondary"
                  display="flex"
                  alignItems="center"
                  gap={1}
                >
                  <IconMail width={15} height={15} />
                  {user?.email || 'User'}
                </Typography>
              </Box>
            </Stack>
            <Divider />
            {tautanProfil.map((profile) => (
              <Box key={profile.title}>
                <Box sx={{ py: 2, px: 0 }} className="hover-text-primary">
                  <Link to={profile.href}>
                    <Stack direction="row" spacing={2}>
                      <Box
                        width="45px"
                        height="45px"
                        bgcolor="primary.light"
                        display="flex"
                        alignItems="center"
                        justifyContent="center"
                      >
                        <Avatar
                          src={profile.icon}
                          alt={profile.icon}
                          sx={{
                            width: 24,
                            height: 24,
                            borderRadius: 0,
                          }}
                        />
                      </Box>
                      <Box>
                        <Typography
                          variant="subtitle2"
                          fontWeight={600}
                          color="textPrimary"
                          className="text-hover"
                          noWrap
                          sx={{
                            width: '240px',
                          }}
                        >
                          {profile.title}
                        </Typography>
                        <Typography
                          color="textSecondary"
                          variant="subtitle2"
                          sx={{
                            width: '240px',
                          }}
                          noWrap
                        >
                          {profile.subtitle}
                        </Typography>
                      </Box>
                    </Stack>
                  </Link>
                </Box>
              </Box>
            ))}
            {portals.length > 1 && otherPortals.length > 0 && (
              <>
                <Divider />
                <Box py={2}>
                  <Typography variant="subtitle2" color="textSecondary" mb={1}>
                    Beralih portal
                  </Typography>
                  <Stack spacing={1}>
                    {otherPortals.map((portal) => (
                      <Button
                        key={portal.key}
                        onClick={() => handleSwitchPortal(portal.path)}
                        variant="text"
                        color="primary"
                        startIcon={<IconSwitchHorizontal size={18} aria-hidden="true" />}
                        sx={{ justifyContent: 'flex-start' }}
                      >
                        {labelPortal(portal, user)}
                      </Button>
                    ))}
                  </Stack>
                </Box>
              </>
            )}
            <Box mt={2}>
              <Button
                onClick={keluar}
                variant="outlined"
                color="primary"
                fullWidth
              >
                Logout
              </Button>
            </Box>
          </Box>
        </Scrollbar>
      </Menu>}
    </Box>
  );
};

ProfileMenu.propTypes = { avatar: PropTypes.node, keteranganAkun: PropTypes.string, pilihan: PropTypes.array };

export default ProfileMenu;