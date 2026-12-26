import axiosInstance from 'src/utils/axiosInstance';
import { kunciLad } from '../api';

// Rute nilai aplikasi LAD (operasional.MD 45.4). Semua di bawah /api/v1/lad/kelas/:id.
const dasar = (kelasId) => `/api/v1/lad/kelas/${kelasId}/nilai-aplikasi`;
const ambil = async (promise) => (await promise).data;

// Berawalan sama dengan daftar kelas, jadi setiap muat ulang kelas ikut menyegarkan sel terkunci.
export const kunciNilaiAplikasi = (kelasId) => [...kunciLad.daftarKelas, kelasId, 'nilai-aplikasi'];

export const bacaNilaiAplikasi = (kelasId) => ambil(axiosInstance.get(dasar(kelasId)));
export const segarkanNilaiAplikasi = (kelasId) => ambil(axiosInstance.post(`${dasar(kelasId)}/segarkan`, {}));
export const simpanTautan = (kelasId, badan) => ambil(axiosInstance.put(`${dasar(kelasId)}/tautan`, badan));
export const lepasTautan = (kelasId, tautanId) => ambil(axiosInstance.delete(`${dasar(kelasId)}/tautan/${tautanId}`));

/**
 * Muat ulang satu kelas sesudah panel nilai aplikasi mengubah sesuatu. Dibatasi ke kelas pengirim: jawaban yang tiba
 * sesudah guru pindah kelas tidak mengganggu kelas yang sedang dibuka. Bacaan pertama yang masih terbang dibatalkan dulu
 * karena bisa membawa keadaan lama.
 */
export async function muatUlangKelas(qc, kelasId) {
  const kelas = { queryKey: [...kunciLad.daftarKelas, kelasId] };
  await qc.cancelQueries(kelas);
  qc.invalidateQueries(kelas);
  qc.invalidateQueries({ queryKey: kunciLad.daftarKelas, exact: true });
  qc.invalidateQueries({ queryKey: kunciLad.ringkasanSemua, exact: true });
}
