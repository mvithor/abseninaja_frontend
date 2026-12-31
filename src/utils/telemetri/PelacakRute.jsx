import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { telemetri } from './index.js';

// Jejak perpindahan layar: hanya pola rute. Dipasang di dalam `BrowserRouter`.
const PelacakRute = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!telemetri.aktif) return;
    telemetri.jejak({ category: 'navigation', data: { to: telemetri.ruteDari(pathname) } });
  }, [pathname]);
  return null;
};

export default PelacakRute;
