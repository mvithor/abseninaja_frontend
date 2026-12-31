// SATU-SATUNYA tempat pemanggilan API dashboard kepala sekolah (DK-A). `klien` adalah axiosInstance (di uji: tiruan).
// Kontrak: operasional.MD backend bagian 39. Tidak ada panggilan per baris, per kelas, atau per murid kecuali
// riwayat tindak lanjut satu murid yang dibuka eksplisit.
//
// Privasi: data murid hanya hidup di memori cache TanStack (dibersihkan saat sesi berakhir) dan layar. Tidak ada yang
// ditulis ke penyimpanan peramban, URL, atau konsol.

import {
  buatGalatTanpaKirim, klasifikasiHasilTidakPasti, penyimpanKunciHasilTidakPasti, teksServerAman,
} from '../../utils/hasilTidakPasti.js';
import { HALAMAN_MAKS, LIMIT_PERHATIAN, paramPerhatian } from './aturanKepalaSekolah.js';
import {
  CAKUPAN, JEDA_BAWAAN_DETIK, detikDariRetryAfter, penyimpanTenggat,
} from './tenggat.js';

export { JEDA_BAWAAN_DETIK };

export const DASAR = '/api/v1/kepala-sekolah';
export const JALUR = Object.freeze({
  ringkasan: `${DASAR}/ringkasan`,
  tren: `${DASAR}/murid/kehadiran/tren`,
  perKelas: `${DASAR}/murid/kehadiran/per-kelas`,
  perhatian: `${DASAR}/murid/perlu-perhatian`,
  pmb: `${DASAR}/pmb/ringkasan`,
  bantuan: `${DASAR}/bantuan`,
  perhatianRingkasan: `${DASAR}/murid/perlu-perhatian/ringkasan`,
  rincianMurid: (siswaId) => `${DASAR}/murid/perlu-perhatian/${encodeURIComponent(siswaId)}/rincian`,
  tindakLanjut: (siswaId) => `${DASAR}/murid/${encodeURIComponent(siswaId)}/tindak-lanjut`,
});

// ---------------------------------------------------------------------------------------------
// Kunci kueri: selalu memuat id pengguna dan semua parameter. Kunci berbeda untuk fungsi pengambil berbeda.
// ---------------------------------------------------------------------------------------------

const AKAR = 'kepala-sekolah';
/** Awalan semua kunci milik satu pengguna. */
export const kunciKepsek = (userId) => [AKAR, userId];
export const kunciRingkasan = (userId) => [AKAR, userId, 'ringkasan'];
export const kunciTren = (userId, hari) => [AKAR, userId, 'tren', hari];
export const kunciPerKelas = (userId, tanggal) => [AKAR, userId, 'per-kelas', tanggal ?? 'hari-ini'];
export const kunciPmb = (userId) => [AKAR, userId, 'pmb'];
export const kunciBantuan = (userId) => [AKAR, userId, 'bantuan'];
/** Awalan semua hitungan perlu perhatian (tanpa nama); disegarkan sesudah tindak lanjut disimpan. */
export const kunciSemuaHitungan = (userId) => [AKAR, userId, 'hitungan-perhatian'];
export const kunciHitunganPerhatian = (userId, rentang) => [AKAR, userId, 'hitungan-perhatian', rentang?.dari ?? null, rentang?.sampai ?? null];
/** Awalan semua daftar perlu perhatian milik pengguna (untuk invalidasi terarah). */
export const kunciDaftarPerhatian = (userId) => [AKAR, userId, 'perlu-perhatian'];
export function kunciPerhatian(userId, masukan) {
  const p = paramPerhatian(masukan);
  return [AKAR, userId, 'perlu-perhatian', p.jenis, p.dari ?? null, p.sampai ?? null, p.limit, p.halaman];
}
/**
 * Kunci yang memuat NAMA murid: daftar perlu perhatian dan riwayat tindak lanjut; ringkasan, tren, dan per kelas berisi
 * hitungan. Rincian Sesi Mengajar juga memuat nama, tetapi dibuang oleh halamannya sendiri
 * (sesi/useBuangRincianSesiSaatLepas.js). `userId` undefined berlaku untuk semua id.
 */
export const adalahKunciDaftarBernama = (kunci, userId) => (
  Array.isArray(kunci) && kunci[0] === AKAR && (kunci[2] === 'perlu-perhatian' || kunci[2] === 'riwayat')
  && (userId === undefined || kunci[1] === userId)
);
/**
 * Rincian satu murid (panel "Lihat"): memuat nama, jadi kunci ini berada di bawah awalan daftar perlu perhatian. Dibuang saat layar
 * dilepas (`adalahKunciDaftarBernama`) dan ikut tersegarkan bila tindak lanjut disimpan.
 */
export const kunciRincianMurid = (userId, siswaId, rentang) => (
  [AKAR, userId, 'perlu-perhatian', 'rincian', siswaId, rentang?.dari ?? null, rentang?.sampai ?? null]
);
/** Awalan semua halaman riwayat satu murid. */
export const kunciRiwayatMurid = (userId, siswaId) => [AKAR, userId, 'riwayat', siswaId];
export const kunciRiwayat = (userId, siswaId, halaman = 1) => [AKAR, userId, 'riwayat', siswaId, halaman];

// ---------------------------------------------------------------------------------------------
// Galat
// ---------------------------------------------------------------------------------------------

export const PESAN_MUAT_GAGAL = 'Data belum dapat dimuat. Periksa koneksi lalu coba lagi.';
export const PESAN_BENTUK_ASING = 'Jawaban server tidak dikenali. Coba muat lagi.';
export const PESAN_TANPA_AKSES = 'Akun ini tidak punya akses ke data tersebut.';
export const PESAN_SESI_BERAKHIR = 'Sesi berakhir. Masuk lagi untuk melanjutkan.';
export const PESAN_SIBUK = 'Sistem sibuk, coba lagi sebentar.';
export const PESAN_TERLALU_BANYAK = 'Terlalu banyak permintaan. Coba lagi sebentar.';
export const PESAN_AUDIT_TIDAK_TERSEDIA = 'Audit akses sementara tidak tersedia.';
export const PESAN_COBA_LAGI_NANTI = 'Coba lagi nanti.';
export const PESAN_SIMPAN_GAGAL = 'Tindak lanjut belum dapat disimpan. Periksa isian lalu coba lagi.';
export const PESAN_HASIL_TIDAK_PASTI = (
  'Koneksi terputus atau server tidak menjawab dengan pasti, jadi tindak lanjut mungkin sudah tersimpan. '
  + 'Muat ulang riwayat lalu periksa.'
);


const KODE_SIBUK = 'DASHBOARD_SIBUK';
const KODE_AUDIT = 'AUDIT_DASHBOARD_TIDAK_TERSEDIA';

const pesanServer = (data) => teksServerAman(data?.msg) ?? teksServerAman(data?.message);

function bacaHeader(headers, nama) {
  if (!headers) return null;
  if (typeof headers.get === 'function') {
    const nilai = headers.get(nama);
    if (nilai !== undefined && nilai !== null) return nilai;
  }
  const kunci = Object.keys(headers).find((k) => k.toLowerCase() === nama);
  return kunci ? headers[kunci] : null;
}

/**
 * Detik tunggu dari header `Retry-After` (detik ATAU tanggal HTTP). Tidak terbaca: bawaan 2 detik. Nilai besar tidak
 * dipotong (90 detik tetap 90); hanya dibatasi satu jam.
 */
export function detikTunggu(headers, sekarang = Date.now(), bawaan = JEDA_BAWAAN_DETIK) {
  return detikDariRetryAfter(bacaHeader(headers, 'retry-after'), sekarang, bawaan);
}

/**
 * Membaca galat HTTP menjadi keterangan layar. Pesan dari server dipakai bila aman (bukan teks bawaan bahasa Inggris);
 * selain itu teks baku. `tunggu` (detik) terisi untuk 429 dan `DASHBOARD_SIBUK`.
 */
export function bacaGalat(err) {
  const respons = err?.response;
  const status = typeof respons?.status === 'number' ? respons.status : null;
  const data = respons?.data && typeof respons.data === 'object' ? respons.data : null;
  const kode = typeof data?.kode === 'string' ? data.kode : null;
  const dariServer = pesanServer(data);
  const info = {
    status, kode, tunggu: null, sibuk: false, auditTidakTersedia: false, tanpaAkses: false,
    bisaUlangOtomatis: false, pesan: PESAN_MUAT_GAGAL,
  };

  if (err?.tanpaKirim === true) {
    // Tidak pernah dikirim; `tenggat` (detik) terisi bila ditahan oleh Retry-After yang masih berlaku.
    const tenggat = Number.isFinite(err.tenggat) && err.tenggat > 0 ? err.tenggat : null;
    return { ...info, tunggu: tenggat, bisaUlangOtomatis: tenggat !== null, pesan: err.message || PESAN_MUAT_GAGAL };
  }
  if (status === null) return { ...info, bisaUlangOtomatis: true };
  if (status === 401) return { ...info, pesan: PESAN_SESI_BERAKHIR };
  if (status === 403) return { ...info, tanpaAkses: true, pesan: PESAN_TANPA_AKSES };
  if (status === 429) {
    return {
      ...info, bisaUlangOtomatis: true, tunggu: detikTunggu(respons.headers), pesan: dariServer ?? PESAN_TERLALU_BANYAK,
    };
  }
  if (status === 503 && kode === KODE_SIBUK) {
    return {
      ...info, sibuk: true, tunggu: detikTunggu(respons.headers), pesan: dariServer ?? PESAN_SIBUK,
    };
  }
  if (status === 503 && kode === KODE_AUDIT) {
    return {
      ...info, auditTidakTersedia: true, pesan: `${dariServer ?? PESAN_AUDIT_TIDAK_TERSEDIA} ${PESAN_COBA_LAGI_NANTI}`,
    };
  }
  if (status >= 500) return { ...info, bisaUlangOtomatis: true, pesan: dariServer ?? PESAN_MUAT_GAGAL };
  return { ...info, pesan: dariServer ?? PESAN_MUAT_GAGAL };
}

/** Galat untuk kueri: pesan siap tampil di `pesanPengguna`, keterangan lengkap di `info`. */
function galatKueri(err) {
  const info = bacaGalat(err);
  return Object.assign(new Error(info.pesan), { pesanPengguna: info.pesan, info });
}

/**
 * Mencatat tenggat dari galat: 429 berlaku untuk semua permintaan; DASHBOARD_SIBUK dicatat ke `cakupanSibuk` (bawaan: penulisan
 * tindak lanjut; bacaan berat memberi cakupan bacaannya sendiri, dan `null` berarti tidak dicatat).
 * `sesiKirim` adalah nomor sesi saat permintaan dikirim; jawaban dari sesi yang sudah berganti tidak mencatat apa pun.
 */
function catatTenggat(err, sesiKirim, cakupanSibuk = CAKUPAN.tulis) {
  const info = bacaGalat(err);
  if (info.status === 429 && info.tunggu) penyimpanTenggat.catat(CAKUPAN.semua, info.tunggu, sesiKirim);
  if (info.sibuk && info.tunggu && cakupanSibuk) penyimpanTenggat.catat(cakupanSibuk, info.tunggu, sesiKirim);
  return info;
}

/** Galat kueri untuk permintaan yang ditahan karena Retry-After masih berlaku (tidak menyentuh server). */
function galatTenggatKueri(sisa) {
  const pesan = `${PESAN_TERLALU_BANYAK} Coba lagi dalam ${sisa} detik.`;
  const info = { ...bacaGalat({ response: { status: 429 } }), tunggu: sisa, pesan };
  return Object.assign(new Error(pesan), { pesanPengguna: pesan, info });
}

const galatBentuk = () => {
  const info = { ...bacaGalat({ response: { status: 200 } }), pesan: PESAN_BENTUK_ASING, bisaUlangOtomatis: false };
  return Object.assign(new Error(PESAN_BENTUK_ASING), { pesanPengguna: PESAN_BENTUK_ASING, info });
};

/** Pesan galat kueri untuk layar; kosong bila kueri tidak galat. */
export const pesanGalatKueri = (kueri) => (kueri?.isError ? (kueri.error?.pesanPengguna ?? PESAN_MUAT_GAGAL) : '');

/**
 * Jeda terpanjang yang boleh dijadwalkan sebagai ulang otomatis (detik). Pencatat waktu ulang TanStack tidak ikut
 * dibatalkan saat kueri dilepas, jadi jeda panjang (mis. Retry-After 90 detik) TIDAK dijadwalkan; tenggatnya tetap
 * berlaku di penyimpan tenggat dan pengguna memakai "Coba lagi" sesudahnya.
 */
export const JEDA_OTOMATIS_MAKS_DETIK = 5;

/** `retry` kueri: hanya putus jaringan, 429, dan 5xx (kecuali audit) diulang, paling banyak dua kali dan hanya jeda pendek. */
export const ulangiMuat = (jumlahGagal, galat) => (
  Boolean(galat?.info?.bisaUlangOtomatis)
  && jumlahGagal < 2
  && !((galat.info.tunggu ?? 0) > JEDA_OTOMATIS_MAKS_DETIK)
);

/** `retryDelay` kueri: hormati `Retry-After` bila ada, selain itu jeda naik 1 dan 2 detik. */
export const jedaUlang = (jumlahGagal, galat) => (
  galat?.info?.tunggu ? galat.info.tunggu * 1000 : Math.min(4000, 1000 * 2 ** jumlahGagal)
);

/** Opsi dasar kueri dashboard: ulang terbatas dan tidak memuat ulang saat jendela difokuskan. */
export const OPSI_KUERI = Object.freeze({
  retry: ulangiMuat,
  retryDelay: jedaUlang,
  staleTime: 30_000,
  refetchOnWindowFocus: false,
});
/** Daftar dan riwayat memuat nama murid: cache dilepas cepat sesudah layar ditinggalkan. */
export const OPSI_KUERI_NAMA = Object.freeze({ ...OPSI_KUERI, gcTime: 60_000 });

// ---------------------------------------------------------------------------------------------
// Pemanggilan
// ---------------------------------------------------------------------------------------------

const adalahObjekBiasa = (nilai) => nilai !== null && typeof nilai === 'object' && !Array.isArray(nilai);

/** Konfigurasi GET: parameter dan `signal` pembatal (dari TanStack) hanya bila ada. */
const konfigGet = (params, signal) => (params || signal ? { ...(params ? { params } : {}), ...(signal ? { signal } : {}) } : undefined);

async function ambil(klien, jalur, params, { bentuk, signal, cakupanSibuk = null }) {
  // Jalur otomatis (ulang kueri) dan manual (refetch) melewati pemeriksaan yang sama. `cakupanSibuk`: cakupan bacaan berat
  // yang menerima 503 DASHBOARD_SIBUK (tidak pernah cakupan tulis).
  const sisa = penyimpanTenggat.sisaDetik(CAKUPAN.semua, ...(cakupanSibuk ? [cakupanSibuk] : []));
  if (sisa > 0) throw galatTenggatKueri(sisa);
  const sesiKirim = penyimpanKunciHasilTidakPasti.sesi();
  let respons;
  try {
    respons = await klien.get(jalur, konfigGet(params, signal));
  } catch (err) {
    catatTenggat(err, sesiKirim, cakupanSibuk);
    throw galatKueri(err);
  }
  const badan = respons?.data;
  const meta = adalahObjekBiasa(badan?.meta) ? badan.meta : {};
  if (!bentuk(badan?.data)) throw galatBentuk();
  return { data: badan.data, meta };
}

/** GET /ringkasan: objek blok. */
export const ambilRingkasan = (klien, signal) => ambil(klien, JALUR.ringkasan, undefined, { bentuk: adalahObjekBiasa, signal });

/** GET /murid/kehadiran/tren?hari=7|30: larik. */
export const ambilTren = (klien, hari, signal) => (
  ambil(klien, JALUR.tren, { hari }, { bentuk: Array.isArray, signal })
);

/** GET /murid/kehadiran/per-kelas?tanggal=: larik. Tanpa tanggal, server memakai hari ini menurut zona sekolah. */
export const ambilPerKelas = (klien, tanggal, signal) => (
  ambil(klien, JALUR.perKelas, tanggal ? { tanggal } : undefined, { bentuk: Array.isArray, signal })
);

/** GET /murid/perlu-perhatian: satu halaman (`limit` 25), tidak pernah semua halaman. */
export const ambilPerhatian = (klien, masukan, signal) => (
  ambil(klien, JALUR.perhatian, paramPerhatian({ limit: LIMIT_PERHATIAN, ...masukan }), { bentuk: Array.isArray, signal })
);

/** GET /murid/perlu-perhatian/ringkasan: hitungan tanpa nama. Tanpa rentang, server memakai rentang bawaan daftarnya. */
export const ambilHitunganPerhatian = (klien, rentang, signal) => (
  ambil(klien, JALUR.perhatianRingkasan, rentang?.dari && rentang?.sampai ? { dari: rentang.dari, sampai: rentang.sampai } : undefined, {
    bentuk: adalahObjekBiasa, signal,
  })
);

/**
 * GET /murid/perlu-perhatian/:siswaId/rincian: satu murid, dibuka eksplisit (satu permintaan per pembukaan panel). Tanpa rentang,
 * server memakai rentang bawaannya. Hasil: `{ data, meta }` mentah; `susunRincianMurid` menyusunnya.
 */
export function ambilRincianMurid(klien, siswaId, rentang, signal) {
  if (!Number.isInteger(siswaId) || siswaId <= 0) return Promise.reject(galatKueri(buatGalatTanpaKirim(PESAN_MUAT_GAGAL)));
  return ambil(klien, JALUR.rincianMurid(siswaId), rentang?.dari && rentang?.sampai ? { dari: rentang.dari, sampai: rentang.sampai } : undefined, {
    bentuk: adalahObjekBiasa, signal, cakupanSibuk: CAKUPAN.rincianMurid,
  });
}

/** GET /pmb/ringkasan: objek, atau null tanpa periode aktif. */
export const ambilPmb = (klien, signal) => (
  ambil(klien, JALUR.pmb, undefined, { bentuk: (d) => d === null || adalahObjekBiasa(d), signal, cakupanSibuk: CAKUPAN.pmb })
);

/** GET /bantuan: teks Bantuan dan Sumber Data dari server (objek `{ kelompok, angka }`). */
export const ambilBantuan = (klien, signal) => ambil(klien, JALUR.bantuan, undefined, { bentuk: adalahObjekBiasa, signal });

/** GET /murid/:siswaId/tindak-lanjut: satu halaman riwayat satu murid. */
/** Banyak baris riwayat per halaman; pemulihan hasil belum pasti memuat halaman 1 dengan limit yang sama. */
export const LIMIT_RIWAYAT = 10;

export function ambilRiwayat(klien, siswaId, { halaman = 1, limit = LIMIT_RIWAYAT, signal } = {}) {
  if (!Number.isInteger(siswaId) || siswaId <= 0) return Promise.reject(galatKueri(buatGalatTanpaKirim(PESAN_MUAT_GAGAL)));
  return ambil(klien, JALUR.tindakLanjut(siswaId), { limit, halaman: Math.min(HALAMAN_MAKS, Math.max(1, halaman)) }, { bentuk: Array.isArray, signal });
}

/** POST /murid/:siswaId/tindak-lanjut. `badan` dari `badanTindakLanjut`; galat dibaca `bacaGalatTulis`. */
export async function kirimTindakLanjut(klien, siswaId, badan) {
  if (!Number.isInteger(siswaId) || siswaId <= 0 || !badan?.status) {
    throw buatGalatTanpaKirim(PESAN_SIMPAN_GAGAL);
  }
  const sisa = penyimpanTenggat.sisaDetik(CAKUPAN.semua, CAKUPAN.tulis);
  if (sisa > 0) {
    const sibuk = penyimpanTenggat.sisaDetik(CAKUPAN.tulis) > 0;
    throw Object.assign(buatGalatTanpaKirim(sibuk ? PESAN_SIBUK : PESAN_TERLALU_BANYAK), { tenggat: sisa });
  }
  const sesiKirim = penyimpanKunciHasilTidakPasti.sesi();
  let respons;
  try {
    respons = await klien.post(JALUR.tindakLanjut(siswaId), badan);
  } catch (err) {
    catatTenggat(err, sesiKirim);
    throw err;
  }
  const isi = respons?.data;
  if (!adalahObjekBiasa(isi) || !adalahObjekBiasa(isi.data)) throw new Error(PESAN_BENTUK_ASING);
  return { data: isi.data, meta: adalahObjekBiasa(isi.meta) ? isi.meta : {} };
}

/**
 * Membaca galat simpan menjadi pesan layar. 503 `DASHBOARD_SIBUK` dan `AUDIT_DASHBOARD_TIDAK_TERSEDIA` pasti
 * tidak menulis apa pun, jadi aman diulang; putus jaringan dan 5xx lain belum pasti (mungkin sudah tersimpan).
 */
export function bacaGalatTulis(err) {
  const info = bacaGalat(err);
  const pastiTanpaTulis = info.sibuk || info.auditTidakTersedia;
  if (klasifikasiHasilTidakPasti(err).hasilTidakPasti && !pastiTanpaTulis) {
    // `msg` server dipertahankan (bila ada) dan panduan pemulihan ditulis di sampingnya, tidak menggantinya.
    const dariServer = info.status ? pesanServer(err?.response?.data) : null;
    const pesan = dariServer ? `${dariServer} ${PESAN_HASIL_TIDAK_PASTI}` : PESAN_HASIL_TIDAK_PASTI;
    return { ...info, hasilTidakPasti: true, pesan };
  }
  // Galat masukan (400, 404, 409, 422): pesan server menjelaskan sebabnya; pesan baku bila tidak ada.
  const galatMasukan = info.status !== null && info.status >= 400 && info.status < 500
    && ![401, 403, 429].includes(info.status);
  const pesan = galatMasukan ? pesanServer(err?.response?.data) ?? PESAN_SIMPAN_GAGAL : info.pesan;
  return { ...info, hasilTidakPasti: false, pesan };
}
