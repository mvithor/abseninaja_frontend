// pendaftaranThunks.jsx
import axiosInstance from "src/utils/axiosInstance";
import { logDev } from "src/utils/konsolDev";
import { ambilGenerasiSesi, sesiMasihSama } from "src/utils/cacheSesi";
import { getPendaftaranSekolah } from "./pendaftaranSekolahSlice";

// Konsisten dengan router backend
const API_BASE = "/api/v1/super-admin/pendaftaran";
const FORM_URL = `${API_BASE}/form`;

export const fetchAllPendaftaranSekolah = (sekolahId = null) => async (dispatch, getState) => {
  // Jawaban yang tiba sesudah sesi berakhir atau berganti (keluar, ganti akun) tidak boleh mengisi state akun berikutnya.
  const generasi = ambilGenerasiSesi();
  const tokenAwal = getState?.().user?.accessToken ?? null;
  const masihSesiSama = () => sesiMasihSama(generasi) && (getState?.().user?.accessToken ?? null) === tokenAwal;
  try {
    const url = sekolahId ? `${FORM_URL}?sekolah_id=${sekolahId}` : FORM_URL;
    const { data } = await axiosInstance.get(url);
    if (!masihSesiSama()) return;
    const normalized = Array.isArray(data) ? data : (data ? [data] : []);
    dispatch(getPendaftaranSekolah(normalized));
  } catch (error) {
    // Hanya status dan kode: objek galat Axios memuat URL, header (Bearer), dan badan jawaban berisi data pendaftar.
    logDev.error("Gagal memuat pendaftaran sekolah", { status: error?.response?.status ?? null, kode: error?.code ?? null });
  }
};
