// Dimuat DI PERAMBAN perekam lewat server Vite (`import('/skrip/demo/menuPeramban.js')`), tidak pernah ikut build. Memakai
// modul yang sama dengan sidebar aplikasi dan sesi yang sedang masuk, jadi daftar layar mengikuti persona dan fitur akun.

import { store } from '/src/store/Store.js';
import { getUserPortals } from '/src/portals/registry.js';
import { MENU_BY_PORTAL } from '/src/layouts/full/vertical/sidebar/menuPerPortal.js';
import MenuitemsGuruLad from '/src/layouts/full/vertical/sidebar/MenuItemsGuruLad.jsx';
import { susunMenuPortal } from '/src/layouts/full/vertical/sidebar/menuSekolah.js';
import { fiturAktifUntukMenu, labelJabatanKepala } from '/src/utils/sekolahSesi.js';
import { MENU_LAINNYA, MENU_WALI } from '/src/apps/wali/navWali.js';
import axiosInstance from '/src/utils/axiosInstance.js';
import { FITUR_AKSES_WAKA, opsiAksesWaka, opsiJurusanAktif } from '/src/apps/waka-kurikulum/akses/aksesWaka.js';
import { susunLayar } from './menu.mjs';

/** Sama dengan `useAksesWaka`: tanpa ini layar bersama Waka (kelas, jadwal, wali kelas, dan lainnya) tidak terdaftar. */
async function aksesWaka(portals, userId) {
  if (!portals.some((p) => p.key === 'waka-kurikulum')) return undefined;
  const didukung = (await opsiAksesWaka(axiosInstance, userId).queryFn()).includes(FITUR_AKSES_WAKA);
  const jurusan = didukung && Boolean((await opsiJurusanAktif(axiosInstance).queryFn())?.enabled);
  return { didukung, jurusan };
}

export async function layarSesi(bolehLad) {
  const user = store.getState().user;
  const portals = getUserPortals(user).map((p) => ({ key: p.key, label: p.label, path: p.path }));
  const opsi = {
    fiturAktif: fiturAktifUntukMenu(user),
    labelJabatan: labelJabatanKepala(user?.bentukPendidikan),
    aksesWaka: await aksesWaka(portals, user?.userId),
  };
  const layar = susunLayar({
    portals,
    menuByPortal: MENU_BY_PORTAL,
    susun: (kunci, menu) => susunMenuPortal(kunci, menu, opsi),
    menuWali: [...MENU_WALI, MENU_LAINNYA],
    menuLad: MenuitemsGuruLad,
    bolehLad,
  });
  return { portals, layar };
}
