// "Ada anak berkantin" bagi halaman portal orang tua, diisi PenyediaKantinWali. Tanpa penyedia nilainya false, sehingga
// halaman yang membacanya tidak butuh QueryClient sendiri.
import { createContext } from 'react';

export const KonteksKantinWali = createContext(false);
