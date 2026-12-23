// Menu sidebar KerangkaPegawai: Presensi dan Unduh, lalu menu portal lain akun ini di bawahnya (supaya bisa kembali), dengan
// sumber dan gerbang yang sama dengan SidebarItems. Akun berportal Waka memakai kerangka Waka, jadi status layar Waka tidak
// diminta di sini.
import { useSelector } from 'react-redux';
import { MENU_BY_PORTAL } from 'src/layouts/full/vertical/sidebar/menuPerPortal';
import MenuitemsGuruLad from 'src/layouts/full/vertical/sidebar/MenuItemsGuruLad';
import { gabungMenuLad } from 'src/layouts/full/vertical/sidebar/menuLad';
import { susunMenuPortal } from 'src/layouts/full/vertical/sidebar/menuSekolah';
import useAksesLad from 'src/apps/guru-lad/useAksesLad';
import { sesiPresensiSaja } from 'src/apps/presensi-pegawai/sesiPresensi';
import { getUserPortals } from 'src/portals/registry';
import isTokenExpired from 'src/utils/isTokenExpired';
import { fiturAktifUntukMenu, labelJabatanKepala } from 'src/utils/sekolahSesi';
import { hanyaBerhalaman } from 'src/apps/kepala-sekolah/menuKepsek';
import { susunMenuGuru } from './menuGuru.js';

const PRESENSI = 'presensi-pegawai';

export default function useMenuPegawai() {
  const user = useSelector((state) => state.user);
  // Kerangka terpasang sebelum ProtectedRoute: token kedaluwarsa dan sesi presensi terbatas tidak boleh memicu permintaan.
  const aktif = Boolean(user?.accessToken) && !isTokenExpired(user.accessToken) && !sesiPresensiSaja(user.accessToken);
  const { boleh } = useAksesLad({ aktif });

  const opsi = { fiturAktif: fiturAktifUntukMenu(user), labelJabatan: labelJabatanKepala(user?.bentukPendidikan) };
  const portal = getUserPortals(user);
  const urut = [...portal.filter((p) => p.key === PRESENSI), ...portal.filter((p) => p.key !== PRESENSI)];
  const menuPortal = urut.flatMap((p) => susunMenuPortal(p.key, MENU_BY_PORTAL[p.key] || [], opsi));
  const denganLad = gabungMenuLad(menuPortal, MenuitemsGuruLad, {
    bolehLad: boleh && aktif, adaPortalLad: portal.some((p) => p.key === 'guru-lad'),
  });

  return hanyaBerhalaman(susunMenuGuru(denganLad));
}
