import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Avatar, IconButton, styled } from '@mui/material';
import { IconMenu2, IconSearch } from '@tabler/icons-react';
import ProfileMenu from 'src/layouts/full/vertical/header/ProfileMenu';
import { toggleMobileSidebar, toggleSidebar } from 'src/store/customizer/CustomizerSlice';
import logoTerang from 'src/assets/images/logos/dark-logo.svg';
import { AKAR_ADMIN } from '../../theme/admin/rute.js';
import { MEDIA, UKURAN } from '../../theme/admin/token.js';
import { inisial, tanpaGerak } from './gayaBersama.js';
import PencarianAdmin from './PencarianAdmin.jsx';
import { pintasanCari } from './pintasan.js';
import { pilihNamaSekolah } from '../../utils/sekolahSesi.js';

const Bilah = styled('header')(({ theme }) => ({
  position: 'sticky',
  top: 0,
  zIndex: theme.zIndex.appBar,
  boxSizing: 'border-box',
  height: UKURAN.bilah,
  flexShrink: 0,
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  padding: '0 32px',
  backgroundColor: theme.admin.warna.kertas,
  color: theme.admin.warna.tinta700,
  borderBottom: `1px solid ${theme.admin.warna.garis}`,
  fontFamily: theme.typography.fontFamily,
  [`@media ${MEDIA.ponsel}`]: {
    height: `calc(${UKURAN.bilahPonsel}px + env(safe-area-inset-top, 0px))`,
    paddingTop: 'env(safe-area-inset-top, 0px)',
    paddingLeft: 10,
    paddingRight: 10,
    gap: 6,
  },
  ...tanpaGerak,
}));
const Ruang = styled('div')({ flex: 1 });

const labelAdmin = () => 'Admin Sekolah';

const BilahAtasAdmin = ({ desktop, ponsel, menuItems, portal = {} }) => {
  // `tanpaCari`: rancangan portal itu tidak memuat pencarian; logo tampil selama sidebar tersembunyi. `gayaBilah`: jarak pengganti.
  const { akar = AKAR_ADMIN, labelAkun = labelAdmin, Lonceng, tanpaCari = false, gayaBilah } = portal;
  const customizer = useSelector((state) => state.customizer);
  const user = useSelector((state) => state.user);
  const dispatch = useDispatch();
  const [cariPonsel, setCariPonsel] = useState(false);
  const kolomCari = useRef(null);
  const tombolCari = useRef(null);
  const modeCariPonsel = ponsel && cariPonsel;

  useEffect(() => {
    if (tanpaCari) return undefined;
    const tekan = (e) => {
      if (!pintasanCari(e)) return;
      e.preventDefault();
      if (ponsel) setCariPonsel(true);
      kolomCari.current?.focus();
    };
    window.addEventListener('keydown', tekan);
    return () => window.removeEventListener('keydown', tekan);
  }, [ponsel, tanpaCari]);

  // Layar melebar saat mode cari terbuka: keadaannya dilepas supaya tidak muncul sendiri saat menyempit lagi.
  useEffect(() => {
    if (!ponsel) setCariPonsel(false);
  }, [ponsel]);

  // "Batal" atau Esc di ponsel: fokus kembali ke pemicunya. Sesudah memilih hasil, halaman tujuan yang dipakai.
  const kembalikanFokusRef = useRef(false);
  const tutupCari = (kembalikanFokus) => {
    kembalikanFokusRef.current = kembalikanFokus;
    setCariPonsel(false);
  };
  useEffect(() => {
    if (modeCariPonsel || !kembalikanFokusRef.current) return;
    kembalikanFokusRef.current = false;
    tombolCari.current?.focus();
  }, [modeCariPonsel]);

  if (modeCariPonsel) {
    return (
      <Bilah>
        <PencarianAdmin ref={kolomCari} menuItems={menuItems} portal={portal} penuh onTutup={tutupCari} />
      </Bilah>
    );
  }

  const nama = user?.name || 'Pengguna';
  const logo = (
    <Link to={akar} aria-label="Abseninaja, ke dasbor" style={{ display: 'flex', minWidth: 0 }}>
      <img src={logoTerang} alt="abseninaja" style={{ height: 20, maxWidth: '100%' }} />
    </Link>
  );
  return (
    <Bilah sx={gayaBilah}>
      <IconButton
        color="inherit"
        aria-label={desktop ? (customizer.isCollapse ? 'Lebarkan menu' : 'Ciutkan menu') : 'Buka menu'}
        aria-expanded={desktop ? !customizer.isCollapse : Boolean(customizer.isMobileSidebar)}
        onClick={() => dispatch(desktop ? toggleSidebar() : toggleMobileSidebar())}
        sx={{ width: 44, height: 44, flexShrink: 0 }}
      >
        <IconMenu2 size={20} stroke={1.6} aria-hidden="true" />
      </IconButton>
      {tanpaCari && !desktop && logo}
      {!tanpaCari && (ponsel ? logo : <PencarianAdmin ref={kolomCari} menuItems={menuItems} portal={portal} />)}
      <Ruang />
      {!tanpaCari && ponsel && (
        <IconButton ref={tombolCari} color="inherit" aria-label="Cari" onClick={() => setCariPonsel(true)} sx={{ width: 44, height: 44 }}>
          <IconSearch size={20} stroke={1.6} aria-hidden="true" />
        </IconButton>
      )}
      {Lonceng && <Lonceng akar={akar} />}
      <ProfileMenu
        keteranganAkun={[labelAkun(user), pilihNamaSekolah({ user })].filter(Boolean).join(', ')}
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

BilahAtasAdmin.propTypes = {
  desktop: PropTypes.bool.isRequired, ponsel: PropTypes.bool.isRequired, menuItems: PropTypes.array.isRequired,
  portal: PropTypes.object,
};

export default BilahAtasAdmin;
