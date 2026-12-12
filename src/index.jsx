import { Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { id as localeTanggalIndonesia } from 'date-fns/locale/id';
import { LOCALE_TEKS_INDONESIA } from './components/forms/pemilih/localeTeksIndonesia';
import App from './App';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { PersistGate } from 'redux-persist/integration/react';
import { store, persistor } from './store/Store';
import { kepemilikanSesi, penyimpananSinkron } from './store/sesiBersama';
import { clearUser } from './store/apps/user/userSlice';
import Spinner from './views/spinner/Spinner';
import axiosInstance from './utils/axiosInstance';
import { pasangMockDummy } from './mocks/dummy/pasangMockDummy';
import Router from './routes/Router';
import { mulaiTelemetri } from './utils/telemetri';
import { pasangPembersihCacheSesi } from './utils/cacheSesi';
import { KUNCI_PERSIST, pasangPenjagaSesi } from './utils/penjagaSesi';
import { akhiriSesiDashboardKepala } from './apps/kepala-sekolah/tenggat';
import { pasangPenjagaKinerjaGuru } from './apps/kepala-sekolah/penjagaKinerjaGuru';
import PelacakRute from './utils/telemetri/PelacakRute';
import ErrorBoundary from './ErrorBoundary';

// Akun dummy Waka Kurikulum & Guru selama backend Perangkat Ajar belum ada.
// import.meta.env.DEV bernilai false saat build, jadi mock ikut terbuang dari bundel produksi.
if (import.meta.env.DEV) {
  pasangMockDummy(axiosInstance, () => store.getState().user.accessToken);
}

// Pencatatan galat: tidak berbuat apa-apa bila VITE_SENTRY_DSN kosong.
mulaiTelemetri({ store, klienHttp: axiosInstance, rute: Router });


//Import React Query client and Devtols
import { QueryClientProvider } from '@tanstack/react-query';
import { buatKlienKueri } from './utils/klienKueri';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';

// instance query client: semester aktif belum diatur tidak diulang otomatis
const queryClient = buatKlienKueri();
// Sesi berakhir atau berganti: data dan mutasi milik akun sebelumnya dibuang.
pasangPembersihCacheSesi({ store, queryClient, saatBerakhir: akhiriSesiDashboardKepala });
// Kinerja Guru: akses ditolak, persona kepala berubah pada akun yang sama, dan audit peringkat gagal membuang hasil tersimpan.
pasangPenjagaKinerjaGuru({ store, queryClient });
// Semua portal: sesi tab ini harus sama dengan sesi tersimpan. Tab lain keluar, ganti akun, atau memberi token baru: sesi tab
// ini dihentikan lokal TANPA menulis ke penyimpanan bersama (persistor dijeda lebih dulu), lalu tab dimuat ulang dan merehidrasi.
// Kedaluwarsa pasif (30 detik dan saat tab kembali aktif) berlaku untuk semua portal lewat clearUser, yang memicu pembersih
// sesi di atas dan penjaga rute mengalihkan ke login.
pasangPenjagaSesi({
  store,
  queryClient,
  kepemilikan: kepemilikanSesi,
  targetPenyimpanan: window,
  areaPenyimpanan: penyimpananSinkron,
  targetDokumen: document,
  bacaPenyimpanan: () => penyimpananSinkron.getItem(KUNCI_PERSIST),
  hentikanPenyimpanan: () => persistor.pause(),
  lanjutkanPenyimpanan: () => persistor.persist(),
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
            <LocalizationProvider
              dateAdapter={AdapterDateFns}
              adapterLocale={localeTanggalIndonesia}
              localeText={LOCALE_TEKS_INDONESIA}
            >
              <App />
              </LocalizationProvider>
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