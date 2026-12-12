import { createContext, useContext } from 'react';

// Menandai bahwa komponen dashboard sedang dirender di atas "panggung kaca" (PanggungGlass). Komponen bersama
// (KartuBk, KpiTile, BarisDaftar, ...) membacanya untuk berganti gaya; di luar panggung tampilannya tidak berubah.
export const GlassContext = createContext(false);
export const useGlass = () => useContext(GlassContext);
