// SATU-SATUNYA tempat pemanggilan API dashboard kepala sekolah (DK-A). `klien` adalah axiosInstance (di uji: tiruan).
// Kontrak: operasional.MD backend bagian 39. Tidak ada panggilan per baris, per kelas, atau per murid kecuali
// riwayat tindak lanjut satu murid yang dibuka eksplisit.
//
// Privasi: data murid hanya hidup di memori cache TanStack (dibersihkan saat sesi berakhir) dan layar. Tidak ada yang
// ditulis ke penyimpanan peramban, URL, atau konsol.

import {
  buatGalatTanpaKirim, klasifikasiHasilTidakPasti, teksServerAman,
} from '../../utils/hasilTidakPasti.js';
import { LIMIT_PERHATIAN, paramPerhatian } from './aturanKepalaSekolah.js';

export const DASAR = '/api/v1/kepala-sekolah';
export const JALUR = Object.freeze({
  ringkasan: `${DASAR}/ringkasan`,
  tren: `${DASAR}/murid/kehadiran/tren`,
  perKelas: `${DASAR}/murid/kehadiran/per-kelas`,
  perhatian: `${DASAR}/murid/perlu-perhatian`,
  pmb: `${DASAR}/pmb/ringkasan`,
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
/** Awalan semua daftar perlu perhatian milik pengguna (untuk invalidasi terarah). */
export const kunciDaftarPerhatian = (userId) => [AKAR, userId, 'perlu-perhatian'];
export function kunciPerhatian(userId, masukan) {
  const p = paramPerhatian(masukan);
  return [AKAR, userId, 'perlu-perhatian', p.jenis, p.dari ?? null, p.sampai ?? null, p.limit, p.halaman];
}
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

export const JEDA_BAWAAN_DETIK = 2;
const JEDA_MAKS_DETIK = 60;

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
 * Detik tunggu dari header `Retry-After` (bilangan bulat detik). Tidak terbaca atau tidak masuk akal: bawaan 2 detik.
 * Dibatasi 1 sampai 60 detik supaya header aneh tidak mengunci layar.
 */
export function detikTunggu(headers, bawaan = JEDA_BAWAAN_DETIK) {
  const mentah = bacaHeader(headers, 'retry-after');
  const angka = typeof mentah === 'number' ? mentah : Number(String(mentah ?? '').trim());
  if (mentah === null || mentah === '' || !Number.isFinite(angka) || angka < 0) return bawaan;
  return Math.min(JEDA_MAKS_DETIK, Math.max(1, Math.ceil(angka)));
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

  if (err?.tanpaKirim === true) return { ...info, pesan: err.message || PESAN_MUAT_GAGAL };
  if (status === null) return { ...info, bisaUlangOtomatis: true };
  if (status === 401) return { ...info, pesan: PESAN_SESI_BERAKHIR };
  if (status === 403) return { ...info, tanpaAkses: true, pesan: PESAN_TANPA_AKSES };
  if (status === 429) {
    return {
      ...info, bisaUlangOtomatis: true, tunggu: detikTunggu(respons.headers), pesan: PESAN_TERLALU_BANYAK,
    };
  }
  if (status === 503 && kode === KODE_SIBUK) {
    return {
      ...info, sibuk: true, tunggu: detikTunggu(respons.headers), pesan: PESAN_SIBUK,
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

const galatBentuk = () => {
  const info = { ...bacaGalat({ response: { status: 200 } }), pesan: PESAN_BENTUK_ASING, bisaUlangOtomatis: false };
  return Object.assign(new Error(PESAN_BENTUK_ASING), { pesanPengguna: PESAN_BENTUK_ASING, info });
};

/** Pesan galat kueri untuk layar; kosong bila kueri tidak galat. */
export const pesanGalatKueri = (kueri) => (kueri?.isError ? (kueri.error?.pesanPengguna ?? PESAN_MUAT_GAGAL) : '');

/** `retry` kueri: hanya putus jaringan, 429, dan 5xx (kecuali audit) diulang, paling banyak dua kali. */
export const ulangiMuat = (jumlahGagal, galat) => Boolean(galat?.info?.bisaUlangOtomatis) && jumlahGagal < 2;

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

async function ambil(klien, jalur, params, { bentuk }) {
  let respons;
  try {
    respons = await klien.get(jalur, params ? { params } : undefined);
  } catch (err) {
    throw galatKueri(err);
  }
  const badan = respons?.data;
  const meta = adalahObjekBiasa(badan?.meta) ? badan.meta : {};
  if (!bentuk(badan?.data)) throw galatBentuk();
  return { data: badan.data, meta };
}

/** GET /ringkasan: objek blok. */
export const ambilRingkasan = (klien) => ambil(klien, JALUR.ringkasan, undefined, { bentuk: adalahObjekBiasa });

/** GET /murid/kehadiran/tren?hari=7|30: larik. */
export const ambilTren = (klien, hari) => (
  ambil(klien, JALUR.tren, { hari }, { bentuk: Array.isArray })
);

/** GET /murid/kehadiran/per-kelas?tanggal=: larik. Tanpa tanggal, server memakai hari ini menurut zona sekolah. */
export const ambilPerKelas = (klien, tanggal) => (
  ambil(klien, JALUR.perKelas, tanggal ? { tanggal } : undefined, { bentuk: Array.isArray })
);

/** GET /murid/perlu-perhatian: satu halaman (`limit` 25), tidak pernah semua halaman. */
export const ambilPerhatian = (klien, masukan) => (
  ambil(klien, JALUR.perhatian, paramPerhatian({ limit: LIMIT_PERHATIAN, ...masukan }), { bentuk: Array.isArray })
);

/** GET /pmb/ringkasan: objek, atau null tanpa periode aktif. */
export const ambilPmb = (klien) => (
  ambil(klien, JALUR.pmb, undefined, { bentuk: (d) => d === null || adalahObjekBiasa(d) })
);

/** GET /murid/:siswaId/tindak-lanjut: satu halaman riwayat satu murid. */
export function ambilRiwayat(klien, siswaId, { halaman = 1, limit = 10 } = {}) {
  if (!Number.isInteger(siswaId) || siswaId <= 0) return Promise.reject(galatKueri(buatGalatTanpaKirim(PESAN_MUAT_GAGAL)));
  return ambil(klien, JALUR.tindakLanjut(siswaId), { limit, halaman }, { bentuk: Array.isArray });
}

/** POST /murid/:siswaId/tindak-lanjut. `badan` dari `badanTindakLanjut`; galat dibaca `bacaGalatTulis`. */
export async function kirimTindakLanjut(klien, siswaId, badan) {
  if (!Number.isInteger(siswaId) || siswaId <= 0 || !badan?.status) {
    throw buatGalatTanpaKirim(PESAN_SIMPAN_GAGAL);
  }
  const respons = await klien.post(JALUR.tindakLanjut(siswaId), badan);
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
    return { ...info, hasilTidakPasti: true, pesan: PESAN_HASIL_TIDAK_PASTI };
  }
  // Galat masukan (400, 404, 409, 422): pesan server menjelaskan sebabnya; pesan baku bila tidak ada.
  const galatMasukan = info.status !== null && info.status >= 400 && info.status < 500
    && ![401, 403, 429].includes(info.status);
  const pesan = galatMasukan ? pesanServer(err?.response?.data) ?? PESAN_SIMPAN_GAGAL : info.pesan;
  return { ...info, hasilTidakPasti: false, pesan };
}
