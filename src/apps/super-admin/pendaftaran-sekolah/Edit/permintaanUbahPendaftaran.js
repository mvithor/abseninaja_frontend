// Permintaan layar ubah pendaftaran sekolah (rute khusus super admin).
import { teksServerAman } from '../../../../utils/hasilTidakPasti.js';

export const JALUR_PENDAFTARAN = '/api/v1/super-admin/pendaftaran';

export const PESAN_MUAT_GAGAL = 'Data pendaftaran belum dapat dimuat. Periksa koneksi lalu coba lagi.';
export const PESAN_TIDAK_DITEMUKAN = 'Sekolah tidak ditemukan.';

/** Kunci kueri memuat id pada URL, sehingga data satu sekolah tidak pernah dibaca untuk sekolah lain. */
export const kunciDetailPendaftaran = (id) => ['pendaftaran-sekolah-detail', String(id)];

const galatMuat = (pesan, { tanpaUlang = false } = {}) => (
  Object.assign(new Error(pesan), { pesanPengguna: pesan, tanpaUlang })
);

/** 404 dan jawaban untuk sekolah lain tidak berubah bila dicoba lagi. */
export const ulangiMuatPendaftaran = (jumlahGagal, galat) => !galat?.tanpaUlang && jumlahGagal < 2;

/** Hanya mengembalikan baris sekolah dengan id yang diminta; selain itu melempar galat berpesan. */
export async function ambilPendaftaran(klien, id) {
  let respons;
  try {
    respons = await klien.get(`${JALUR_PENDAFTARAN}/${id}`);
  } catch (err) {
    if (err?.response?.status === 404) throw galatMuat(PESAN_TIDAK_DITEMUKAN, { tanpaUlang: true });
    throw galatMuat(teksServerAman(err?.response?.data?.msg) ?? PESAN_MUAT_GAGAL);
  }
  const data = respons?.data;
  if (String(data?.id) !== String(id)) throw galatMuat(PESAN_MUAT_GAGAL, { tanpaUlang: true });
  return data;
}

export const ambilStatusPendaftaran = async (klien) => (await klien.get(`${JALUR_PENDAFTARAN}/status`)).data;

export const ambilBentukPendidikan = async (klien) => (
  await klien.get(`${JALUR_PENDAFTARAN}/bentuk-pendidikan`)
).data;

export const kirimUbahPendaftaran = async (klien, { id, badan }) => (
  await klien.put(`${JALUR_PENDAFTARAN}/${id}`, badan)
).data;
