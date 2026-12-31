// Cegah saling timpa: baris dari server membawa `versi`, dikirim balik sebagai `?versi=` pada ubah dan hapus. Versi basi
// dijawab 409 `DATA_BERUBAH`. Server yang belum mengirim `versi` menerima alamat yang sama seperti dulu.

export const KODE_DATA_BERUBAH = 'DATA_BERUBAH';
export const PESAN_DATA_BERUBAH = 'Data sudah diubah orang lain, jadi perubahan ini tidak disimpan. Periksa data terbaru lalu ulangi.';

export const dataBerubah = (galat) => galat?.response?.status === 409 && galat.response.data?.kode === KODE_DATA_BERUBAH;

export function denganVersi(alamat, versi) {
  if (versi === undefined || versi === null || versi === '') return alamat;
  return `${alamat}${alamat.includes('?') ? '&' : '?'}versi=${encodeURIComponent(versi)}`;
}
