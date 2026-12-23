// Menu sidebar portal guru: menu semua portal yang boleh dibuka akun ini (guru sekolah, Analitik Pembelajaran, Arsip,
// Presensi Pegawai, dan portal peran lain bila merangkap), dengan sumber dan gerbang yang sama dengan SidebarItems.
// Menu Piket hanya ada di sini, hanya pada hari piket.
// Tidak ada permintaan ke rute admin sekolah, kecuali status fitur jurusan untuk menu Waka yang servernya mendukung.
import { useSelector } from 'react-redux';
import { MENU_BY_PORTAL } from 'src/layouts/full/vertical/sidebar/menuPerPortal';
import MenuitemsGuruLad from 'src/layouts/full/vertical/sidebar/MenuItemsGuruLad';
import { gabungMenuLad } from 'src/layouts/full/vertical/sidebar/menuLad';
import { susunMenuPortal } from 'src/layouts/full/vertical/sidebar/menuSekolah';
import useAksesLad from 'src/apps/guru-lad/useAksesLad';
import { sesiPresensiSaja } from 'src/apps/presensi-pegawai/sesiPresensi';
import useStatusPiket from 'src/apps/guru-sekolah/piket/useStatusPiket';
import useAksesWaka from 'src/apps/waka-kurikulum/akses/useAksesWaka';
import { canAccessPortal, getUserPortals, hanyaPortalArsip } from 'src/portals/registry';
import isTokenExpired from 'src/utils/isTokenExpired';
import { fiturAktifUntukMenu, labelJabatanKepala } from 'src/utils/sekolahSesi';
import { hanyaBerhalaman } from 'src/apps/kepala-sekolah/menuKepsek';
import { sisipkanPiket, susunMenuGuru } from './menuGuru.js';

export default function useMenuGuru() {
  const user = useSelector((state) => state.user);
  // Kerangka terpasang sebelum ProtectedRoute: token kedaluwarsa tidak boleh memicu permintaan. Akun yang hanya punya
  // Arsip dan sesi presensi terbatas tidak pernah memanggil rute LAD.
  const aktif = Boolean(user?.accessToken) && !isTokenExpired(user.accessToken)
    && !hanyaPortalArsip(user) && !sesiPresensiSaja(user.accessToken);
  const { boleh } = useAksesLad({ aktif });
  // Menu Piket bergantung pada jadwal piket hari ini; galatnya hanya menyembunyikan butir itu.
  const piket = useStatusPiket({ aktif: aktif && canAccessPortal(user, 'guru') });

  const aksesWaka = useAksesWaka();

  const opsi = { fiturAktif: fiturAktifUntukMenu(user), labelJabatan: labelJabatanKepala(user?.bentukPendidikan), aksesWaka };
  const portal = getUserPortals(user);
  const menuPortal = portal.flatMap((p) => susunMenuPortal(p.key, MENU_BY_PORTAL[p.key] || [], opsi));
  const denganLad = gabungMenuLad(menuPortal, MenuitemsGuruLad, {
    bolehLad: boleh && aktif, adaPortalLad: portal.some((p) => p.key === 'guru-lad'),
  });

  return hanyaBerhalaman(sisipkanPiket(susunMenuGuru(denganLad), piket.data?.sedang_piket === true));
}
