// Kueri bersama halaman Data Sekolah. Kuncinya sama dengan halaman pemilik datanya, jadi satu cache dipakai bersama.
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

export const opsiKelas = {
  queryKey: ['kelas'],
  queryFn: () => ambil('/api/v1/admin-sekolah/kelas', 'Terjadi kesalahan saat mengambil data kelas. Silakan coba lagi.'),
  select: larik,
};

export const opsiWaliKelas = {
  queryKey: ['waliKelas'],
  queryFn: () => ambil('/api/v1/admin-sekolah/wali-kelas', 'Terjadi kesalahan saat mengambil data wali kelas. Silakan coba lagi.'),
  select: larik,
};
