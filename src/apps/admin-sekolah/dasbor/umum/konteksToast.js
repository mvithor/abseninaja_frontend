// Konteks toast dasbor: `const toast = useToast(); toast({ judul, teks, jenis: 'galat', aksi: { label, jalankan } })`.
import { createContext, useContext } from 'react';

export const KonteksToast = createContext(() => {});
export const useToast = () => useContext(KonteksToast);
