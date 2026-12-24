// Tulisan mata pelajaran dari dialog. Melepas satu kelas = satu permintaan (kontrak butir 8), dikirim berurutan; yang
// ditolak server dikumpulkan beserta pesannya, yang lain tetap diproses.
import axiosInstance from '../../../utils/axiosInstance.js';
import { PESAN_HAPUS_SEDANG_DIPROSES, sedangDiproses } from '../galatHapus.js';
import { PESAN_DATA_BERUBAH, dataBerubah, denganVersi } from '../versiData.js';
import { pesanGalat } from './susun.js';

const JALUR = '/api/v1/admin-sekolah/mata-pelajaran';

export const pesanHapus = (err) => {
  if (sedangDiproses(err)) return PESAN_HAPUS_SEDANG_DIPROSES;
  if (dataBerubah(err)) return PESAN_DATA_BERUBAH;
  return pesanGalat(err, 'Gagal menghapus mata pelajaran dari kelas.');
};

/** `kelas`: baris rincian mapel `{ id (mapel kelas), nama_kelas, versi }`. Hasil: `{ terhapus, gagal: ['Kelas X: pesan'] }`. */
export async function lepasKelas(mapelId, kelas, konfig) {
  let terhapus = 0;
  const gagal = [];
  for (const k of kelas) {
    try {
      // berurutan: server mengunci susunan per penghapusan
      await axiosInstance.delete(denganVersi(`${JALUR}/${mapelId}/offering/${k.id}?forceDetach=true`, k.versi), konfig);
      terhapus += 1;
    } catch (err) {
      gagal.push(`${k.nama_kelas}: ${pesanHapus(err)}`);
    }
  }
  return { terhapus, gagal };
}

/** Tambah: tanpa `kelas_ids` berarti semua kelas, sama seperti formulir lama. */
export async function tambahMapel({ kode, nama, kelasIds, semuaKelas }, konfig) {
  const badan = { kode_mapel: kode.trim().toUpperCase(), nama_mapel: nama.trim().replace(/\s+/g, ' ') };
  if (!semuaKelas && kelasIds.length) badan.kelas_ids = kelasIds;
  return (await axiosInstance.post(JALUR, badan, konfig)).data;
}

/** Ubah: server hanya menambah kelas lewat PUT; kelas yang dilepas dihapus satu per satu sesudahnya. */
export async function ubahMapel(mapel, { kode, nama, kelasIds }, dilepas, konfig) {
  const badan = { kode_mapel: kode.trim().toUpperCase(), nama_mapel: nama.trim().replace(/\s+/g, ' '), kelas_ids: kelasIds };
  await axiosInstance.put(denganVersi(`${JALUR}/${mapel.id}`, mapel.versi), badan, konfig);
  return lepasKelas(mapel.id, dilepas, konfig);
}

export const rincianMapel = (id) => ({
  queryKey: ['mapelDetail', String(id), 'dialog'],
  queryFn: async () => {
    const data = (await axiosInstance.get(`${JALUR}/${id}/detail`)).data?.data;
    return Array.isArray(data) ? data : [];
  },
  refetchOnWindowFocus: false,
});
