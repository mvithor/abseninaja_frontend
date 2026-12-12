import { configureStore } from '@reduxjs/toolkit';
import { combineReducers } from 'redux';
import {
  persistStore,
  persistReducer,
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
import { buatKonfigPersist, hapusIrisanTakDisimpan } from './persistensi';
import { buatPenyimpananBerpemilik } from './penyimpananBerpemilik';
import { hubungkanKeStore } from '../utils/kepemilikanSesi';
import { kepemilikanSesi, penyimpananSinkron } from './sesiBersama';

const rootReducer = combineReducers({
  user: userReducer,
  customizer: CustomizerReducer,
  sidebar: sidebarReducer,
  pendaftaran: PendaftaranSekolah,
});

// Persistensi memakai daftar izin (store/persistensi.js): `pendaftaran` tidak disimpan, `user` hanya bidang sesi.
// Sisa penyimpanan versi lama (yang masih memuat irisan pendaftaran) dibersihkan sekarang, sebelum rehidrasi.
hapusIrisanTakDisimpan(penyimpananSinkron);

// Semua tulis dan hapus kunci sesi lewat adaptor yang memeriksa kepemilikan SAAT tulis (utils/kepemilikanSesi.js): tab yang
// sudah dihentikan, atau tab tanpa sesi dengan penulisan terantre, tidak dapat menimpa sesi yang kini milik tab lain.
export { kepemilikanSesi, penyimpananSinkron };
const persistedReducer = persistReducer(
  buatKonfigPersist(buatPenyimpananBerpemilik(penyimpananSinkron, kepemilikanSesi)),
  rootReducer,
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
