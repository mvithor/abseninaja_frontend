// Bilah atas portal orang tua: tombol menu, logo saat sidebar berupa laci, lonceng, dan menu akun. Tanpa kolom cari.
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Avatar, IconButton, styled } from '@mui/material';
import { IconMenu2, IconUserCircle } from '@tabler/icons-react';
import ProfileMenu from 'src/layouts/full/vertical/header/ProfileMenu';
import { toggleMobileSidebar, toggleSidebar } from 'src/store/customizer/CustomizerSlice';
import LogoAbseninaja from 'src/layouts/full/shared/logo/LogoAbseninaja';
import { inisial } from 'src/layouts/admin-sekolah/gayaBersama';
import { pilihNamaSekolah } from 'src/utils/sekolahSesi';
import { useNamaAnakBeranda } from 'src/components/wali-mobile/useMobileWali';
import { URL_WALI } from 'src/apps/wali/navWali';
import { MEDIA, UKURAN } from 'src/theme/admin/token';
import LoncengWali from './LoncengWali.jsx';

const Bilah = styled('header')(({ theme }) => ({
  position: 'sticky',
  top: 0,
  zIndex: theme.zIndex.appBar,
  boxSizing: 'border-box',
  height: UKURAN.bilah,
  flexShrink: 0,
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '0 32px',
  backgroundColor: theme.admin.warna.kertas,
  color: theme.admin.warna.tinta700,
  borderBottom: `1px solid ${theme.admin.warna.garis}`,
  [`@media ${MEDIA.ponsel}`]: {
    height: `calc(${UKURAN.bilahPonsel}px + env(safe-area-inset-top, 0px))`,
    padding: 'env(safe-area-inset-top, 0px) 4px 0',
    gap: 4,
  },
}));
const Ruang = styled('div')({ flex: 1 });

const PILIHAN_AKUN = [{ href: `${URL_WALI}/profil`, title: 'Profil saya', ikon: IconUserCircle }];
const URL_KANTIN_WALI = `${URL_WALI}/kantin`;

const BilahAtasWali = ({ desktop }) => {
  const customizer = useSelector((state) => state.customizer);
  const user = useSelector((state) => state.user);
  const dispatch = useDispatch();
  const terbatasRefund = Boolean(user?.aksesTerbatasRefund);
  const nama = user?.name || 'Orang tua';
  // Anak di lebih dari satu sekolah: satu nama sekolah akan menyesatkan. Hanya membaca cache yang diisi Beranda.
  const anak = useNamaAnakBeranda({ enabled: false }).data?.data;
  const banyakSekolah = new Set((anak || []).map((a) => a.sekolah_id ?? a.nama_sekolah)).size > 1;
  return (
    <Bilah>
      <IconButton
        color="inherit"
        aria-label={desktop ? (customizer.isCollapse ? 'Lebarkan menu' : 'Ciutkan menu') : 'Buka menu'}
        aria-expanded={desktop ? !customizer.isCollapse : Boolean(customizer.isMobileSidebar)}
        onClick={() => dispatch(desktop ? toggleSidebar() : toggleMobileSidebar())}
        sx={{ width: 44, height: 44, flexShrink: 0 }}
      >
        <IconMenu2 size={20} stroke={1.6} aria-hidden="true" />
      </IconButton>
      {!desktop && (
        <Link
          to={terbatasRefund ? URL_KANTIN_WALI : URL_WALI}
          aria-label={terbatasRefund ? 'Abseninaja, pengembalian saldo kantin' : 'Abseninaja, ke beranda'}
          style={{ display: 'flex', minWidth: 0, marginLeft: 8 }}
        >
          <LogoAbseninaja diBilah />
        </Link>
      )}
      <Ruang />
      {!terbatasRefund && <LoncengWali />}
      <ProfileMenu
        pilihan={terbatasRefund ? [] : PILIHAN_AKUN}
        keteranganAkun={[
          terbatasRefund ? 'Orang tua (mode pengembalian saldo)' : 'Orang tua',
          !banyakSekolah && pilihNamaSekolah({ user }),
        ].filter(Boolean).join(', ')}
        avatar={(
          <Avatar
            sx={(theme) => ({
              width: UKURAN.avatar, height: UKURAN.avatar, fontSize: '0.8125rem', fontWeight: 700,
              bgcolor: theme.admin.warna.utama, color: theme.admin.warna.utamaTeks,
            })}
            aria-hidden="true"
          >
            {inisial(nama)}
          </Avatar>
        )}
      />
    </Bilah>
  );
};
BilahAtasWali.propTypes = { desktop: PropTypes.bool.isRequired };

export default BilahAtasWali;
