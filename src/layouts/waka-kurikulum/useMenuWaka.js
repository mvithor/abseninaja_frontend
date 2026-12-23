// Menu sidebar portal Waka: menu Waka (menuWakaRancangan.js), lalu menu peran lain akun ini di bawahnya, dengan sumber dan
// gerbang yang sama dengan SidebarItems. Tidak ada permintaan ke rute admin sekolah, kecuali status fitur jurusan untuk
// menu Waka yang servernya mendukung.
import { useSelector } from 'react-redux';
import { MENU_BY_PORTAL } from 'src/layouts/full/vertical/sidebar/menuPerPortal';
import MenuitemsGuruLad from 'src/layouts/full/vertical/sidebar/MenuItemsGuruLad';
import { gabungMenuLad } from 'src/layouts/full/vertical/sidebar/menuLad';
import { susunMenuPortal } from 'src/layouts/full/vertical/sidebar/menuSekolah';
import useAksesLad from 'src/apps/guru-lad/useAksesLad';
import useAksesWaka from 'src/apps/waka-kurikulum/akses/useAksesWaka';
import { sesiPresensiSaja } from 'src/apps/presensi-pegawai/sesiPresensi';
import { getUserPortals } from 'src/portals/registry';
import isTokenExpired from 'src/utils/isTokenExpired';
import { fiturAktifUntukMenu, labelJabatanKepala } from 'src/utils/sekolahSesi';
import { hanyaBerhalaman } from 'src/apps/kepala-sekolah/menuKepsek';
import { ikonPresensi } from '../guru-sekolah/menuGuru.js';
import { susunMenuKerangkaWaka } from './menuWakaRancangan.js';

const WAKA = 'waka-kurikulum';

export default function useMenuWaka() {
  const user = useSelector((state) => state.user);
  // Kerangka terpasang sebelum ProtectedRoute: token kedaluwarsa tidak boleh memicu permintaan.
  const aktif = Boolean(user?.accessToken) && !isTokenExpired(user.accessToken) && !sesiPresensiSaja(user.accessToken);
  const { boleh } = useAksesLad({ aktif });

  const aksesWaka = useAksesWaka();

  const opsi = { fiturAktif: fiturAktifUntukMenu(user), labelJabatan: labelJabatanKepala(user?.bentukPendidikan), aksesWaka };
  const susun = (kunci) => susunMenuPortal(kunci, MENU_BY_PORTAL[kunci] || [], opsi);
  const portal = getUserPortals(user);
  const lain = portal.filter((p) => p.key !== WAKA).flatMap((p) => susun(p.key));
  const denganLad = gabungMenuLad(lain, MenuitemsGuruLad, {
    bolehLad: boleh && aktif, adaPortalLad: portal.some((p) => p.key === 'guru-lad'),
  });

  return [...susunMenuKerangkaWaka(susun(WAKA)), ...ikonPresensi(hanyaBerhalaman(denganLad))];
}
