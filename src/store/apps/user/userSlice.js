import { createSlice } from '@reduxjs/toolkit';
import { REHYDRATE } from 'redux-persist';
import {jwtDecode} from 'jwt-decode';
import { normalisasiDaftarPersona } from 'src/portals/registry';
import {
  fiturAktifSama, normalisasiBentukPendidikan, normalisasiFiturAktif, normalisasiSekolahNama,
} from 'src/utils/sekolahSesi';

const safeDecodeTimezone = (accessToken) => {
  if (!accessToken) return 'Asia/Jakarta';
  try {
    const decoded = jwtDecode(accessToken);
    return decoded.timezone_sekolah || 'Asia/Jakarta';
  } catch {
    return 'Asia/Jakarta';
  }
};

const initialState = {
  name: '',
  role: '',
  email:'',
  userId: null,
  accessToken: null,
  isLoggedIn: false,
  deviceId: null,
  isKepalaJurusan: false,
  isGuruMapel: false,
  personas: [],
  // Persona lengkap dari server (login dan /konteks). null = belum diketahui, [] = tidak punya.
  daftarPersona: null,
  // Data sekolah dari login dan /konteks. Hanya tiga nilai kecil: nama (null bila tidak ada), kode bentuk pendidikan
  // (null bila belum diisi), dan kunci fitur aktif ([] bila tidak ada sekolah atau server lama).
  sekolahNama: null,
  // Id sekolah dari klaim token (login) dan jawaban /konteks (`sekolah_id`). Penanda identitas sekolah selain nama: dua sekolah
  // bernama sama tetap dapat dibedakan. null bila belum diketahui.
  sekolahId: null,
  bentukPendidikan: null,
  fiturAktif: [],
  timezone_sekolah: 'Asia/Jakarta',
};

const normalisasiSekolahId = (nilai) => {
  if (typeof nilai === 'number' && Number.isFinite(nilai)) return nilai;
  if (typeof nilai === 'string' && nilai.trim() !== '') return nilai.trim();
  return null;
};

/** Keadaan awal (sesi kosong); dipakai transform persistensi untuk mengisi bidang yang tidak disimpan. */
export const keadaanAwalUser = initialState;

const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    setUser(state, action) {
      const { name, role, email, userId, accessToken, deviceId, isKepalaJurusan, isGuruMapel, personas, daftarPersona,
        sekolahNama, bentukPendidikan, fiturAktif } = action.payload;
      try {
        const decodedToken = jwtDecode(accessToken);
        const currentTime = Math.floor(Date.now() / 1000);

        if (decodedToken.exp < currentTime) {
          return;
        }

        // Id sekolah dari konteks dipertahankan pada pembaruan token akun yang sama bila token baru tidak membawanya.
        const sekolahLama = state.userId === userId ? state.sekolahId : null;
        state.name = name;
        state.role = role;
        state.email = email || decodedToken.email;
        state.userId = userId;
        state.accessToken = accessToken;
        state.deviceId = deviceId ?? decodedToken.deviceId ?? null;
        state.isLoggedIn = true;
        state.isKepalaJurusan = Boolean(isKepalaJurusan ?? decodedToken.isKepalaJurusan);
        state.isGuruMapel = Boolean(isGuruMapel ?? decodedToken.isGuruMapel);
        state.personas = Array.isArray(personas)
          ? personas
          : Array.isArray(decodedToken.personas)
            ? decodedToken.personas
            : [];
        state.daftarPersona = normalisasiDaftarPersona(daftarPersona);
        state.sekolahNama = normalisasiSekolahNama(sekolahNama);
        state.sekolahId = normalisasiSekolahId(
          action.payload.sekolahId ?? decodedToken.sekolah_id ?? decodedToken.sekolahId ?? decodedToken.idSekolah,
        ) ?? sekolahLama;
        state.bentukPendidikan = normalisasiBentukPendidikan(bentukPendidikan);
        state.fiturAktif = normalisasiFiturAktif(fiturAktif);
        state.timezone_sekolah = decodedToken.timezone_sekolah || 'Asia/Jakarta';
      } catch (error) {
        console.error('Error saat decode atau validasi token:', error.message);
      }
    },
    // Pembaruan persona dari GET /konteks tanpa login ulang. Diabaikan bila belum login atau
    // bentuknya bukan array, supaya respons aneh tidak menghapus persona yang sudah diketahui.
    setDaftarPersona(state, action) {
      if (!state.isLoggedIn) return;
      const daftar = normalisasiDaftarPersona(action.payload);
      if (daftar) state.daftarPersona = daftar;
    },
    // Data sekolah dari GET /konteks. Dibaca segar server tiap panggilan, jadi hasil terbaru menimpa nilai dari login
    // (sakelar fitur dapat berubah tanpa login ulang). Bidang yang TIDAK ada di jawaban (server lama, jalur presensi
    // terbatas) dibiarkan; bidang yang ada dengan nilai null atau bukan larik dibaca sebagai "tidak ada".
    setDataSekolah(state, action) {
      if (!state.isLoggedIn) return;
      const isi = action.payload;
      if (isi === null || typeof isi !== 'object') return;
      if (Object.hasOwn(isi, 'sekolahNama')) {
        const nama = normalisasiSekolahNama(isi.sekolahNama);
        if (nama !== state.sekolahNama) state.sekolahNama = nama;
      }
      if (Object.hasOwn(isi, 'sekolah_id') || Object.hasOwn(isi, 'sekolahId')) {
        const id = normalisasiSekolahId(isi.sekolah_id ?? isi.sekolahId);
        if (id !== state.sekolahId) state.sekolahId = id;
      }
      if (Object.hasOwn(isi, 'bentukPendidikan')) {
        const bentuk = normalisasiBentukPendidikan(isi.bentukPendidikan);
        if (bentuk !== state.bentukPendidikan) state.bentukPendidikan = bentuk;
      }
      if (Object.hasOwn(isi, 'fiturAktif')) {
        const fitur = normalisasiFiturAktif(isi.fiturAktif);
        // Isi sama tidak mengganti rujukan larik: penyegaran 60 detik tidak membuat menu dirender ulang.
        if (!fiturAktifSama(fitur, state.fiturAktif)) state.fiturAktif = fitur;
      }
    },
    clearUser(state) {
      state.name = '';
      state.role = '';
      state.email = '';
      state.userId = null;
      state.accessToken = null;
      state.isLoggedIn = false;
      state.deviceId = null;
      state.isKepalaJurusan = false;
      state.isGuruMapel = false;
      state.personas = [];
      state.daftarPersona = null;
      state.sekolahNama = null;
      state.sekolahId = null;
      state.bentukPendidikan = null;
      state.fiturAktif = [];
      state.timezone_sekolah = 'Asia/Jakarta';
    },
  },
  extraReducers: (builder) => {
    // Saat redux-persist rehydrate state lama (sebelum ada field timezone_sekolah),
    // decode langsung dari accessToken yang tersimpan.
    builder.addCase(REHYDRATE, (state, action) => {
      const persistedUser = action.payload?.user;
      if (!persistedUser) return;
      if (!persistedUser.timezone_sekolah && persistedUser.accessToken) {
        state.timezone_sekolah = safeDecodeTimezone(persistedUser.accessToken);
      }
    });
  },
});

export const { setUser, setDaftarPersona, setDataSekolah, clearUser } = userSlice.actions;
export default userSlice.reducer;