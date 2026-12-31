// Teks halaman yang mengikuti keadaan formulir. Satu-satunya penentu:
// flags.formulirAktif (theme/tokens.js), sama dengan yang dipakai FormulirKonversi.
import { pilihTeks } from './teksFormulir.js';
import { flags } from '../theme/tokens';

export const sesuaiFormulir = (data) => pilihTeks(flags.formulirAktif, data);
