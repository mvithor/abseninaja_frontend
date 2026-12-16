// Galat rute bagian 71 menjadi satu bentuk untuk layar. Pesan penolakan server ditampilkan apa adanya (kata "siswa"
// disamakan menjadi "murid"); layar tidak menghitung ulang aturan.
import { adalahEndpointBelumAda, teksServerAman } from '../../../utils/hasilTidakPasti.js';

const DETIK_BAWAAN = 5;
const PESAN = {
  jaringan: 'Koneksi terputus atau server tidak menjawab. Isian masih ada di layar; periksa koneksi lalu coba lagi.',
  server: 'Server sedang bermasalah. Isian masih ada di layar; coba lagi sebentar.',
  akses: 'Akun ini tidak memiliki akses ke fitur ini.',
  roster: 'Daftar murid berubah. Periksa pilihan, lalu simpan lagi.',
  umum: 'Permintaan ditolak server.',
};

export function uraiGalat(galat) {
  const respons = galat?.response;
  if (!respons) return { jenis: 'jaringan', pesan: PESAN.jaringan };
  const { status } = respons;
  const data = respons.data && typeof respons.data === 'object' ? respons.data : {};
  const kode = data.kode ?? null;
  const dariServer = teksServerAman(data.message ?? data.msg)?.replace(/\bsiswa\b/gi, 'murid');
  const hasil = (jenis, pesan = dariServer ?? PESAN.umum, lain = {}) => ({ jenis, kode, pesan, ...lain });

  if (status >= 500) return hasil('server', PESAN.server);
  if (status === 429) {
    const detik = Number(respons.headers?.['retry-after']);
    return hasil('sibuk', dariServer ?? 'Server sedang sibuk. Belum ada yang tersimpan.', { detik: detik > 0 ? Math.min(detik, 60) : DETIK_BAWAAN });
  }
  if (status === 409) {
    if (kode === 'ABSENSI_SUDAH_BERBEDA') return hasil('sudah_diisi');
    if (kode === 'BLOK_BERUBAH') return hasil('blok');
    if (kode === 'SISWA_TIDAK_AKTIF') return hasil('roster_berubah', PESAN.roster);
    if (!kode && /jurnal .*sudah diisi/i.test(dariServer ?? '')) return hasil('jurnal_ada');
    return hasil('ditolak');
  }
  if (status === 404) {
    if (adalahEndpointBelumAda(galat)) return hasil('belum_ada', 'Pengisian absensi dilakukan lewat aplikasi ponsel.');
    return hasil(kode === 'TP_TIDAK_DITEMUKAN' ? 'pilihan' : 'ditolak');
  }
  if (status === 403) return hasil('akses', PESAN.akses);
  if (kode === 'PILIHAN_JURNAL_TIDAK_SAH') return hasil('pilihan');
  if (kode === 'STATUS_KEHADIRAN_TIDAK_VALID') return hasil('status');
  return hasil('ditolak');
}
