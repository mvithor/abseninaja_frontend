// Sidebar akun Admin Sekolah (dan portal lain lewat `portal`, lihat KerangkaAdmin): logo, menu bertingkat (MenuAdmin.jsx), dan kartu pengguna; laci di bawah 1101 px.
import { useEffect } from 'react';
import PropTypes from 'prop-types';
import { Link, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Avatar, Drawer, IconButton, styled } from '@mui/material';
import { IconX } from '@tabler/icons-react';
import { toggleMobileSidebar } from 'src/store/customizer/CustomizerSlice';
import logoTerang from 'src/assets/images/logos/dark-logo.svg';
import { AKAR_ADMIN, rapikanJalur } from '../../theme/admin/rute.js';
import { UKURAN } from '../../theme/admin/token.js';
import { inisial, tanpaGerak } from './gayaBersama.js';
import { DaftarMenuAdmin } from './MenuAdmin.jsx';
import useHitunganIzin from './useHitunganIzin.js';

// styled('div'), bukan Box: CssBaseline lama membulatkan sudut SETIAP .MuiBox-root.
const Rangka = styled('div')({ display: 'flex', flexDirection: 'column', height: '100%' });
const KepalaLogo = styled('div')({ height: UKURAN.logo, flexShrink: 0, display: 'flex', alignItems: 'center', padding: '0 24px' });
const KartuPengguna = styled('div', { shouldForwardProp: (p) => p !== 'ciut' })(({ theme, ciut }) => ({
  margin: 16,
  padding: ciut ? 8 : 12,
  display: 'flex',
  justifyContent: ciut ? 'center' : 'flex-start',
  alignItems: 'center',
  gap: 12,
  flexShrink: 0,
  border: `1px solid ${theme.admin.warna.garis}`,
  borderRadius: 12,
}));
const Lajur = styled('div')({ flexShrink: 0 });
const NamaPengguna = styled('div')(({ theme }) => ({
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  fontFamily: theme.typography.fontFamily,
  '& strong, & span': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  '& strong': { fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.3, color: theme.admin.warna.tinta900 },
  '& span': { fontSize: '0.875rem', lineHeight: 1.6, color: theme.admin.warna.tinta500 },
}));

const labelAdmin = () => 'Admin Sekolah';

const SidebarAdmin = ({ desktop, menuItems, minta = null, onMintaSelesai, portal = {} }) => {
  const {
    akar = AKAR_ADMIN, useHitungan = useHitunganIzin, labelAkun = labelAdmin, labelMenu, jalurMenu, Logo,
  } = portal;
  const customizer = useSelector((state) => state.customizer);
  const user = useSelector((state) => state.user);
  const location = useLocation();
  const { pathname } = location;
  const dispatch = useDispatch();
  const hitungan = useHitungan();

  const ciut = desktop && Boolean(customizer.isCollapse);
  const drawerTerbuka = !desktop && Boolean(customizer.isMobileSidebar);
  const tutup = () => { if (drawerTerbuka) dispatch(toggleMobileSidebar()); };

  // Layar melebar saat drawer terbuka: keadaan drawer dilepas supaya tidak muncul sendiri saat menyempit lagi.
  useEffect(() => {
    if (desktop && customizer.isMobileSidebar) dispatch(toggleMobileSidebar());
  }, [desktop, customizer.isMobileSidebar, dispatch]);

  // Menu ciut hanya menampilkan huruf "a" dari logo yang sama (19 dari 181 satuan lebarnya). Portal boleh memberi logonya sendiri.
  const logo = Logo ? <Logo ciut={ciut} /> : (
    <img
      src={logoTerang}
      alt="abseninaja"
      style={ciut ? { height: 30, width: 17, objectFit: 'cover', objectPosition: 'left' } : { height: 30, width: 'auto' }}
    />
  );
  const nama = user?.name || 'Pengguna';

  const isi = (
    <Rangka>
      <KepalaLogo style={ciut ? { padding: 0, justifyContent: 'center' } : undefined}>
        <Link to={akar} onClick={tutup} aria-label="Abseninaja, ke dasbor" style={{ display: 'flex' }}>
          {logo}
        </Link>
        {!desktop && (
          <IconButton
            aria-label="Tutup menu"
            onClick={tutup}
            color="inherit"
            sx={(t) => ({
              position: 'absolute', right: 12, top: 16, width: 44, height: 44, borderRadius: '12px', color: t.admin.warna.tinta700,
            })}
          >
            <IconX size={20} stroke={1.6} aria-hidden="true" />
          </IconButton>
        )}
      </KepalaLogo>
      <DaftarMenuAdmin
        menuItems={menuItems}
        ciut={ciut}
        laci={!desktop}
        jalur={jalurMenu ? jalurMenu(location) : rapikanJalur(pathname)}
        hitungan={hitungan}
        onPilih={tutup}
        minta={minta}
        onMintaSelesai={onMintaSelesai}
        label={labelMenu}
      />
      <KartuPengguna ciut={ciut}>
        <Avatar
          sx={(theme) => ({
            width: UKURAN.avatar, height: UKURAN.avatar, fontSize: '0.75rem', fontWeight: 600,
            bgcolor: theme.admin.warna.utama, color: theme.admin.warna.utamaTeks,
          })}
          aria-hidden="true"
        >
          {inisial(nama)}
        </Avatar>
        {!ciut && (
          <NamaPengguna>
            <strong>{nama}</strong>
            <span>{labelAkun(user)}</span>
          </NamaPengguna>
        )}
      </KartuPengguna>
    </Rangka>
  );

  const gayaKertas = (lebar) => (theme) => ({
    width: lebar,
    maxWidth: '100vw',
    boxSizing: 'border-box',
    overflowX: 'hidden',
    backgroundColor: theme.admin.warna.kertas,
    backgroundImage: 'none',
    borderRight: `1px solid ${theme.admin.warna.garis}`,
    borderRadius: 0,
    transition: theme.admin.kurangiGerak ? 'none' : 'width 180ms ease',
    ...tanpaGerak,
  });

  if (desktop) {
    const lebar = ciut ? UKURAN.sidebarCiut : UKURAN.sidebar;
    return (
      <Lajur style={{ width: lebar }}>
        <Drawer variant="permanent" open slotProps={{ paper: { sx: gayaKertas(lebar) } }}>{isi}</Drawer>
      </Lajur>
    );
  }

  return (
    <Drawer
      variant="temporary"
      open={drawerTerbuka}
      onClose={tutup}
      transitionDuration={220}
      slotProps={{
        paper: { sx: (theme) => ({ ...gayaKertas(UKURAN.drawer)(theme), maxWidth: '86vw', boxShadow: theme.admin.bayanganMenu }) },
      }}
    >
      {isi}
    </Drawer>
  );
};

SidebarAdmin.propTypes = {
  desktop: PropTypes.bool.isRequired,
  menuItems: PropTypes.array.isRequired,
  minta: PropTypes.shape({ id: PropTypes.string.isRequired }),
  onMintaSelesai: PropTypes.func,
  portal: PropTypes.object,
};

export default SidebarAdmin;
