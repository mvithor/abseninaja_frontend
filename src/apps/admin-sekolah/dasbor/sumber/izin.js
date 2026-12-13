// Antrean izin: daftar perizinan murid dan pegawai (bidang F), keputusan, alasan tolak, dan C1 (urungkan).
import { teksServerAman } from '../../../../utils/hasilTidakPasti.js';
import { teksDiajukan } from '../aturan/waktu.js';

export const JENIS_IZIN = Object.freeze({
  murid: {
    daftar: '/api/v1/admin-sekolah/perizinan-siswa', kunci: 'perizinanSiswa', nama: 'nama_siswa', judul: 'Izin murid',
  },
  pegawai: {
    daftar: '/api/v1/admin-sekolah/perizinan-pegawai', kunci: 'perizinanPegawai', nama: 'nama_pegawai', judul: 'Izin pegawai',
  },
});

export const jalurIzin = (jenis, id) => `${JENIS_IZIN[jenis].daftar}/${encodeURIComponent(id)}`;

/** Pilihan alasan tolak. Desain tidak menyebut daftarnya; ubah di sini saja. */
export const ALASAN_LAINNYA = 'Lainnya';
export const ALASAN_TOLAK = Object.freeze(['Bukti belum lengkap', 'Tanggal tidak sesuai', 'Keterangan kurang jelas', ALASAN_LAINNYA]);
export const CATATAN_MAKS = 500;

/** `catatan` = isi `catatan_admin`. */
export function validasiTolak({ alasan, tulisan }) {
  const galat = {};
  const teks = String(tulisan ?? '').trim();
  if (!ALASAN_TOLAK.includes(alasan)) galat.alasan = 'Pilih satu alasan.';
  else if (alasan === ALASAN_LAINNYA) {
    if (!teks) galat.tulisan = 'Tulis alasannya.';
    else if (teks.length > CATATAN_MAKS) galat.tulisan = `Paling banyak ${CATATAN_MAKS} karakter.`;
  }
  const sah = Object.keys(galat).length === 0;
  return { sah, galat, catatan: sah ? (alasan === ALASAN_LAINNYA ? teks : alasan) : '' };
}

/** Daftar mentah menjadi butir antrean; hanya yang Menunggu. */
export function petakanIzin(jenis, baris) {
  const { nama } = JENIS_IZIN[jenis];
  return (Array.isArray(baris) ? baris : [])
    .filter((izin) => izin?.status === 'Menunggu')
    .map((izin) => ({
      kunci: `${jenis}:${izin.id}`,
      jenis,
      id: izin.id,
      nama: izin[nama] || '-',
      kelas: izin.kelas || '',
      jenisIzin: izin.jenis_izin || 'Izin',
      tanggalIzin: izin.tanggal_izin || '',
      diajukanPada: izin.diajukan_at ?? null,
      // Server lama belum mengirim `diajukan_at`; teks bawaannya dipakai apa adanya.
      diajukanTeks: izin.diajukan || izin.createdAt || '',
      asli: izin,
    }));
}

export function keteranganIzin(butir, zona, sekarang) {
  const siapa = butir.jenis === 'murid' ? butir.kelas : 'Pegawai';
  const kapan = teksDiajukan(butir.diajukanPada, zona, sekarang) || butir.diajukanTeks;
  return [siapa, `${butir.jenisIzin} ${butir.tanggalIzin}`.trim(), kapan && `diajukan ${kapan}`].filter(Boolean).join(' · ');
}

/** Yang paling baru diajukan di atas; tanpa waktu, urutan server dipertahankan (murid lalu pegawai). */
export function urutkanIzin(butir) {
  const waktu = (b) => (b.diajukanPada ? Date.parse(b.diajukanPada) || 0 : 0);
  return [...butir].sort((a, b) => waktu(b) - waktu(a));
}

/**
 * C1: "Urungkan" hanya ada bila jawaban PUT memuat `urungkan: { token, sampai }`. Kedaluwarsanya diputuskan server
 * (jam perangkat tidak dipercaya).
 */
export function bacaUrungkan(badan) {
  const urungkan = badan?.data?.urungkan ?? badan?.urungkan;
  if (typeof urungkan?.token !== 'string' || !urungkan.token) return null;
  if (Number.isNaN(Date.parse(urungkan.sampai))) return null;
  return { token: urungkan.token, sampai: urungkan.sampai };
}

const PESAN_URUNGKAN = Object.freeze({
  WAKTU_URUNGKAN_HABIS: 'Waktu untuk mengurungkan sudah habis.',
  KEPUTUSAN_SUDAH_BERUBAH: 'Keputusan ini sudah diubah dari tempat lain. Periksa daftar izin.',
  SEMESTER_TERKUNCI: 'Semester sudah terkunci, jadi keputusan tidak bisa diurungkan.',
});

export function pesanGalatUrungkan(galat) {
  const respons = galat?.response;
  if (!respons || respons.status >= 500) return 'Hasilnya belum dapat dipastikan. Periksa status izin pada daftar.';
  const { status, data } = respons;
  if (PESAN_URUNGKAN[data?.kode]) return PESAN_URUNGKAN[data.kode];
  if (status === 429) return 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.';
  if (status === 404) return 'Keputusan ini tidak bisa diurungkan.';
  if (status === 409) return teksServerAman(data?.msg) ?? 'Keputusan ini sudah berubah. Periksa daftar izin.';
  return teksServerAman(data?.msg) ?? 'Keputusan belum dapat diurungkan.';
}
