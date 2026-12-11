import { jwtDecode } from 'jwt-decode';
import { getDefaultPortal, normalisasiDaftarPersona } from 'src/portals/registry';

/**
 * Respons POST /api/v1/login → data sesi untuk Redux + portal tujuan. Dipakai halaman login umum dan
 * halaman login orang tua, supaya aturan pemilihan portal hanya ada di satu tempat.
 *
 * daftarPersona (dari server) memuat persona yang tidak ada di klaim token, mis. kepala sekolah, waka
 * kurikulum, guru BK. Bila server lama tidak mengirimnya, jatuh ke klaim token.
 */
export const sesiDariResponsLogin = (data, deviceId) => {
  const { accessToken, daftarPersona } = data || {};
  const { userId, name, role, isKepalaJurusan, isGuruMapel, personas } = jwtDecode(accessToken);
  const daftar = normalisasiDaftarPersona(daftarPersona);
  const portal = getDefaultPortal({ role, personas, isKepalaJurusan, isGuruMapel, daftarPersona: daftar });
  return {
    role,
    portal,
    user: { name, role, userId, accessToken, deviceId, isKepalaJurusan, isGuruMapel, personas, daftarPersona: daftar },
  };
};
