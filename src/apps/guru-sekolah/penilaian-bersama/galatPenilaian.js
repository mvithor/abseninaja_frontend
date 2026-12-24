// Galat rute Tugas, Penilaian, dan Nilai menjadi satu bentuk untuk layar (kontrak bagian 9). Pesan server ditampilkan
// apa adanya (`msg` lalu `message`, kata "siswa" disamakan menjadi "murid"); layar bercabang menurut `kode`. Pesan yang
// memakai kata ganti orang kedua (pesan 403 aplikasi ponsel) diganti teks web.
import { adalahEndpointBelumAda, teksServerAman } from '../../../utils/hasilTidakPasti.js';

const DETIK_BAWAAN = 5;
export const PESAN_GALAT = Object.freeze({
  jaringan: 'Koneksi terputus atau server tidak menjawab. Isian masih ada di layar; periksa koneksi lalu coba lagi.',
  server: 'Server sedang bermasalah dan hasilnya belum pasti. Isian masih ada di layar; coba lagi sebentar.',
  akses: 'Akun ini tidak memiliki akses ke data ini.',
  belumAda: 'Fitur ini belum tersedia di server ini. Gunakan aplikasi ponsel.',
  sibuk: 'Terlalu banyak permintaan. Belum ada yang tersimpan.',
  umum: 'Permintaan ditolak server.',
});

/**
 * @returns {{ jenis: string, kode: string|null, pesan: string, detik?: number, konflik?: Array, jumlah?: number }}
 * `jenis`: jaringan | server (keduanya hasil belum pasti), sibuk, berbeda, manual, belum_ada, hilang, akses, ditolak.
 */
export function uraiGalatNilai(galat) {
  const respons = galat?.response;
  if (!respons) return { jenis: 'jaringan', kode: null, pesan: PESAN_GALAT.jaringan };
  const { status } = respons;
  const data = respons.data && typeof respons.data === 'object' ? respons.data : {};
  const kode = data.kode ?? null;
  const teks = teksServerAman(data.msg ?? data.message)?.replace(/\bsiswa\b/gi, 'murid');
  const dariServer = teks && !/\banda\b/i.test(teks) ? teks : undefined;
  const hasil = (jenis, pesan = dariServer ?? PESAN_GALAT.umum, lain = {}) => ({ jenis, kode, pesan, ...lain });

  if (status >= 500) return hasil('server', PESAN_GALAT.server);
  if (status === 429) {
    const detik = Number(respons.headers?.['retry-after']);
    return hasil('sibuk', dariServer ?? PESAN_GALAT.sibuk, { detik: detik > 0 ? Math.min(detik, 60) : DETIK_BAWAAN });
  }
  if (status === 409 && kode === 'NILAI_BERBEDA') return hasil('berbeda', undefined, { konflik: data.konflik ?? [] });
  if (status === 409 && kode === 'NILAI_MANUAL_ADA') return hasil('manual', undefined, { jumlah: Number(data.jumlah) || 0 });
  if (status === 404) {
    if (adalahEndpointBelumAda(galat)) return hasil('belum_ada', PESAN_GALAT.belumAda);
    return hasil('hilang', dariServer ?? 'Data tidak ditemukan atau tidak lagi dapat diakses.');
  }
  if (status === 403) return hasil('akses', dariServer ?? PESAN_GALAT.akses);
  return hasil('ditolak');
}

/** Galat yang tidak berubah bila diulang tidak diulang otomatis; 5xx dan jaringan paling banyak dua kali. */
export const ulangiMuat = (gagal, galat) => !(galat?.response?.status >= 400 && galat.response.status < 500) && gagal < 2;

/** Akses dicabut atau datanya hilang: data murid yang sudah dimuat harus dilepas, bukan hanya diberi peringatan. */
export const aksesHilang = (galat) => Boolean(galat) && ['akses', 'hilang'].includes(uraiGalatNilai(galat).jenis);
