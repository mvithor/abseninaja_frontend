// Simpanan tiruan web demo statis: hanya mengubah data GET terekam di memori, tanpa server. `null` = tidak
// disimulasikan (adapter menjawab "Mode demo: tidak disimpan").
import { tanganiBk } from './bk.js';
import { tanganiIzin } from './izin.js';
import { tanganiLad } from './lad.js';
import { tanganiMengajar } from './mengajar.js';
import { tanganiPerangkat } from './perangkat.js';

const PENANGAN = [tanganiIzin, tanganiMengajar, tanganiPerangkat, tanganiLad, tanganiBk];

export function tanganiTulis({ metode, jalur, query = '', badan, peran, toko }) {
  const permintaan = {
    metode: String(metode ?? '').toUpperCase(),
    jalur: String(jalur ?? '').replace(/\/+$/, ''),
    query,
    badan,
    peran,
    toko,
  };
  for (const tangani of PENANGAN) {
    const hasil = tangani(permintaan);
    if (hasil) return hasil;
  }
  return null;
}
