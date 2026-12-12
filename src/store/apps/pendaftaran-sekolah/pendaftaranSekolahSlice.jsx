// redux/slices/pendaftaranSlice.js
import { createSlice } from "@reduxjs/toolkit";
import { clearUser } from "../user/userSlice";

const initialState = {
  pendaftaranSekolah: [],
  currentFilter: 'all',
  pendaftaranSearch: '',
};

const pendaftaranSekolahSlice = createSlice({
  name: 'pendaftaranSekolah',
  initialState,
  reducers: {
    getPendaftaranSekolah: (state, action) => {
      state.pendaftaranSekolah = Array.isArray(action.payload)
        ? action.payload
        : action.payload ? [action.payload] : [];
    },    
    setVisibilityFilter: (state, action) => {
      state.currentFilter = action.payload;
    },
    searchPendaftaranSekolah: (state, action) => {
      state.pendaftaranSearch = action.payload;
    },
    deletePendaftaranSekolah: (state, action) => {
      state.pendaftaranSekolah = state.pendaftaranSekolah.filter(
        (pendaftaran) => pendaftaran.id !== action.payload
      );
    },
  },
  // Baris pendaftar (nama, alamat sekolah) milik sesi yang membacanya: sesi berakhir (keluar, keluar paksa, kedaluwarsa,
  // dihentikan karena tab lain) mengosongkannya, sehingga akun berikutnya tidak melihat sisa data.
  extraReducers: (builder) => {
    builder.addCase(clearUser, () => initialState);
  },
});

export const {
  getPendaftaranSekolah,
  setVisibilityFilter,
  searchPendaftaranSekolah,
  deletePendaftaranSekolah,
} = pendaftaranSekolahSlice.actions;

export default pendaftaranSekolahSlice.reducer;
