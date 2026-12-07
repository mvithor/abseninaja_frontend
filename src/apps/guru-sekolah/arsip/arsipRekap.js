// Aturan murni Arsip rekap guru (kontrak backend 32.4), tanpa impor store atau env.
import {
  adalahEndpointBelumAda, PESAN_LAYANAN_BELUM_TERSEDIA, teksServerAman,
} from '../../../utils/hasilTidakPasti.js';

export const URL_ARSIP_REKAP = '/api/v1/guru/arsip/rekap';

export const JENIS_REKAP = Object.freeze([
  { kunci: 'jurnal', label: 'Jurnal' },
  { kunci: 'absensi', label: 'Absensi' },
  { kunci: 'nilai', label: 'Nilai' },
]);

export const labelSemesterRekap = (semester) => (semester === 'genap' ? 'Genap' : 'Ganjil');

/** Kelompok per semester dengan urutan server dipertahankan. */
export function kelompokPerSemester(offering) {
  const kelompok = new Map();
  (offering ?? []).forEach((butir) => {
    const id = butir.semester_ajaran_id;
    if (!kelompok.has(id)) {
      kelompok.set(id, { id, judul: `Semester ${labelSemesterRekap(butir.semester)}`, offering: [] });
    }
    kelompok.get(id).offering.push(butir);
  });
  return [...kelompok.values()];
}

/** @returns {{ jenis: 'ditolak'|'tahun'|'umum', pesan: string }} */
export function galatDaftarRekap(error) {
  const status = error?.response?.status;
  const dariServer = teksServerAman(error?.response?.data?.message) || teksServerAman(error?.response?.data?.msg);
  if (status === 403) return { jenis: 'ditolak', pesan: dariServer || 'Akses ke Arsip ditolak.' };
  if (adalahEndpointBelumAda(error)) return { jenis: 'umum', pesan: PESAN_LAYANAN_BELUM_TERSEDIA };
  if (status === 404) return { jenis: 'tahun', pesan: 'Tahun ajaran itu tidak tersedia di Arsip.' };
  if (!error?.response) {
    return { jenis: 'umum', pesan: 'Gagal terhubung ke server. Periksa koneksi internet lalu coba lagi.' };
  }
  return { jenis: 'umum', pesan: dariServer || 'Daftar rekap gagal dimuat.' };
}
