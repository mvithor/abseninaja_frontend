import { useLocation } from 'react-router';
import { Box, List, useMediaQuery } from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { toggleMobileSidebar } from 'src/store/customizer/CustomizerSlice';
import axiosInstance from 'src/utils/axiosInstance';
import { getUserPortals, hanyaPortalArsip } from 'src/portals/registry';
import MenuitemsSuperAdmin from './MenuItemsSuperAdmin';
import MenuitemsAdminSekolah from './MenuItemsAdminSekolah';
import MenuitemsKepalaJurusan from './MenuItemsKepalaJurusan';
import MenuitemsAdminMitraIndustri from './MenuItemsAdminMitraIndustri';
import MenuitemsGuruSekolah from './MenuItemsGuruSekolah';
import MenuitemsGuruLad from './MenuItemsGuruLad';
import MenuitemsGuruArsip from './MenuItemsGuruArsip';
import MenuitemsKepalaSekolah from './MenuItemsKepalaSekolah';
import MenuitemsWakaKurikulum from './MenuItemsWakaKurikulum';
import MenuitemsGuruBk from './MenuItemsGuruBk';
import MenuitemsAdminKantin from './MenuItemsAdminKantin';
import MenuitemsPresensiPegawai from './MenuItemsPresensiPegawai';
import { sesiPresensiSaja } from 'src/apps/presensi-pegawai/sesiPresensi';
import useAksesLad from 'src/apps/guru-lad/useAksesLad';
import useStatusWhatsapp from 'src/apps/admin-sekolah/whatsApp/useStatusWhatsapp';
import { gabungMenuLad } from './menuLad';
import { susunMenuSekolah } from './menuSekolah';
import { labelJabatanKepala } from 'src/utils/sekolahSesi';
import { susunMenuAdminSekolah } from './menuWhatsapp';
import NavItem from './NavItem';
import NavCollapse from './NavCollapse';
import NavGroup from './NavGroup/NavGroup';

// Peta portal (key di src/portals/registry.js) ke daftar menunya.
// Menu tetap di folder ini; registri sengaja tidak mengimpor menu agar halaman login ringan.
const MENU_BY_PORTAL = {
  'super-admin': MenuitemsSuperAdmin,
  'admin-sekolah': MenuitemsAdminSekolah,
  'kepala-jurusan': MenuitemsKepalaJurusan,
  'guru': MenuitemsGuruSekolah,
  'guru-lad': MenuitemsGuruLad,
  'guru-arsip': MenuitemsGuruArsip,
  'admin-mitra-industri': MenuitemsAdminMitraIndustri,
  'kepala-sekolah': MenuitemsKepalaSekolah,
  'waka-kurikulum': MenuitemsWakaKurikulum,
  'guru-bk': MenuitemsGuruBk,
  'admin-kantin': MenuitemsAdminKantin,
  'presensi-pegawai': MenuitemsPresensiPegawai,
};

const SidebarItems = () => {
  const { pathname } = useLocation();
  const pathDirect = pathname;
  const pathWithoutLastPart = pathname.slice(0, pathname.lastIndexOf('/'));
  const customizer = useSelector((state) => state.customizer);
  const user = useSelector((state) => state.user); 
  const role = user ? user.role : ''; 
  const lgUp = useMediaQuery((theme) => theme.breakpoints.up('lg'));
  const hideMenu = lgUp ? customizer.isCollapse && !customizer.isSidebarHover : '';
  const dispatch = useDispatch();

  const { data: jurusanFiturStatus } = useQuery({
    queryKey: ['jurusan-fitur-status'],
    queryFn: async () => {
      const response = await axiosInstance.get('/api/v1/admin-sekolah/jurusan/fitur-status');
      return response.data;
    },
    enabled: role === 'admin sekolah',
  });

  const { fiturNonaktif: whatsappNonaktif } = useStatusWhatsapp({
    enabled: role === 'admin sekolah',
  });

  const fiturEnabledMap = {
    jurusan_kompetensi: Boolean(jurusanFiturStatus?.enabled),
  };

  // Menu = gabungan menu semua portal yang boleh diakses akun ini, urut prioritas.
  // Pegawai yang merangkap (mis. kepala jurusan dan guru) melihat kedua grup menu.
  // Tanpa portal apa pun, menu kosong.
  // Data sekolah dari sesi (login, diperbarui /konteks): label jabatan kepala dan menu yang bergantung pada fitur aktif.
  const dataSekolah = { fiturAktif: user?.fiturAktif, labelJabatan: labelJabatanKepala(user?.bentukPendidikan) };
  const menuPortal = getUserPortals(user).flatMap((portal) => {
    const menu = MENU_BY_PORTAL[portal.key] || [];
    if (portal.key === 'admin-sekolah') {
      return susunMenuSekolah(susunMenuAdminSekolah(menu, { fiturEnabledMap, whatsappNonaktif }), dataSekolah);
    }
    return susunMenuSekolah(menu, dataSekolah);
  });

  // Menu LAD sekarang berasal dari portal `guru-lad` bila persona guru_lad sudah dikenal sesi ini. Untuk sesi yang
  // belum membawa persona itu (mis. daftar persona dari server belum menyegarkan), probe /lad/ping tetap menambahkan
  // menu LAD seperti dulu, tetapi tidak pernah dobel dengan menu dari portal.
  // Akun yang hanya punya portal Arsip tidak di-probe dan tidak pernah mendapat menu LAD.
  // Sesi presensi terbatas (`aksesPresensiWeb: "SAJA"`) tidak boleh memanggil rute di luar /api/v1/presensi-pegawai:
  // probe LAD dimatikan supaya tidak menimbulkan 403 SESI_PRESENSI_SAJA.
  const hanyaArsip = hanyaPortalArsip(user);
  const sesiTerbatas = sesiPresensiSaja(user?.accessToken);
  const { boleh } = useAksesLad({ aktif: !hanyaArsip && !sesiTerbatas });
  const bolehLad = boleh && !hanyaArsip && !sesiTerbatas;
  const adaPortalLad = getUserPortals(user).some((portal) => portal.key === 'guru-lad');
  const menuItems = gabungMenuLad(menuPortal, MenuitemsGuruLad, { bolehLad, adaPortalLad });

  return (
    <Box sx={{ px: 3 }}>
      <List sx={{ pt: 0 }} className="sidebarNav">
        {menuItems.map((item) => {
          if (item.subheader) {
            return <NavGroup item={item} hideMenu={hideMenu} key={item.subheader} />;
          } else if (item.children) {
            return (
              <NavCollapse
                menu={item}
                pathDirect={pathDirect}
                hideMenu={hideMenu}
                pathWithoutLastPart={pathWithoutLastPart}
                level={1}
                key={item.id}
                onClick={() => dispatch(toggleMobileSidebar())}
              />
            );
          } else {
            return (
              <NavItem
                item={item}
                key={item.id}
                pathDirect={pathDirect}
                hideMenu={hideMenu}
                onClick={() => dispatch(toggleMobileSidebar())}
              />
            );
          }
        })}
      </List>
    </Box>
  );
};

export default SidebarItems;