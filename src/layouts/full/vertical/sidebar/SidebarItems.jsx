import { useLocation } from 'react-router';
import { useMediaQuery } from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { toggleMobileSidebar } from 'src/store/customizer/CustomizerSlice';
import axiosInstance from 'src/utils/axiosInstance';
import { getUserPortals, hanyaPortalArsip } from 'src/portals/registry';
import MenuitemsGuruLad from './MenuItemsGuruLad';
import { MENU_BY_PORTAL } from './menuPerPortal';
import { sesiPresensiSaja } from 'src/apps/presensi-pegawai/sesiPresensi';
import useAksesLad from 'src/apps/guru-lad/useAksesLad';
import useAksesWaka from 'src/apps/waka-kurikulum/akses/useAksesWaka';
import useStatusWhatsapp from 'src/apps/admin-sekolah/whatsApp/useStatusWhatsapp';
import { gabungMenuLad } from './menuLad';
import { susunMenuPortal } from './menuSekolah';
import { fiturAktifUntukMenu, labelJabatanKepala } from 'src/utils/sekolahSesi';
import DaftarMenuSidebar from './DaftarMenuSidebar';
import useModeKantin from 'src/apps/kantin-gerbang/useModeKantin';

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

  // Layar bersama di menu Waka menunggu penanda server.
  const aksesWaka = useAksesWaka();

  const kantin = useModeKantin();

  const fiturEnabledMap = {
    jurusan_kompetensi: Boolean(jurusanFiturStatus?.enabled),
  };

  // Menu = gabungan menu semua portal yang boleh diakses akun ini, urut prioritas.
  // Pegawai yang merangkap (mis. kepala jurusan dan guru) melihat kedua grup menu.
  // Tanpa portal apa pun, menu kosong.
  // Data sekolah dari sesi (login, diperbarui /konteks): label jabatan kepala dan menu yang bergantung pada fitur aktif.
  const opsiMenu = {
    fiturEnabledMap,
    whatsappNonaktif,
    fiturAktif: fiturAktifUntukMenu(user),
    labelJabatan: labelJabatanKepala(user?.bentukPendidikan),
    aksesWaka,
    kantin,
  };
  const menuPortal = getUserPortals(user).flatMap((portal) => (
    susunMenuPortal(portal.key, MENU_BY_PORTAL[portal.key] || [], opsiMenu)
  ));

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
    <DaftarMenuSidebar
      menuItems={menuItems}
      pathDirect={pathDirect}
      pathWithoutLastPart={pathWithoutLastPart}
      hideMenu={hideMenu}
      onKlikItem={() => dispatch(toggleMobileSidebar())}
    />
  );
};

export default SidebarItems;