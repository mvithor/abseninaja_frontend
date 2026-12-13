// SATU-SATUNYA tempat pemanggilan API tiga Laporan Kalender. `klien` adalah axiosInstance (di uji: tiruan).
// Kontrak: operasional.MD backend bagian 53. Batas laju 60 per menit dipakai bersama ketiga laporan: tanpa pengulangan
// otomatis dan tanpa muat ulang saat jendela difokuskan. Jawaban memuat nama guru dan murid: hanya di memori, tidak pernah
// ditulis ke penyimpanan peramban. Tidak pernah mengirim `sekolah_id`.

import {
  PESAN_LAYANAN_BELUM_TERSEDIA, adalahEndpointBelumAda, penyimpanKunciHasilTidakPasti, teksServerAman,
} from '../../utils/hasilTidakPasti.js';
import { detikTunggu } from '../kepala-sekolah/apiKepalaSekolah.js';
import { CAKUPAN, penyimpanTenggat } from '../kepala-sekolah/tenggat.js';
import { PERAN, susunPilihanSemester } from './aturanLaporanKalender.js';

export const PER_HALAMAN_MURID = 25;

export const OPSI_KUERI_LAPORAN_KALENDER = Object.freeze({
  retry: false,
  staleTime: 60_000,
  // Nama guru dan murid tidak lama tinggal di memori sesudah layar ditinggalkan.
  gcTime: 60_000,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  // Tanpa jaringan, permintaan tetap dicoba dan gagal dengan pesan, bukan diam menunggu.
  networkMode: 'always',
});

const AKAR = 'laporan-kalender';
export const kunciSemesterLaporan = (userId, peran) => [AKAR, userId, peran, 'semester'];
export const kunciTingkatLaporan = (userId) => [AKAR, userId, 'tingkat'];
export const kunciPekan = (userId, peran, p) => [AKAR, userId, peran, 'pekan', p.semesterId ?? null, p.tingkatId ?? null];
export const kunciRealisasi = (userId, peran, p) => [
  AKAR, userId, peran, 'realisasi', p.semesterId ?? null, p.dari ?? null, p.sampai ?? null,
];
export const kunciKehadiran = (userId, peran, p) => [
  AKAR, userId, peran, 'kehadiran', p.semesterId ?? null, p.rincian, p.kelasId ?? null, p.halaman ?? null,
];

export const PESAN_JARINGAN = 'Gagal terhubung ke server. Periksa koneksi internet lalu coba lagi.';
export const PESAN_SESI_BERAKHIR = 'Sesi berakhir. Masuk lagi untuk melanjutkan.';
export const PESAN_TANPA_AKSES = 'Akun ini tidak punya akses ke laporan ini.';
export const PESAN_TANPA_AKSES_GURU = `${PESAN_TANPA_AKSES} Guru dapat membukanya selama punya jadwal mengajar pada semester aktif.`;
export const PESAN_TIDAK_DITEMUKAN = 'Pilihan yang diminta tidak ditemukan. Pilih ulang semester, tingkat, atau kelas.';
export const PESAN_SIBUK = 'Layanan sedang sibuk. Coba lagi sebentar.';
export const PESAN_GAGAL = 'Laporan sementara tidak tersedia. Coba lagi.';
export const PESAN_DITOLAK = 'Laporan tidak dapat dibuat untuk pilihan ini.';
export const PESAN_BENTUK_ASING = 'Jawaban server tidak dikenali. Coba muat lagi.';
export const pesanBatasLaju = (detik) => `Terlalu banyak permintaan. Coba lagi dalam ${detik} detik.`;

const info = (jenis, pesan, lain = {}) => ({
  jenis, pesan, bisaCobaLagi: true, ...lain,
});

export function klasifikasiGalatLaporan(err, peran) {
  const status = err?.response?.status ?? null;
  const data = err?.response?.data;
  const dariServer = teksServerAman(data?.msg) ?? teksServerAman(data?.message);
  if (status === null) return info('jaringan', PESAN_JARINGAN);
  if (status === 401) return info('sesi_berakhir', PESAN_SESI_BERAKHIR, { bisaCobaLagi: false });
  if (status === 403) {
    return info('akses_ditolak', peran === 'guru' ? PESAN_TANPA_AKSES_GURU : PESAN_TANPA_AKSES, { bisaCobaLagi: false });
  }
  if (status === 404) {
    if (adalahEndpointBelumAda(err)) return info('belum_tersedia', PESAN_LAYANAN_BELUM_TERSEDIA, { bisaCobaLagi: false });
    return info('tidak_ditemukan', PESAN_TIDAK_DITEMUKAN, { bisaCobaLagi: false });
  }
  if (status === 429) {
    const tunggu = detikTunggu(err.response.headers);
    return info('batas_laju', pesanBatasLaju(tunggu), { tunggu });
  }
  if (status === 503) return info('sibuk', dariServer ?? PESAN_SIBUK);
  if (status >= 500) return info('galat_server', PESAN_GAGAL);
  return info('ditolak', dariServer ?? PESAN_DITOLAK, { bisaCobaLagi: false });
}

const bungkus = (keterangan) => Object.assign(new Error(keterangan.pesan), { pesanPengguna: keterangan.pesan, info: keterangan });
const dibatalkan = (err) => err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || err?.name === 'AbortError';

async function kirim(klien, peran, jalur, params, signal) {
  try {
    return (await klien.get(jalur, { params, ...(signal ? { signal } : {}) }))?.data;
  } catch (err) {
    if (dibatalkan(err)) throw err;
    throw bungkus(klasifikasiGalatLaporan(err, peran));
  }
}

/** Ketiga laporan: Retry-After yang masih berlaku menahan permintaan tanpa menyentuh server. */
async function ambil(klien, peran, jalur, params, signal) {
  const sisa = penyimpanTenggat.sisaDetik(CAKUPAN.laporanKalender);
  if (sisa > 0) throw bungkus(info('batas_laju', pesanBatasLaju(sisa), { tunggu: sisa }));
  const sesiKirim = penyimpanKunciHasilTidakPasti.sesi();
  try {
    return await kirim(klien, peran, jalur, params, signal);
  } catch (err) {
    if (err.info?.jenis === 'batas_laju') penyimpanTenggat.catat(CAKUPAN.laporanKalender, err.info.tunggu, sesiKirim);
    throw err;
  }
}

const adalahObjek = (n) => n !== null && typeof n === 'object' && !Array.isArray(n);

/** Bentuk bersama ketiga laporan: `peringatan` larik, `total` objek atau null, dan larik yang disebut. */
function periksa(badan, larik) {
  const sah = adalahObjek(badan) && Array.isArray(badan.peringatan) && (badan.total === null || adalahObjek(badan.total))
    && larik.every((k) => Array.isArray(badan[k]));
  if (!sah) throw bungkus(info('bentuk_asing', PESAN_BENTUK_ASING));
  return badan;
}

const tanpaKosong = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== ''));

export async function ambilPekanEfektif(klien, peran, { semesterId, tingkatId }, signal) {
  const badan = await ambil(klien, peran, `${PERAN[peran].dasar}/pekan-efektif`, tanpaKosong({
    semester_id: semesterId, tingkat_id: tingkatId,
  }), signal);
  return periksa(badan, ['pekan', 'bulan']);
}

export async function ambilRealisasi(klien, peran, { semesterId, dari, sampai }, signal) {
  const badan = await ambil(klien, peran, `${PERAN[peran].dasar}/realisasi-mengajar`, tanpaKosong({
    semester_id: semesterId, dari, sampai,
  }), signal);
  return periksa(badan, ['data']);
}

/** `kelasId`, `halaman` hanya dikirim pada rincian murid (server menolaknya pada rincian kelas). */
export async function ambilKehadiran(klien, peran, {
  semesterId, rincian, kelasId, halaman,
}, signal) {
  const murid = rincian === 'murid';
  const badan = await ambil(klien, peran, `${PERAN[peran].dasar}/kehadiran-semester`, tanpaKosong({
    semester_id: semesterId,
    rincian,
    ...(murid ? { kelas_id: kelasId, halaman, per_halaman: PER_HALAMAN_MURID } : {}),
  }), signal);
  periksa(badan, ['kelas']);
  if (murid && !Array.isArray(badan.murid?.data)) throw bungkus(info('bentuk_asing', PESAN_BENTUK_ASING));
  return badan;
}

export async function ambilDaftarSemester(klien, peran, signal) {
  // Daftar semester tidak termasuk jatah laporan, jadi tidak ditahan oleh batas laju laporan.
  const badan = await kirim(klien, peran, PERAN[peran].semester, {}, signal);
  if (!Array.isArray(badan?.data)) throw bungkus(info('bentuk_asing', PESAN_BENTUK_ASING));
  return susunPilihanSemester(badan.data);
}
