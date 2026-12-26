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
  const { accessToken, daftarPersona, sekolahNama, bentukPendidikan, fiturAktif, aksesTerbatasRefund } = data || {};
  const decoded = jwtDecode(accessToken);
  const { userId, name, role, isKepalaJurusan, isGuruMapel, personas } = decoded;
  const daftar = normalisasiDaftarPersona(daftarPersona);
  const portal = getDefaultPortal({ role, personas, isKepalaJurusan, isGuruMapel, daftarPersona: daftar });
  const terbatasRefund = Boolean(aksesTerbatasRefund ?? decoded?.aksesTerbatasRefund);
  return {
    role,
    portal,
    // Data sekolah diteruskan apa adanya: reducer `setUser` yang menormalkan, dan membedakan larik fitur yang tidak dikirim.
    user: {
      name, role, userId, accessToken, deviceId, isKepalaJurusan, isGuruMapel, personas, daftarPersona: daftar,
      sekolahNama, bentukPendidikan, fiturAktif, aksesTerbatasRefund: terbatasRefund,
    },
  };
};
