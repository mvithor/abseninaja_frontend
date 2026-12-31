// Titik pakai aplikasi. Hanya berkas ini yang membaca `import.meta.env` dan objek peramban.
/* global __SENTRY_TRACING__ */

import { jwtDecode } from 'jwt-decode';
import { matchRoutes } from 'react-router-dom';
import { bacaDaftarBundel, ID_DAFTAR_BUNDEL } from './berkasBundel.js';
import { bacaKonfigurasi } from './konfigurasi.js';
import { daftarPolaRute, polaRute } from './polaRute.js';
import { buatTelemetri, sambungkanAplikasi } from './telemetri.js';

export const telemetri = buatTelemetri({
  konfigurasi: bacaKonfigurasi(import.meta.env),
  // Ditetapkan `vite.config.js` saat build: tanpa DSN yang sah, potongan SDK tidak dibuat sama sekali.
  muatKlien: import.meta.env.VITE_SENTRY_NYALA ? () => import('./klienSentry.js') : null,
  // `false` saat build bila laju pelacakan 0: potongan pelacakan tidak dibuat.
  muatPelacakan: typeof __SENTRY_TRACING__ !== 'undefined' && __SENTRY_TRACING__ ? () => import('./pelacakan.js') : null,
  peramban: { alamat: () => window.location.pathname, daring: () => navigator.onLine },
});

export const mulaiTelemetri = ({ store, klienHttp, rute }) => {
  if (!telemetri.aktif) return;
  sambungkanAplikasi({
    telemetri,
    target: window,
    store,
    klienHttp,
    dekode: jwtDecode,
    cocokkanRute: (jalur) => polaRute(matchRoutes(rute, jalur)),
    daftarRute: daftarPolaRute(rute),
    berkas: bacaDaftarBundel(document.getElementById(ID_DAFTAR_BUNDEL)?.textContent, window.location.origin),
  });
};
