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

/**
 * `kelas`: baris rincian mapel `{ id (mapel kelas), nama_kelas, versi }`. Hasil: `{ terhapus, gagal: ['Kelas X: pesan'], basi }`;
 * `basi` = ada yang ditolak karena versinya usang.
 */
export async function lepasKelas(mapelId, kelas, konfig) {
  let terhapus = 0;
  let basi = false;
  const gagal = [];
  for (const k of kelas) {
    try {
      // berurutan: server mengunci susunan per penghapusan
      await axiosInstance.delete(denganVersi(`${JALUR}/${mapelId}/offering/${k.id}?forceDetach=true`, k.versi), konfig);
      terhapus += 1;
    } catch (err) {
      basi = basi || dataBerubah(err);
      gagal.push(`${k.nama_kelas}: ${pesanHapus(err)}`);
    }
  }
  return { terhapus, gagal, basi };
}

/** Tambah: tanpa `kelas_ids` berarti semua kelas, sama seperti formulir lama. */
export async function tambahMapel({ kode, nama, kelasIds, semuaKelas }, konfig) {
  const badan = { kode_mapel: kode.trim().toUpperCase(), nama_mapel: nama.trim().replace(/\s+/g, ' ') };
  if (!semuaKelas && kelasIds.length) badan.kelas_ids = kelasIds;
  return (await axiosInstance.post(JALUR, badan, konfig)).data;
}

/** Mapel sekarang beserta `versi`-nya dan versi tiap mapel kelas. */
export const bacaMapel = async (id) => (await axiosInstance.get(`${JALUR}/${id}`)).data?.data;

/** Mapel kelas pada hasil `bacaMapel`, menurut id-nya. */
const petaKelas = (data) => new Map((data?.kelas_terdaftar ?? []).map((o) => [String(o.offering_id), o]));

/** Server menyeragamkan huruf besar-kecil nama, jadi dibandingkan tanpa membedakannya. */
const samaTeks = (a, b) => String(a ?? '').normalize('NFC').toLowerCase() === String(b ?? '').normalize('NFC').toLowerCase();

/**
 * Ubah: server hanya menambah kelas lewat PUT; kelas yang dilepas dihapus satu per satu sesudahnya. PUT menulis ulang kode
 * mapel kelas (bagian dari versinya), jadi versi segar hanya dipakai untuk mapel kelas yang tepat sebelum PUT masih sama
 * dengan yang tampil di dialog. Yang sudah diubah atau dipindah orang lain tidak dihapus: PUT bisa menimpa perubahannya,
 * sehingga versi lama cocok lagi dan server tidak menolak.
 * Hasil `versi` = versi mapel sesudah PUT, untuk Simpan berikutnya di dialog yang sama. Bila versi itu gagal dibaca, hasilnya
 * `tertunda`; kirim balik sebagai `mapel.tertunda` supaya Simpan berikutnya mengenali perubahannya sendiri.
 */
export async function ubahMapel(mapel, { kode, nama, kelasIds }, dilepas, konfig) {
  const badan = { kode_mapel: kode.trim().toUpperCase(), nama_mapel: nama.trim().replace(/\s+/g, ' '), kelas_ids: kelasIds };
  const { tertunda } = mapel;
  // Gagal membaca di sini berarti belum ada yang ditulis.
  const awal = dilepas.length || tertunda ? await bacaMapel(mapel.id) : null;
  // Versi mapel sekarang hanya dipakai bila isinya persis yang dikirim dialog ini sebelumnya.
  const sendiri = Boolean(tertunda) && samaTeks(awal?.kode_mapel, tertunda.kode) && samaTeks(awal?.nama_mapel, tertunda.nama);
  const sebelum = petaKelas(awal);
  const utuh = new Set(dilepas
    .filter((k) => sebelum.get(String(k.id))?.versi === k.versi || (sendiri && tertunda.utuh.includes(String(k.id))))
    .map((k) => String(k.id)));
  await axiosInstance.put(denganVersi(`${JALUR}/${mapel.id}`, sendiri ? awal.versi : mapel.versi), badan, konfig);
  if (!dilepas.length) return { terhapus: 0, gagal: [] };
  let kini;
  try {
    kini = await bacaMapel(mapel.id);
  } catch {
    return {
      terhapus: 0,
      gagal: dilepas.map((k) => `${k.nama_kelas}: Data terbaru belum dapat dimuat. Coba simpan lagi.`),
      tertunda: { kode: badan.kode_mapel, nama: badan.nama_mapel, utuh: [...utuh] },
    };
  }
  const terbaru = petaKelas(kini);
  const segar = [];
  const berubah = [];
  dilepas.forEach((k) => {
    const o = terbaru.get(String(k.id));
    if (o && utuh.has(String(k.id)) && String(o.kelas_id) === String(k.kelas_id)) segar.push({ ...k, versi: o.versi });
    else berubah.push(`${k.nama_kelas}: ${PESAN_DATA_BERUBAH}`);
  });
  const hasil = await lepasKelas(mapel.id, segar, konfig);
  return {
    ...hasil, gagal: [...berubah, ...hasil.gagal], basi: hasil.basi || berubah.length > 0, versi: kini?.versi,
  };
}

export const rincianMapel = (id) => ({
  queryKey: ['mapelDetail', String(id), 'dialog'],
  queryFn: async () => {
    const data = (await axiosInstance.get(`${JALUR}/${id}/detail`)).data?.data;
    return Array.isArray(data) ? data : [];
  },
  refetchOnWindowFocus: false,
});
