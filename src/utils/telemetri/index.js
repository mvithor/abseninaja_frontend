// Titik pakai aplikasi. Hanya berkas ini yang membaca `import.meta.env` dan objek peramban.

import { jwtDecode } from 'jwt-decode';
import { matchRoutes } from 'react-router-dom';
import { bacaKonfigurasi } from './konfigurasi.js';
import { polaRute } from './polaRute.js';
import { buatTelemetri, sambungkanAplikasi } from './telemetri.js';

export const telemetri = buatTelemetri({
  konfigurasi: bacaKonfigurasi(import.meta.env),
  // Ditetapkan `vite.config.js` saat build: tanpa DSN yang sah, potongan SDK tidak dibuat sama sekali.
  muatKlien: import.meta.env.VITE_SENTRY_NYALA ? () => import('./klienSentry.js') : null,
  peramban: { alamat: () => window.location.pathname, daring: () => navigator.onLine },
});

export const mulaiTelemetri = ({ store, klienHttp, rute }) => sambungkanAplikasi({
  telemetri,
  target: window,
  store,
  klienHttp,
  dekode: jwtDecode,
  cocokkanRute: (jalur) => polaRute(matchRoutes(rute, jalur)),
});
