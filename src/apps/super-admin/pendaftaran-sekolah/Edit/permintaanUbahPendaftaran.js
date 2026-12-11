// Permintaan layar ubah pendaftaran sekolah (rute khusus super admin).
import { klasifikasiHasilTidakPasti, teksServerAman } from '../../../../utils/hasilTidakPasti.js';

export const JALUR_PENDAFTARAN = '/api/v1/super-admin/pendaftaran';

export const PESAN_MUAT_GAGAL = 'Data pendaftaran belum dapat dimuat. Periksa koneksi lalu coba lagi.';
export const PESAN_TIDAK_DITEMUKAN = 'Sekolah tidak ditemukan.';
export const PESAN_SIMPAN_GAGAL = 'Perubahan belum dapat disimpan. Periksa isian lalu coba lagi.';
export const PESAN_BUKAN_SUPER_ADMIN = 'Hanya akun super admin yang dapat mengubah pendaftaran sekolah.';
export const PESAN_HASIL_TIDAK_PASTI = (
  'Koneksi terputus atau server tidak menjawab dengan pasti. '
  + 'Perubahan pendaftaran belum dapat dipastikan tersimpan; muat ulang data terlebih dahulu.'
);

/** Kunci kueri memuat id pada URL, sehingga data satu sekolah tidak pernah dibaca untuk sekolah lain. */
export const kunciDetailPendaftaran = (id) => ['pendaftaran-sekolah-detail', String(id)];

const galatMuat = (pesan, { tanpaUlang = false } = {}) => (
  Object.assign(new Error(pesan), { pesanPengguna: pesan, tanpaUlang })
);

/** 403, 404, dan jawaban untuk sekolah lain tidak berubah bila dicoba lagi. */
export const ulangiMuatPendaftaran = (jumlahGagal, galat) => !galat?.tanpaUlang && jumlahGagal < 2;

/** Hanya mengembalikan baris sekolah dengan id yang diminta; selain itu melempar galat berpesan. */
export async function ambilPendaftaran(klien, id) {
  let respons;
  try {
    respons = await klien.get(`${JALUR_PENDAFTARAN}/${id}`);
  } catch (err) {
    if (err?.response?.status === 404) throw galatMuat(PESAN_TIDAK_DITEMUKAN, { tanpaUlang: true });
    // Teks 403 dari server memuat sapaan; dipakai teks sendiri.
    if (err?.response?.status === 403) throw galatMuat(PESAN_BUKAN_SUPER_ADMIN, { tanpaUlang: true });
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

export async function kirimUbahPendaftaran(klien, { id, badan }) {
  const respons = await klien.put(`${JALUR_PENDAFTARAN}/${id}`, badan);
  // 200 tanpa baris sekolah ini (mis. halaman portal jaringan) tidak membuktikan apa pun: hasil belum pasti.
  if (String(respons?.data?.data?.id) !== String(id)) {
    throw new Error('Jawaban server atas perubahan pendaftaran tidak dikenali.');
  }
  return respons.data;
}

/** @returns {{ hasilTidakPasti: boolean, pesan: string, fiturBentrok: string[]|null }} */
export function bacaGalatUbah(galat) {
  const { hasilTidakPasti, status, data, kode } = klasifikasiHasilTidakPasti(galat);
  if (hasilTidakPasti) return { hasilTidakPasti, pesan: PESAN_HASIL_TIDAK_PASTI, fiturBentrok: null };
  // Teks 403 dari server memuat sapaan; dipakai teks sendiri.
  if (status === 403) return { hasilTidakPasti, pesan: PESAN_BUKAN_SUPER_ADMIN, fiturBentrok: null };
  const rinci = Array.isArray(data?.errors) && data.errors.length > 0 ? data.errors.join(', ') : null;
  const fiturBentrok = kode === 'BENTUK_PENDIDIKAN_BENTROK_FITUR' && Array.isArray(data?.fitur_bentrok)
    ? data.fitur_bentrok
    : null;
  return { hasilTidakPasti, pesan: rinci ?? teksServerAman(data?.msg) ?? PESAN_SIMPAN_GAGAL, fiturBentrok };
}
