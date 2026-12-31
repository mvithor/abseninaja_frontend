// SATU-SATUNYA tempat pemanggilan API Laporan Bulanan kepala sekolah. `klien` adalah axiosInstance (di uji: tiruan).
// Kontrak: operasional.MD backend bagian 50. Server membatasi 6 permintaan per menit per akun, dipakai bersama ringkasan
// dan PDF: karena itu tidak ada pengulangan otomatis dan tidak ada muat ulang saat jendela difokuskan.
//
// Privasi: ringkasan yang disimpan di cache hanya angka (lihat `susunRingkasan`). PDF hanya lewat di memori sampai
// disimpan peramban sebagai unduhan; tidak ditulis ke penyimpanan peramban. Tidak pernah mengirim `sekolah_id`.

import { PESAN_LAYANAN_BELUM_TERSEDIA, penyimpanKunciHasilTidakPasti, teksServerAman } from '../../utils/hasilTidakPasti.js';
import {
  adalahGalatDibatalkan, ambilBlobBerkas, picuUnduhBlob,
} from '../../utils/unduhBerkas.js';
import {
  DASAR, PESAN_BENTUK_ASING, PESAN_SESI_BERAKHIR, PESAN_TANPA_AKSES, detikTunggu,
} from './apiKepalaSekolah.js';
import { CAKUPAN, penyimpanTenggat } from './tenggat.js';
import {
  namaBerkasLaporan, paramLampiran, susunDaftarBulan, susunRingkasan, susunRingkasanTahun,
} from './aturanLaporanBulanan.js';

export const JALUR_LAPORAN = Object.freeze({
  lihat: `${DASAR}/laporan-bulanan`,
  pdf: `${DASAR}/laporan-bulanan/pdf`,
  daftarBulan: `${DASAR}/laporan-bulanan/bulan`,
  ringkasanTahun: `${DASAR}/laporan-bulanan/ringkasan`,
});

export const kunciLaporanBulanan = (userId, bulan) => ['kepala-sekolah', userId, 'laporan-bulanan', bulan];
export const kunciDaftarBulan = (userId) => ['kepala-sekolah', userId, 'laporan-bulanan', 'daftar-bulan'];
export const kunciRingkasanTahun = (userId, tahun) => ['kepala-sekolah', userId, 'laporan-bulanan', 'ringkasan-tahun', tahun];

export const jalurPdfLaporan = (bulan, lampiran) => (
  `${JALUR_LAPORAN.pdf}?bulan=${encodeURIComponent(bulan)}&lampiran=${paramLampiran(lampiran)}`
);

export const OPSI_KUERI_LAPORAN = Object.freeze({
  retry: false,
  staleTime: 120_000,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  // Tanpa jaringan, permintaan tetap dicoba dan gagal dengan pesan, bukan diam menunggu.
  networkMode: 'always',
});

export const PESAN_JARINGAN = 'Gagal terhubung ke server. Periksa koneksi internet lalu coba lagi.';
export const PESAN_WAKTU_HABIS = 'Server terlalu lama menjawab. Coba lagi.';
export const PESAN_BUKTI_GAGAL = 'Laporan belum dapat diterbitkan. Coba lagi.';
export const PESAN_SEMESTER = 'Belum ada semester untuk bulan ini. Minta admin sekolah mengisi tanggal semester.';
export const PESAN_SEDANG_DIBUAT = 'Laporan sekolah ini sedang dibuat. Coba lagi sebentar.';
export const PESAN_SIBUK_LAPORAN = 'Layanan sedang sibuk. Coba lagi sebentar.';
export const PESAN_LAPORAN_GAGAL = 'Laporan sementara tidak tersedia. Coba lagi.';
export const PESAN_PILIHAN_DITOLAK = 'Laporan tidak dapat dibuat untuk pilihan ini.';
export const pesanBatasLaju = (detik) => `Terlalu banyak permintaan. Coba lagi dalam ${detik} detik.`;

const info = (jenis, pesan, lain = {}) => ({
  jenis, pesan, bisaCobaLagi: true, tanpaAkses: false, ...lain,
});

/** Keterangan layar dari status dan kode server. `tunggu` (detik) hanya untuk batas laju. */
function klasifikasi({
  status, kode, dariServer, tunggu, waktuHabis,
}) {
  if (status === null) return waktuHabis ? info('jaringan', PESAN_WAKTU_HABIS) : info('jaringan', PESAN_JARINGAN);
  if (status === 401) return info('sesi_berakhir', PESAN_SESI_BERAKHIR, { bisaCobaLagi: false });
  if (status === 403) return info('akses_ditolak', PESAN_TANPA_AKSES, { bisaCobaLagi: false, tanpaAkses: true });
  if (status === 409) return info('tanpa_semester', PESAN_SEMESTER, { bisaCobaLagi: false });
  if (status === 429) {
    if (kode === 'LAPORAN_SEDANG_DIBUAT') return info('sedang_dibuat', PESAN_SEDANG_DIBUAT);
    return info('batas_laju', pesanBatasLaju(tunggu), { tunggu });
  }
  if (status === 503 && kode === 'BUKTI_GAGAL') return info('bukti_gagal', PESAN_BUKTI_GAGAL);
  if (status === 503) return info('sibuk', dariServer ?? PESAN_SIBUK_LAPORAN);
  if (status >= 500) return info('galat_server', PESAN_LAPORAN_GAGAL);
  return info('ditolak', dariServer ?? PESAN_PILIHAN_DITOLAK, { bisaCobaLagi: false });
}

const bungkus = (keterangan) => Object.assign(new Error(keterangan.pesan), { pesanPengguna: keterangan.pesan, info: keterangan });

/** Unduhan PDF memakai `responseType: 'blob'`, jadi badan JSON galatnya tiba sebagai Blob. Bukan JSON: null. */
async function bacaBadanGalat(data) {
  if (typeof data?.text !== 'function') return data;
  try {
    return JSON.parse(await data.text());
  } catch {
    return null;
  }
}

/** Membaca galat HTTP; `data` adalah badan yang sudah berupa objek. */
function bacaGalat(err, data) {
  const status = err?.response?.status ?? null;
  // Hanya penangan 404 umum backend lama; 404 berkode atau berbadan lain adalah galat biasa.
  if (status === 404 && data?.error === 'Endpoint not found' && !data.kode) {
    return info('belum_tersedia', PESAN_LAYANAN_BELUM_TERSEDIA, { bisaCobaLagi: false });
  }
  return klasifikasi({
    status,
    kode: data?.kode,
    dariServer: teksServerAman(data?.msg) ?? teksServerAman(data?.message),
    waktuHabis: err?.code === 'ECONNABORTED' || err?.code === 'ETIMEDOUT',
    tunggu: status === 429 ? detikTunggu(err.response.headers) : null,
  });
}

/** Permintaan ditahan selama Retry-After dari batas laju laporan masih berlaku (tidak menyentuh server). */
function tahanBilaDibatasi() {
  const sisa = penyimpanTenggat.sisaDetik(CAKUPAN.laporanBulanan);
  if (sisa > 0) throw bungkus(info('batas_laju', pesanBatasLaju(sisa), { tunggu: sisa }));
}

function galatDariServer(keterangan, sesiKirim) {
  if (keterangan.jenis === 'batas_laju') penyimpanTenggat.catat(CAKUPAN.laporanBulanan, keterangan.tunggu, sesiKirim);
  return bungkus(keterangan);
}

/** GET /laporan-bulanan?bulan=: hanya ringkasan angka yang dikembalikan. */
export async function ambilLaporanBulanan(klien, bulan, signal) {
  tahanBilaDibatasi();
  const sesiKirim = penyimpanKunciHasilTidakPasti.sesi();
  let respons;
  try {
    respons = await klien.get(JALUR_LAPORAN.lihat, { params: { bulan }, ...(signal ? { signal } : {}) });
  } catch (err) {
    if (adalahGalatDibatalkan(err)) throw err;
    throw galatDariServer(bacaGalat(err, err?.response?.data), sesiKirim);
  }
  const ringkasan = susunRingkasan(respons?.data);
  if (!ringkasan) throw bungkus(info('bentuk_asing', PESAN_BENTUK_ASING));
  return ringkasan;
}

/**
 * GET /laporan-bulanan/bulan dan /laporan-bulanan/ringkasan?tahun=: pemilih bulan. Keduanya punya pagar laju sendiri di server,
 * jadi tidak memakai dan tidak mengunci jatah 6 per menit milik ringkasan dan PDF.
 */
async function ambilPemilih(klien, jalur, params, signal) {
  let respons;
  try {
    respons = await klien.get(jalur, { ...(params ? { params } : {}), ...(signal ? { signal } : {}) });
  } catch (err) {
    if (adalahGalatDibatalkan(err)) throw err;
    throw bungkus(bacaGalat(err, err?.response?.data));
  }
  return respons?.data;
}

export async function ambilDaftarBulan(klien, signal) {
  const daftar = susunDaftarBulan(await ambilPemilih(klien, JALUR_LAPORAN.daftarBulan, null, signal));
  if (!daftar) throw bungkus(info('bentuk_asing', PESAN_BENTUK_ASING));
  return daftar;
}

export async function ambilRingkasanTahun(klien, tahun, signal) {
  const ringkasan = susunRingkasanTahun(await ambilPemilih(klien, JALUR_LAPORAN.ringkasanTahun, { tahun }, signal));
  if (!ringkasan) throw bungkus(info('bentuk_asing', PESAN_BENTUK_ASING));
  return ringkasan;
}

/**
 * GET PDF lalu simpan sebagai unduhan. Hasil `{ dibatalkan: true }` bila dibatalkan atau sesi masuk berganti selagi
 * menunggu: berkas berisi nama tidak disimpan untuk layar yang sudah ditinggalkan.
 */
export async function unduhLaporanBulanan(klien, { bulan, lampiran, namaBerkas }, { signal, opsiSimpan } = {}) {
  tahanBilaDibatasi();
  const sesiKirim = penyimpanKunciHasilTidakPasti.sesi();
  let hasil;
  try {
    hasil = await ambilBlobBerkas(
      { unduh: jalurPdfLaporan(bulan, lampiran), nama: namaBerkas || namaBerkasLaporan(bulan), tipe: 'application/pdf' },
      { klien, signal },
    );
  } catch (err) {
    if (signal?.aborted || adalahGalatDibatalkan(err)) return { dibatalkan: true };
    throw galatDariServer(bacaGalat(err, await bacaBadanGalat(err?.response?.data)), sesiKirim);
  }
  if (signal?.aborted || penyimpanKunciHasilTidakPasti.sesi() !== sesiKirim) return { dibatalkan: true };
  return { dibatalkan: false, nama: picuUnduhBlob(hasil.blob, hasil.nama, opsiSimpan) };
}
