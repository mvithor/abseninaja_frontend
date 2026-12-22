// Dimuat DI PERAMBAN perekam lewat server Vite (`import('/skrip/demo/menuPeramban.js')`), tidak pernah ikut build. Memakai
// modul yang sama dengan sidebar aplikasi dan sesi yang sedang masuk, jadi daftar layar mengikuti persona dan fitur akun.

import { store } from '/src/store/Store.js';
import { getUserPortals } from '/src/portals/registry.js';
import { MENU_BY_PORTAL } from '/src/layouts/full/vertical/sidebar/menuPerPortal.js';
import MenuitemsGuruLad from '/src/layouts/full/vertical/sidebar/MenuItemsGuruLad.jsx';
import { susunMenuPortal } from '/src/layouts/full/vertical/sidebar/menuSekolah.js';
import { fiturAktifUntukMenu, labelJabatanKepala } from '/src/utils/sekolahSesi.js';
import { MENU_LAINNYA, MENU_WALI } from '/src/apps/wali/navWali.js';
import { susunLayar } from './menu.mjs';

export function layarSesi(bolehLad) {
  const user = store.getState().user;
  const portals = getUserPortals(user).map((p) => ({ key: p.key, label: p.label, path: p.path }));
  const opsi = { fiturAktif: fiturAktifUntukMenu(user), labelJabatan: labelJabatanKepala(user?.bentukPendidikan) };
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
