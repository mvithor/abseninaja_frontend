// Rute layar Admin Sekolah di portal Waka: hanya layar yang sudah dibuka (lihat portals/aksesLayar.js). Alamat di bawah
// `/dashboard/waka-kurikulum/` sama persis dengan di portal admin, jadi ruas pertamanya adalah kunci layar.
import { LAYAR_WAKA_SIAP } from '../portals/aksesLayar.js';

export const ruteLayarWaka = (rute, siap = LAYAR_WAKA_SIAP) => (
  rute.filter(({ path }) => siap.includes(path.split('/')[0]))
);
