// Kueri bersama halaman Kalender dan Waktu. Kuncinya sama dengan halaman pemilik datanya, jadi satu cache dipakai bersama.
import axiosInstance from '../../../utils/axiosInstance.js';

const ambil = async (jalur, pesan) => {
  try {
    const { data } = await axiosInstance.get(jalur);
    return data?.data;
  } catch (galat) {
    if (import.meta.env.DEV) console.error(jalur, galat);
    throw new Error(pesan);
  }
};

const larik = (data) => (Array.isArray(data) ? data : []);

/** Seluruh jam pelajaran sekali ambil (tanpa `limit=all` server hanya mengirim 10 baris). */
export const opsiSemuaWaktu = {
  queryKey: ['waktu', 'semua'],
  queryFn: () => ambil('/api/v1/admin-sekolah/waktu?limit=all', 'Terjadi kesalahan saat mengambil data jam pelajaran. Silakan coba lagi'),
  select: larik,
};

export const opsiTahunAjaran = {
  queryKey: ['tahun'],
  queryFn: () => ambil('/api/v1/admin-sekolah/tahun-ajaran', 'Terjadi kesalahan saat mengambil data tahun ajaran. Silakan coba lagi'),
  select: larik,
};

export const opsiSemesterAjaran = {
  queryKey: ['semester'],
  queryFn: () => ambil('/api/v1/admin-sekolah/semester-ajaran', 'Terjadi kesalahan saat mengambil data semester ajaran. Silakan coba lagi'),
  select: larik,
};
