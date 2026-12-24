import axiosInstance from 'src/utils/axiosInstance';
import { kunciLad } from '../api';

// Rute "Siapkan untuk RDM" (backend: /api/v1/lad/kelas/:id). Semua berada di bawah gerbang akses LAD di server.
const dasar = (kelasId) => `/api/v1/lad/kelas/${kelasId}`;
const ambil = async (janji) => (await janji).data;

// Berawalan sama dengan kunci kelas, jadi ikut disegarkan bila nilai kelas berubah.
export const kunciRdm = (kelasId) => [...kunciLad.daftarKelas, kelasId, 'rdm'];
export const kunciNilaiSas = (kelasId) => [...kunciLad.daftarKelas, kelasId, 'nilai-sas'];

export const bacaRdm = (kelasId) => ambil(axiosInstance.get(`${dasar(kelasId)}/rdm`));
export const simpanPengaturanRdm = (kelasId, badan) => ambil(axiosInstance.put(`${dasar(kelasId)}/rdm/pengaturan`, badan));
export const bacaNilaiSas = (kelasId) => ambil(axiosInstance.get(`${dasar(kelasId)}/nilai-sas`));
export const simpanNilaiSas = (kelasId, sel) => ambil(axiosInstance.put(`${dasar(kelasId)}/nilai-sas`, { sel }));
