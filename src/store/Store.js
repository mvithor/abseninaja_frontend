import { configureStore } from '@reduxjs/toolkit';
import {
  persistStore,
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
} from 'redux-persist';
import CustomizerReducer from './customizer/CustomizerSlice';
import sidebarReducer from './apps/sidebar/sidebarSlice';
import userReducer from './apps/user/userSlice';
import PendaftaranSekolah from './apps/pendaftaran-sekolah/pendaftaranSekolahSlice.jsx'
import { buatReducerAkar, migrasiSesiKeKunciSendiri } from './persistensi';
import { buatPenyimpananBerpemilik, buatPenyimpananPolos } from './penyimpananBerpemilik';
import { hubungkanKeStore } from '../utils/kepemilikanSesi';
import { kepemilikanSesi, penyimpananSinkron } from './sesiBersama';

// Dua kunci penyimpanan (store/persistensi.js): SESI (`persist:sesi`, irisan `user`, adaptor yang memeriksa kepemilikan SAAT
// tulis: tab yang sudah dihentikan atau tab tanpa sesi tidak dapat menimpa sesi tab lain) dan PREFERENSI (`persist:root`, tema
// dan sidebar, tanpa pemeriksaan). `pendaftaran` tidak disimpan. Bentuk lama (satu kunci) dimigrasi sekarang, sebelum rehidrasi.
migrasiSesiKeKunciSendiri(penyimpananSinkron);

export { kepemilikanSesi, penyimpananSinkron };
const persistedReducer = buatReducerAkar(
  { user: userReducer, customizer: CustomizerReducer, sidebar: sidebarReducer, pendaftaran: PendaftaranSekolah },
  {
    penyimpananSesi: buatPenyimpananBerpemilik(penyimpananSinkron, kepemilikanSesi),
    penyimpananPreferensi: buatPenyimpananPolos(penyimpananSinkron),
  },
);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
});

hubungkanKeStore(kepemilikanSesi, store);

export const persistor = persistStore(store);
