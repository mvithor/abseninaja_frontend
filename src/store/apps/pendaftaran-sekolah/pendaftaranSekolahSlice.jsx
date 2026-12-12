// redux/slices/pendaftaranSlice.js
import { createSlice } from "@reduxjs/toolkit";
import { jwtDecode } from "jwt-decode";
import { clearUser, setUser } from "../user/userSlice";

const initialState = {
  pendaftaranSekolah: [],
  currentFilter: 'all',
  pendaftaranSearch: '',
  // Id akun yang memuat baris-baris ini (diisi `setUser`). Berganti akun langsung (tanpa keluar) mengosongkan irisan.
  pemilikId: null,
};

// Sama dengan penolakan `setUser` pada token kedaluwarsa atau tak terbaca: sesi tidak berganti, irisan tidak disentuh.
const tokenBerlaku = (token) => {
  try {
    return jwtDecode(token).exp >= Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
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
    // Pemilik berubah lewat `setUser` (ganti akun langsung): baris dan filter akun lama tidak boleh tampil sambil menunggu GET.
    builder.addCase(setUser, (state, action) => {
      if (!tokenBerlaku(action.payload?.accessToken)) return;
      const id = action.payload?.userId ?? null;
      if (state.pemilikId === id) return;
      return { ...initialState, pemilikId: id };
    });
  },
});

export const {
  getPendaftaranSekolah,
  setVisibilityFilter,
  searchPendaftaranSekolah,
  deletePendaftaranSekolah,
} = pendaftaranSekolahSlice.actions;

export default pendaftaranSekolahSlice.reducer;
