// Bilah atas portal BK (rancangan .tb): tombol menu, logo (≤1100), kolom cari, lonceng, dan avatar.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Avatar, IconButton, styled } from '@mui/material';
import { IconMenu2, IconSearch } from '@tabler/icons-react';
import ProfileMenu from 'src/layouts/full/vertical/header/ProfileMenu';
import { toggleMobileSidebar, toggleSidebar } from 'src/store/customizer/CustomizerSlice';
import { pilihNamaSekolah } from 'src/utils/sekolahSesi';
import { MEDIA, UKURAN } from '../../theme/admin/token.js';
import { inisial, tanpaGerak } from '../admin-sekolah/gayaBersama.js';
import PencarianAdmin from '../admin-sekolah/PencarianAdmin.jsx';
import { pintasanCari } from '../admin-sekolah/pintasan.js';
import LogoAbseninaja from '../full/shared/logo/LogoAbseninaja.jsx';

const SEDANG = '@media (max-width:1100px)';
const PONSEL = `@media ${MEDIA.ponsel}`;

const Bilah = styled('header')(({ theme }) => {
  const w = theme.admin.warna;
  return {
    position: 'sticky',
    top: 0,
    zIndex: theme.zIndex.appBar,
    boxSizing: 'border-box',
    height: UKURAN.bilah,
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    padding: '0 32px',
    backgroundColor: w.kertas,
    color: w.tinta700,
    borderBottom: `1px solid ${w.garis}`,
    fontFamily: theme.typography.fontFamily,
    [SEDANG]: { padding: '0 16px', gap: 8, '& kbd': { display: 'none' } },
    [PONSEL]: {
      height: `calc(${UKURAN.bilahPonsel}px + env(safe-area-inset-top, 0px))`,
      padding: 'env(safe-area-inset-top, 0px) 8px 0 4px',
      gap: 4,
    },
    // Mode cari ponsel: seluruh bilah menjadi satu kotak cari bergaris dengan "Batal" di dalamnya.
    '&[data-cari]': {
      padding: 'env(safe-area-inset-top, 0px) 8px 0',
      '& [role="search"]': {
        position: 'relative', height: UKURAN.cariTinggi, boxSizing: 'border-box', padding: '0 6px 0 14px', gap: 10,
        border: `1px solid ${w.garis}`, borderRadius: 12,
        '&:focus-within': { borderColor: w.fokus, boxShadow: `0 0 0 3px ${w.cincinIsian}` },
      },
      '& [role="search"] > div:first-of-type': { height: 'auto', padding: 0, border: 0, boxShadow: 'none' },
      '& [role="search"] > button': {
        minWidth: 0, minHeight: 32, padding: '0 10px', border: `1px solid ${w.garis}`, borderRadius: 6, color: w.tautan,
        font: `600 0.8125rem/1 ${theme.typography.fontFamily}`,
      },
    },
    ...tanpaGerak,
  };
});

// Tempat kolom cari: 360 px di layar lebar, mengisi sisa sampai 420 px di layar sedang.
const Cari = styled('div')(({ theme }) => ({
  flex: `0 0 ${UKURAN.cari}px`,
  minWidth: 0,
  '& [role="search"]': { width: '100%' },
  '& [role="search"] > div:first-of-type': { padding: '0 14px' },
  '& [role="search"] > div:first-of-type:hover': { borderColor: theme.admin.warna.tinta500 },
  '& [role="search"] > div:first-of-type:focus-within': { borderColor: theme.admin.warna.fokus },
  [SEDANG]: { flex: '1 1 auto', maxWidth: 420 },
}));

const Beranda = styled(Link)({ display: 'flex', alignItems: 'center', minWidth: 0, marginLeft: 8, textDecoration: 'none' });
const Ujung = styled('div')({ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 });

const BilahAtasBk = ({ desktop, ponsel, menuItems, portal }) => {
  const { akar, labelAkun, Lonceng } = portal;
  const customizer = useSelector((state) => state.customizer);
  const user = useSelector((state) => state.user);
  const dispatch = useDispatch();
  const [cariPonsel, setCariPonsel] = useState(false);
  const kolomCari = useRef(null);
  const tombolCari = useRef(null);
  const modeCariPonsel = ponsel && cariPonsel;

  useEffect(() => {
    const tekan = (e) => {
      if (!pintasanCari(e)) return;
      e.preventDefault();
      if (ponsel) setCariPonsel(true);
      kolomCari.current?.focus();
    };
    window.addEventListener('keydown', tekan);
    return () => window.removeEventListener('keydown', tekan);
  }, [ponsel]);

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
      <Bilah data-cari="">
        <PencarianAdmin ref={kolomCari} menuItems={menuItems} portal={portal} penuh onTutup={tutupCari} />
      </Bilah>
    );
  }

  const nama = user?.name || 'Pengguna';
  return (
    <Bilah>
      <IconButton
        color="inherit"
        aria-label={desktop ? (customizer.isCollapse ? 'Lebarkan menu samping' : 'Ciutkan menu samping') : 'Buka menu'}
        aria-expanded={desktop ? !customizer.isCollapse : Boolean(customizer.isMobileSidebar)}
        onClick={() => dispatch(desktop ? toggleSidebar() : toggleMobileSidebar())}
        sx={{ width: 44, height: 44, flexShrink: 0, borderRadius: '12px', m: '0 -10px 0 -12px', [PONSEL]: { m: 0 } }}
      >
        <IconMenu2 size={20} stroke={1.6} aria-hidden="true" />
      </IconButton>
      {!desktop && (
        <Beranda to={akar} aria-label="Abseninaja, ke dasbor">
          <LogoAbseninaja diBilah />
        </Beranda>
      )}
      {!ponsel && (
        <Cari>
          <PencarianAdmin ref={kolomCari} menuItems={menuItems} portal={portal} />
        </Cari>
      )}
      <Ujung>
        {ponsel && (
          <IconButton
            ref={tombolCari}
            color="inherit"
            aria-label="Cari"
            onClick={() => setCariPonsel(true)}
            sx={{ width: 44, height: 44, borderRadius: '12px' }}
          >
            <IconSearch size={18} stroke={1.6} aria-hidden="true" />
          </IconButton>
        )}
        {Lonceng && <Lonceng akar={akar} />}
        <ProfileMenu
          keteranganAkun={[labelAkun(user), pilihNamaSekolah({ user })].filter(Boolean).join(', ')}
          avatar={(
            <Avatar
              sx={(theme) => ({
                width: UKURAN.avatar, height: UKURAN.avatar, fontSize: '0.75rem', fontWeight: 600,
                bgcolor: theme.admin.warna.utama, color: theme.admin.warna.utamaTeks,
                '&:hover': { boxShadow: `0 0 0 3px ${theme.admin.warna.cincinIsian}` },
              })}
              aria-hidden="true"
            >
              {inisial(nama)}
            </Avatar>
          )}
        />
      </Ujung>
    </Bilah>
  );
};

BilahAtasBk.propTypes = {
  desktop: PropTypes.bool.isRequired, ponsel: PropTypes.bool.isRequired, menuItems: PropTypes.array.isRequired,
  portal: PropTypes.object.isRequired,
};

export default BilahAtasBk;
