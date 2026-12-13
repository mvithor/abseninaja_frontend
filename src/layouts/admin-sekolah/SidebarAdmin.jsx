import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Avatar, Collapse, Drawer, IconButton, List, ListItem, ListItemButton, Tooltip, styled,
} from '@mui/material';
import {
  IconAward, IconCalendarCheck, IconChevronDown, IconFileText, IconLayoutGrid, IconStar, IconX,
} from '@tabler/icons-react';
import { toggleMobileSidebar, toggleSidebar } from 'src/store/customizer/CustomizerSlice';
import logoTerang from 'src/assets/images/logos/dark-logo.svg';
import logoGelap from 'src/assets/images/logos/light-logo.png';
import { usePertahankanFokusMenu } from 'src/layouts/full/vertical/sidebar/fokusMenu';
import { AKAR_ADMIN, rapikanJalur } from '../../theme/admin/rute.js';
import { HURUF_JUDUL, UKURAN } from '../../theme/admin/token.js';
import { adalahMenuPerizinan, kelompokkanMenu, memuatRute, punyaRute } from './kelompokMenu.js';
import { inisial, tanpaGerak, transisiCepat } from './gayaBersama.js';
import useHitunganIzin from './useHitunganIzin.js';

// Ikon gambar hal 6 yang berbeda dari daftar menu lama. Daftar menunya sendiri tidak diubah.
const IKON_DESAIN = {
  [`${AKAR_ADMIN}/absensi-siswa`]: IconCalendarCheck,
  [`${AKAR_ADMIN}/alumni`]: IconAward,
  'Manajemen Absensi': IconLayoutGrid,
  'Manajemen Perizinan': IconFileText,
  'Manajemen Ekskul': IconStar,
};

// styled('div'), bukan Box: CssBaseline lama membulatkan sudut SETIAP .MuiBox-root.
const Rangka = styled('div')({ display: 'flex', flexDirection: 'column', height: '100%' });
const KepalaLogo = styled('div')({
  height: UKURAN.logo, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px',
});
const Gulir = styled('nav')({ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', padding: '0 16px 8px' });
const LabelGrup = styled('li')(({ theme }) => ({
  listStyle: 'none',
  margin: '18px 8px 6px',
  fontFamily: theme.typography.fontFamily,
  fontSize: '0.75rem',
  fontWeight: 600,
  lineHeight: 1.6,
  color: theme.admin.warna.tinta500,
}));
const Pemisah = styled('li')(({ theme }) => ({ listStyle: 'none', margin: '10px 4px', borderTop: `1px solid ${theme.admin.warna.garis}` }));
const Teks = styled('span')({ minWidth: 0, flex: 1, whiteSpace: 'normal', lineHeight: 1.35 });
const Hitungan = styled('span')(({ theme }) => ({
  fontSize: '0.8125rem', fontWeight: 600, color: theme.admin.warna.tinta500, fontVariantNumeric: 'tabular-nums', marginLeft: 8,
}));
const KartuPengguna = styled('div', { shouldForwardProp: (p) => p !== 'ciut' })(({ theme, ciut }) => ({
  margin: ciut ? '16px 8px' : 16,
  padding: ciut ? 8 : 12,
  display: 'flex',
  justifyContent: ciut ? 'center' : 'flex-start',
  alignItems: 'center',
  gap: 10,
  flexShrink: 0,
  border: `1px solid ${theme.admin.warna.garis}`,
  borderRadius: 12,
}));

const Lajur = styled('div')({ flexShrink: 0 });
const Huruf = styled('span')(({ theme }) => ({
  fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: '1.625rem', lineHeight: 1, color: theme.admin.warna.utama,
}));
const NamaPengguna = styled('div')(({ theme }) => ({
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  fontFamily: theme.typography.fontFamily,
  '& strong, & span': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  '& strong': { fontSize: '0.875rem', fontWeight: 600, color: theme.admin.warna.tinta900 },
  '& span': { fontSize: '0.8125rem', color: theme.admin.warna.tinta500 },
}));

const gayaItem = (theme, { tingkat, ciut, bisaDiklik }) => {
  const w = theme.admin.warna;
  return {
    minHeight: UKURAN.itemMenu,
    width: '100%',
    gap: '10px',
    padding: '6px 10px',
    paddingLeft: ciut ? '12px' : `${10 + (tingkat - 1) * 20}px`,
    justifyContent: ciut ? 'center' : 'flex-start',
    borderRadius: '12px',
    fontFamily: theme.typography.fontFamily,
    fontSize: '0.875rem',
    textAlign: 'left',
    color: w.tinta700,
    cursor: bisaDiklik ? 'pointer' : 'default',
    transition: transisiCepat,
    '& svg': { flexShrink: 0 },
    '&:hover': { backgroundColor: bisaDiklik ? w.kabut : 'transparent', color: w.tinta700 },
    '&:active': { backgroundColor: bisaDiklik ? w.tekan : 'transparent' },
    '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: w.aktifLatar, color: w.aktifTeks, fontWeight: 600 },
    '&.Mui-selected svg': { color: w.aktifIkon },
  };
};

/** Pada sidebar ciut nama menu pindah ke tooltip (hal 6). */
// Tooltip selalu membungkus (judul kosong saat lebar): melepas pembungkus akan memasang ulang tombol dan menghilangkan fokus.
const Berlabel = ({ ciut, judul, children }) => (
  <Tooltip title={ciut ? judul : ''} placement="right">{children}</Tooltip>
);
Berlabel.propTypes = { ciut: PropTypes.bool, judul: PropTypes.node, children: PropTypes.element };

const ItemMenu = ({ item, tingkat, ciut, jalur, hitungan, onPilih, onBukaCiut }) => {
  const punyaAnak = Array.isArray(item.children);
  const anakAktif = punyaAnak && memuatRute({ children: item.children }, jalur);
  const [buka, setBuka] = useState(anakAktif);
  const jalurSebelumnya = useRef(jalur);
  const Ikon = IKON_DESAIN[item.href] ?? IKON_DESAIN[item.title] ?? item.icon;
  const angka = hitungan > 0 && adalahMenuPerizinan(item) ? hitungan : 0;
  const nama = angka ? `${item.title}, ${angka} menunggu` : item.title;

  // Sama dengan NavCollapse: pindah rute mengatur ulang grup; menu yang disusun ulang di rute sama tidak menutupnya.
  useEffect(() => {
    if (jalurSebelumnya.current !== jalur) {
      jalurSebelumnya.current = jalur;
      setBuka(anakAktif);
    } else if (anakAktif) setBuka(true);
  }, [jalur, anakAktif]);

  const ikon = <Ikon size={20} stroke={1.6} aria-hidden="true" />;

  if (punyaAnak) {
    return (
      <ListItem disablePadding sx={{ display: 'block', mb: '2px' }}>
        <Berlabel ciut={ciut} judul={nama}>
          <ListItemButton
            component="button"
            type="button"
            data-nav-id={item.id}
            aria-expanded={ciut ? false : buka}
            aria-label={ciut ? nama : undefined}
            onClick={() => {
              if (!ciut) setBuka((v) => !v);
              else {
                setBuka(true);
                onBukaCiut();
              }
            }}
            sx={(theme) => ({ ...gayaItem(theme, { tingkat, ciut, bisaDiklik: true }), border: 0, background: 'transparent' })}
          >
            {ikon}
            {!ciut && (
              <>
                <Teks>
                  {item.title}
                  {angka > 0 && <Hitungan aria-label={`${angka} menunggu`}>{angka}</Hitungan>}
                </Teks>
                <IconChevronDown
                  size={20}
                  stroke={1.6}
                  aria-hidden="true"
                  style={{ transform: buka ? 'rotate(180deg)' : 'none', transition: 'transform 140ms ease' }}
                />
              </>
            )}
          </ListItemButton>
        </Berlabel>
        {!ciut && (
          <Collapse in={buka} timeout="auto" unmountOnExit>
            <List disablePadding>
              {item.children.map((anak) => (
                <ItemMenu
                  key={anak.id}
                  item={anak}
                  tingkat={tingkat + 1}
                  ciut={ciut}
                  jalur={jalur}
                  hitungan={0}
                  onPilih={onPilih}
                  onBukaCiut={onBukaCiut}
                />
              ))}
            </List>
          </Collapse>
        )}
      </ListItem>
    );
  }

  const berute = punyaRute(item);
  const tautan = berute
    ? { component: Link, to: item.href, onClick: onPilih, 'data-nav-id': item.id, selected: jalur === item.href }
    : { component: 'div', tabIndex: -1, disableRipple: true, 'aria-disabled': true };

  return (
    <ListItem disablePadding sx={{ display: 'block', mb: '2px' }}>
      <Berlabel ciut={ciut} judul={item.title}>
        <ListItemButton
          {...tautan}
          aria-current={berute && jalur === item.href ? 'page' : undefined}
          aria-label={ciut ? item.title : undefined}
          sx={(theme) => gayaItem(theme, { tingkat, ciut, bisaDiklik: berute })}
        >
          {ikon}
          {!ciut && <Teks>{item.title}</Teks>}
        </ListItemButton>
      </Berlabel>
    </ListItem>
  );
};

ItemMenu.propTypes = {
  item: PropTypes.object.isRequired,
  tingkat: PropTypes.number.isRequired,
  ciut: PropTypes.bool,
  jalur: PropTypes.string.isRequired,
  hitungan: PropTypes.number,
  onPilih: PropTypes.func.isRequired,
  onBukaCiut: PropTypes.func.isRequired,
};

const tandaMenu = (menu) => menu.map((item) => `${item.id ?? item.subheader}[${tandaMenu(item.children ?? [])}]`).join('|');

/** Daftar menu berkelompok. Dipisah dari Drawer supaya uji dapat merendernya. */
export const DaftarMenuAdmin = ({ menuItems, ciut, jalur, hitungan, onPilih, onBukaCiut }) => {
  const akar = useRef(null);
  usePertahankanFokusMenu(akar, tandaMenu(menuItems));

  return (
    <Gulir ref={akar} aria-label="Menu admin sekolah">
      {kelompokkanMenu(menuItems).map((grup, urut) => (
        <List key={grup.label} disablePadding aria-label={grup.label}>
          {!ciut && <LabelGrup aria-hidden="true">{grup.label}</LabelGrup>}
          {ciut && urut > 0 && <Pemisah aria-hidden="true" />}
          {grup.items.map((item) => (
            <ItemMenu
              key={item.id}
              item={item}
              tingkat={1}
              ciut={ciut}
              jalur={jalur}
              hitungan={hitungan}
              onPilih={onPilih}
              onBukaCiut={onBukaCiut}
            />
          ))}
        </List>
      ))}
    </Gulir>
  );
};

DaftarMenuAdmin.propTypes = {
  menuItems: PropTypes.array.isRequired,
  ciut: PropTypes.bool,
  jalur: PropTypes.string.isRequired,
  hitungan: PropTypes.number,
  onPilih: PropTypes.func.isRequired,
  onBukaCiut: PropTypes.func.isRequired,
};

const SidebarAdmin = ({ desktop, menuItems }) => {
  const customizer = useSelector((state) => state.customizer);
  const user = useSelector((state) => state.user);
  const { pathname } = useLocation();
  const dispatch = useDispatch();
  const hitungan = useHitunganIzin();

  const ciut = desktop && Boolean(customizer.isCollapse);
  const drawerTerbuka = !desktop && Boolean(customizer.isMobileSidebar);
  const tutup = () => { if (drawerTerbuka) dispatch(toggleMobileSidebar()); };

  // Layar melebar saat drawer terbuka: keadaan drawer dilepas supaya tidak muncul sendiri saat menyempit lagi.
  useEffect(() => {
    if (desktop && customizer.isMobileSidebar) dispatch(toggleMobileSidebar());
  }, [desktop, customizer.isMobileSidebar, dispatch]);

  const logo = <img src={customizer.activeMode === 'dark' ? logoGelap : logoTerang} alt="abseninaja" style={{ height: 24, width: 'auto' }} />;
  const nama = user?.name || 'Pengguna';

  const isi = (
    <Rangka>
      <KepalaLogo style={ciut ? { padding: 0, justifyContent: 'center' } : undefined}>
        <Link to={AKAR_ADMIN} onClick={tutup} aria-label="Abseninaja, ke dasbor" style={{ display: 'flex' }}>
          {ciut ? (
            <Huruf aria-hidden="true">a</Huruf>
          ) : logo}
        </Link>
        {!desktop && (
          <IconButton aria-label="Tutup menu" onClick={tutup} sx={{ width: 44, height: 44 }}>
            <IconX size={20} stroke={1.6} aria-hidden="true" />
          </IconButton>
        )}
      </KepalaLogo>
      <DaftarMenuAdmin
        menuItems={menuItems}
        ciut={ciut}
        jalur={rapikanJalur(pathname)}
        hitungan={hitungan}
        onPilih={tutup}
        onBukaCiut={() => dispatch(toggleSidebar())}
      />
      <KartuPengguna ciut={ciut}>
        <Avatar
          sx={(theme) => ({
            width: UKURAN.avatar, height: UKURAN.avatar, fontSize: '0.8125rem', fontWeight: 700,
            bgcolor: theme.admin.warna.utama, color: theme.admin.warna.utamaTeks,
          })}
          aria-hidden="true"
        >
          {inisial(nama)}
        </Avatar>
        {!ciut && (
          <NamaPengguna>
            <strong>{nama}</strong>
            <span>Admin Sekolah</span>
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
    transition: theme.admin.kurangiGerak ? 'none' : 'width 140ms ease',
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
      slotProps={{ paper: { sx: (theme) => ({ ...gayaKertas(UKURAN.drawer)(theme), boxShadow: theme.admin.bayanganMenu }) } }}
    >
      {isi}
    </Drawer>
  );
};

SidebarAdmin.propTypes = { desktop: PropTypes.bool.isRequired, menuItems: PropTypes.array.isRequired };

export default SidebarAdmin;
