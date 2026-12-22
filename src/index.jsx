// Mode demo: harus impor pertama supaya jam demo terpasang sebelum modul lain dievaluasi. Kosong di build biasa.
import './demo/awal.js';
import { Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { PersistGate } from 'redux-persist/integration/react';
import { store, persistor } from './store/Store';
import { kepemilikanSesi, penyimpananSinkron } from './store/sesiBersama';
import { clearUser } from './store/apps/user/userSlice';
import Spinner from './views/spinner/Spinner';
import axiosInstance from './utils/axiosInstance';
import Router from './routes/Router';
import { mulaiTelemetri } from './utils/telemetri';
import { pasangPembersihCacheSesi } from './utils/cacheSesi';
import { pasangSesiWali } from './apps/wali/pasangSesiWali';
import { KUNCI_SESI, pasangPenjagaSesi } from './utils/penjagaSesi';
import { akhiriSesiDashboardKepala } from './apps/kepala-sekolah/tenggat';
import { pasangPenjagaKinerjaGuru } from './apps/kepala-sekolah/penjagaKinerjaGuru';
import PelacakRute from './utils/telemetri/PelacakRute';
import ErrorBoundary from './ErrorBoundary';

// Akun dummy Waka Kurikulum & Guru selama backend Perangkat Ajar belum ada. Dimuat lewat import() dinamis di dalam cabang
// DEV: `import.meta.env.DEV` bernilai false saat build, jadi cabang dan modul dummy (termasuk jsPDF dan fflate yang
// dipakainya) terbuang seluruhnya dari entri maupun chunk mana pun. Di dev, render menunggu interceptor terpasang supaya
// permintaan pertama sudah lewat mock; produksi tidak menunggu apa pun.
if (import.meta.env.DEV) {
  try {
    const { pasangMockDummy } = await import('./mocks/dummy/pasangMockDummy');
    pasangMockDummy(axiosInstance, () => store.getState().user.accessToken);
    // API mobile wali (fitur pemantauan orang tua) memakai token sendiri.
    const { default: axiosMobile } = await import('./components/wali-mobile/apiMobile');
    const { ambilSesiMobile } = await import('./components/wali-mobile/sesiMobile');
    pasangMockDummy(axiosMobile, () => ambilSesiMobile()?.accessToken);
  } catch (galat) {
    console.error('[Mode dummy] Gagal dipasang; aplikasi berjalan tanpa mock.', galat);
  }
}

// Mode demo (hanya `VITE_DEMO=1`): semua klien HTTP dijawab dari rekaman. Dipasang sebelum render; bila gagal dimuat,
// aplikasi tidak dirender sehingga tidak ada permintaan yang keluar. Di build biasa blok dan seluruh `src/demo` terbuang.
let LapisanDemo = null;
if (import.meta.env.VITE_DEMO === '1') {
  const demo = await import('./demo/pasang.js');
  demo.pasangDemo(store);
  LapisanDemo = demo.LapisanDemo;
}

// Pencatatan galat: tidak berbuat apa-apa bila VITE_SENTRY_DSN kosong. Mati di mode demo.
if (import.meta.env.VITE_DEMO !== '1') mulaiTelemetri({ store, klienHttp: axiosInstance, rute: Router });


//Import React Query client and Devtols
import { QueryClientProvider } from '@tanstack/react-query';
import { buatKlienKueri } from './utils/klienKueri';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';

// instance query client: semester aktif belum diatur tidak diulang otomatis
const queryClient = buatKlienKueri();
// Sesi berakhir atau berganti: data dan mutasi milik akun sebelumnya dibuang.
pasangPembersihCacheSesi({ store, queryClient, saatBerakhir: akhiriSesiDashboardKepala });
// Portal wali: sesi pemantauan dan simpanan di peramban terikat pada akun web tab ini.
pasangSesiWali(store);
// Kinerja Guru: akses ditolak, persona kepala berubah pada akun yang sama, dan audit peringkat gagal membuang hasil tersimpan.
pasangPenjagaKinerjaGuru({ store, queryClient });
// Semua portal: sesi tab ini harus sama dengan sesi tersimpan. Tab lain keluar, ganti akun, atau memberi token baru: sesi tab
// ini dihentikan lokal TANPA menulis ke penyimpanan bersama (adaptor penyimpanan sesi membuang tulisan tab yang dihentikan, termasuk
// antrean yang sudah ada; preferensi ada di kunci lain), lalu tab dimuat ulang dan merehidrasi.
// Kedaluwarsa pasif (30 detik dan saat tab kembali aktif) berlaku untuk semua portal lewat clearUser, yang memicu pembersih
// sesi di atas dan penjaga rute mengalihkan ke login.
pasangPenjagaSesi({
  store,
  queryClient,
  kepemilikan: kepemilikanSesi,
  targetPenyimpanan: window,
  areaPenyimpanan: penyimpananSinkron,
  targetDokumen: document,
  bacaPenyimpanan: () => penyimpananSinkron.getItem(KUNCI_SESI),
  muatUlang: () => window.location.reload(),
  saatSesiBerakhir: () => store.dispatch(clearUser()),
});
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <ErrorBoundary>
  <Provider store={store}>
     <PersistGate loading={null} persistor={persistor}>
    <Suspense fallback={<Spinner />}>
      <BrowserRouter>
          <PelacakRute />
          <QueryClientProvider client={queryClient}>
            {LapisanDemo && <LapisanDemo />}
            <App />
                {process.env.NODE_ENV === 'development' && (
                    <ReactQueryDevtools initialIsOpen={false} />
                  )}
            </QueryClientProvider>
      </BrowserRouter>
    </Suspense>
    </PersistGate>
  </Provider>
  </ErrorBoundary>
);