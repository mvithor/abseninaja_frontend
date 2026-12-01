// pendaftaranThunks.jsx
import axiosInstance from "src/utils/axiosInstance";
import { getPendaftaranSekolah } from "./pendaftaranSekolahSlice";

// Konsisten dengan router backend
const API_BASE = "/api/v1/super-admin/pendaftaran";
const FORM_URL = `${API_BASE}/form`;

export const fetchAllPendaftaranSekolah = (sekolahId = null) => async (dispatch) => {
  try {
    const url = sekolahId ? `${FORM_URL}?sekolah_id=${sekolahId}` : FORM_URL;
    const { data } = await axiosInstance.get(url);
    const normalized = Array.isArray(data) ? data : (data ? [data] : []);
    dispatch(getPendaftaranSekolah(normalized));
  } catch (error) {
    console.error("❌ Gagal fetch pendaftaran:", error);
  }
};
