import axiosInstance from 'src/utils/axiosInstance';
import { kirimUnggah } from 'src/utils/unggah';
import { kunciLad } from '../api';

// Rute "Siapkan untuk RDM" (backend: /api/v1/lad/kelas/:id). Semua berada di bawah gerbang akses LAD di server.
const dasar = (kelasId) => `/api/v1/lad/kelas/${kelasId}`;
const ambil = async (janji) => (await janji).data;

// Berawalan sama dengan kunci kelas, jadi ikut disegarkan bila nilai kelas berubah.
export const kunciRdm = (kelasId) => [...kunciLad.daftarKelas, kelasId, 'rdm'];
export const kunciNilaiSas = (kelasId) => [...kunciLad.daftarKelas, kelasId, 'nilai-sas'];

export const bacaRdm = (kelasId) => ambil(axiosInstance.get(`${dasar(kelasId)}/rdm`));
// `sesiMasihSama` diperiksa interceptor sesaat sebelum token ditempel: isian satu akun tidak terkirim sebagai akun lain.
export const simpanPengaturanRdm = (kelasId, badan, sesiMasihSama) => ambil(
  axiosInstance.put(`${dasar(kelasId)}/rdm/pengaturan`, badan, { sesiMasihSama }),
);
export const bacaNilaiSas = (kelasId) => ambil(axiosInstance.get(`${dasar(kelasId)}/nilai-sas`));
export const simpanNilaiSas = (kelasId, sel, sesiMasihSama) => ambil(
  axiosInstance.put(`${dasar(kelasId)}/nilai-sas`, { sel }, { sesiMasihSama }),
);

// Salin nilai SAS dari kelas guru sebelumnya. Di luar awalan kunci kelas: muat ulang kelas tidak membacanya lagi.
export const kunciSalinSas = (userId, kelasId) => ['lad-salin-sas', userId, kelasId];
export const bacaSalinSas = (kelasId) => ambil(axiosInstance.get(`${dasar(kelasId)}/salin-sas`));
export const mintaSalinSas = (kelasId, kelasSumberId, sesiMasihSama) => ambil(
  axiosInstance.post(`${dasar(kelasId)}/salin-sas`, { kelas_sumber_id: kelasSumberId }, { sesiMasihSama }),
);

// ---- berkas. Templat dan ekspor berisi data murid: hanya ada di memori, tidak disimpan di mana pun.

const formBerkas = (berkas, konfirmasi) => {
  const form = new FormData();
  berkas.forEach((f) => form.append('berkas', f, f.name));
  form.append('konfirmasi', JSON.stringify(konfirmasi));
  return form;
};

const unggah = async (url, data, opsi) => (await kirimUnggah({ metode: 'post', url, data, ...opsi })).data;

export const pratinjauRdm = (kelasId, berkas, konfirmasi, opsi) => unggah(
  `${dasar(kelasId)}/rdm/pratinjau`, formBerkas(berkas, konfirmasi), opsi,
);
export const cocokkanRdm = (kelasId, berkas, konfirmasi, opsi) => unggah(
  `${dasar(kelasId)}/rdm/cocokkan`, formBerkas(berkas, konfirmasi), opsi,
);

/** Jawabannya berkas .xlsx terisi (Blob). Penolakan server tetap JSON dan diurai oleh `kirimUnggah`. */
export const isiRdm = (kelasId, {
  berkas, konfirmasi, sidik, setuju,
}, opsi) => {
  const form = formBerkas([berkas], konfirmasi);
  form.append('sidik', sidik);
  form.append('setuju', JSON.stringify(setuju));
  return unggah(`${dasar(kelasId)}/rdm/isi`, form, { ...opsi, responseType: 'blob' });
};
