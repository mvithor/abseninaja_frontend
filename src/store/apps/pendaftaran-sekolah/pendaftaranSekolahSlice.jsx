// redux/slices/pendaftaranSlice.js
import { createSlice } from "@reduxjs/toolkit";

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
});

export const {
  getPendaftaranSekolah,
  setVisibilityFilter,
  searchPendaftaranSekolah,
  deletePendaftaranSekolah,
} = pendaftaranSekolahSlice.actions;

export default pendaftaranSekolahSlice.reducer;
