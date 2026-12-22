// Sidebar portal berposisi tetap sampai tepi atas layar, sehingga menutupi sisi kiri pita demo dan bilah Panduan alur
// (keduanya ada di atas aplikasi). Lebarnya diukur, lalu kedua elemen itu digeser sebanyak itu.
import { useEffect, useState } from 'react';

const SIDEBAR = '.MuiDrawer-docked .MuiDrawer-paper';

/** Lebar sidebar tetap yang menempel di tepi kiri, atau 0. */
export function ukurSidebar(dokumen) {
  const kotak = dokumen.querySelector(SIDEBAR)?.getBoundingClientRect();
  return kotak && kotak.width > 0 && kotak.height > 0 && kotak.left <= 0 && kotak.right > 0 ? Math.round(kotak.right) : 0;
}

export function useLebarSidebar() {
  const [lebar, setLebar] = useState(0);
  useEffect(() => {
    let bingkai = 0;
    // Paling banyak sekali per bingkai, walau halaman berubah berkali-kali.
    const ukur = () => {
      bingkai ||= requestAnimationFrame(() => {
        bingkai = 0;
        setLebar(ukurSidebar(document));
      });
    };
    const pengamat = new MutationObserver(ukur);
    pengamat.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', ukur);
    // Lebar sidebar berubah lewat transisi saat diciutkan.
    document.addEventListener('transitionend', ukur);
    ukur();
    return () => {
      pengamat.disconnect();
      window.removeEventListener('resize', ukur);
      document.removeEventListener('transitionend', ukur);
      cancelAnimationFrame(bingkai);
    };
  }, []);
  return lebar;
}
