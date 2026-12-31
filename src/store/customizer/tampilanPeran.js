// Admin kantin dan Super Admin tidak punya panel pengaturan tampilan, jadi preferensi yang tersimpan di peramban tidak
// boleh mengubah tampilan mereka: tidak ada cara mengembalikannya. Preferensinya TIDAK ditimpa (sama dengan kerangka
// admin sekolah): peran lain di peramban yang sama tetap memakainya.
import reducerTampilan from './CustomizerSlice.js';

const PERAN_DIRAPIKAN = Object.freeze(['super admin', 'admin kantin']);

export const peranDirapikan = (peran) => PERAN_DIRAPIKAN.includes(peran);

const AWAL = reducerTampilan(undefined, { type: 'tampilan/awal' });
// Hanya yang dulu diatur lewat panel. Ciutkan menu tetap tersimpan: ada tombolnya di bilah atas.
const DIKUNCI = Object.freeze(Object.fromEntries(
  ['activeMode', 'activeTheme', 'activeDir', 'isLayout', 'isHorizontal', 'borderRadius', 'isCardShadow'].map((k) => [k, AWAL[k]]),
));

// Objek hasil dipakai ulang supaya `useSelector` tidak merender ulang pada setiap perubahan state lain.
const tersimpan = new WeakMap();

export function tampilanUntukPeran(customizer, peran) {
  if (!customizer || !peranDirapikan(peran)) return customizer;
  if (!tersimpan.has(customizer)) tersimpan.set(customizer, { ...customizer, ...DIKUNCI });
  return tersimpan.get(customizer);
}

/** Pengganti `state => state.customizer` untuk pembaca preferensi tampilan. */
export const pilihTampilan = (state) => tampilanUntukPeran(state.customizer, state.user?.role);
