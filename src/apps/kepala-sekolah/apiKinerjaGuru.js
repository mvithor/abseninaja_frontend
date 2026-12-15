// SATU-SATUNYA tempat pemanggilan API Kinerja Guru (DK-B). `klien` adalah axiosInstance (di uji: tiruan).
// Kontrak: operasional.MD backend bagian 40. Satu permintaan per tampilan tab dan per halaman peringkat; tidak ada
// panggilan per baris atau per guru. Jawaban `no-store` dan hitung peringkat tidak murah: tanpa polling, tanpa muat
// ulang saat jendela difokuskan.
//
// Privasi: nama guru dan peringkat hanya hidup di memori cache TanStack (dibersihkan saat sesi berakhir lewat
// `pasangPembersihCacheSesi`) dan layar. Tidak ada yang ditulis ke penyimpanan peramban, URL, atau konsol.
// Tidak pernah mengirim `sekolah_id`; parameter hanya dari daftar putih di `aturanKinerjaGuru.js`.

import { adalahEndpointBelumAda, PESAN_LAYANAN_BELUM_TERSEDIA, penyimpanKunciHasilTidakPasti } from '../../utils/hasilTidakPasti.js';
import {
  DASAR, PESAN_BENTUK_ASING, PESAN_MUAT_GAGAL, PESAN_SESI_BERAKHIR, bacaGalat, detikTunggu,
} from './apiKepalaSekolah.js';
import { CAKUPAN, penyimpanTenggat } from './tenggat.js';
import { pesanAksesDitolak } from './jabatan.js';
import {
  PESAN_RENTANG, adalahIdSemesterSah, paramKepatuhan, paramPeringkat, paramPerangkatAjar, paramTugasPenilaian, pesanRentangKinerja,
  pesanTanggalKepatuhan, tanggalKepatuhanSah,
} from './aturanKinerjaGuru.js';

export const JALUR_KINERJA = Object.freeze({
  kepatuhan: `${DASAR}/guru/kepatuhan`,
  peringkat: `${DASAR}/guru/peringkat`,
  perangkatAjar: `${DASAR}/perangkat-ajar/ringkasan`,
  tugasPenilaian: `${DASAR}/tugas-penilaian/ringkasan`,
  // Hanya blok `semester` yang dipakai (pilihan periode "Semester ini").
  ringkasan: `${DASAR}/ringkasan`,
});

// ---------------------------------------------------------------------------------------------
// Kunci kueri: awalan ['kepala-sekolah', idPengguna, 'kinerja-guru'], lalu jenis dan SEMUA parameter.
// Pembersih cache sesi mengosongkan seluruh cache saat keluar, ganti akun, atau ganti persona.
// ---------------------------------------------------------------------------------------------

const AKAR = 'kepala-sekolah';
export const KELUARGA_KINERJA = 'kinerja-guru';

/** Awalan semua kunci Kinerja Guru milik satu pengguna. */
export const kunciKinerjaGuru = (userId) => [AKAR, userId, KELUARGA_KINERJA];
/** Kunci milik keluarga Kinerja Guru (milik pengguna mana pun). */
export const adalahKunciKinerja = (kunci) => Array.isArray(kunci) && kunci[0] === AKAR && kunci[2] === KELUARGA_KINERJA;
export const adalahKunciPeringkat = (kunci) => adalahKunciKinerja(kunci) && kunci[3] === 'peringkat';
/** Semester aktif (dari GET /ringkasan) untuk pilihan periode; di keluarga Kinerja Guru supaya dibuang bersama saat halaman lepas. */
export const kunciSemester = (userId) => [AKAR, userId, KELUARGA_KINERJA, 'semester'];
export const kunciKepatuhan = (userId, tanggal) => [AKAR, userId, KELUARGA_KINERJA, 'kepatuhan', tanggal ?? 'hari-ini'];
export function kunciPeringkat(userId, masukan) {
  const p = paramPeringkat(masukan);
  return [AKAR, userId, KELUARGA_KINERJA, 'peringkat', p.dari ?? null, p.sampai ?? null, p.komponen, p.urutan, p.halaman, p.batas];
}
export const kunciPerangkatAjar = (userId, semesterAjaranId) => [
  AKAR, userId, KELUARGA_KINERJA, 'perangkat-ajar', paramPerangkatAjar({ semesterAjaranId }).semester_ajaran_id ?? 'aktif',
];
export function kunciTugasPenilaian(userId, masukan) {
  const p = paramTugasPenilaian(masukan);
  return [AKAR, userId, KELUARGA_KINERJA, 'tugas-penilaian', p.dari ?? null, p.sampai ?? null];
}

// ---------------------------------------------------------------------------------------------
// Klasifikasi galat (satu untuk keempat tab)
// ---------------------------------------------------------------------------------------------

/** Cakupan tenggat per endpoint: backend membatasi laju per akun dan rute, jadi 429 satu endpoint tidak menahan yang lain. */
export const CAKUPAN_KINERJA = Object.freeze({
  kepatuhan: CAKUPAN.kinerjaKepatuhan,
  peringkat: CAKUPAN.kinerjaPeringkat,
  perangkatAjar: CAKUPAN.kinerjaPerangkatAjar,
  tugasPenilaian: CAKUPAN.kinerjaTugasPenilaian,
  semester: CAKUPAN.kinerjaSemester,
});

export const PESAN_KONTEKS_BERUBAH = 'Akses atau akun berubah, jadi hasil sebelumnya dibuang. Muat ulang bagian ini.';
export const PESAN_SIAP_COBA_LAGI = 'Sudah boleh dicoba lagi. Tekan Coba lagi.';
export const PESAN_PERINGKAT_BELUM_TAMPIL = 'Peringkat belum dapat ditampilkan, coba lagi.';
export const PESAN_LAYANAN_SEMENTARA = 'Layanan sedang sibuk atau sementara tidak tersedia. Coba lagi sebentar lagi.';
// Pesan bawaan (kepala sekolah). Layar mengganti dengan `pesanAksesDitolak(jabatanKecil)` (GalatTab) menurut label sekolah.
export const PESAN_AKSES_DITOLAK = pesanAksesDitolak();
export const PESAN_SEMESTER_TIDAK_DITEMUKAN = 'Semester yang diminta tidak ditemukan.';
export const PESAN_DATA_TIDAK_DITEMUKAN = 'Data yang diminta tidak ditemukan.';
export const PESAN_MASUKAN_TIDAK_SAH = 'Isian tidak dikenali server. Periksa tanggal dan pilihan lalu coba lagi.';
export const PESAN_TERLALU_BANYAK_KINERJA = (detik) => (
  detik > 0 ? `Terlalu banyak permintaan. Coba lagi dalam ${detik} detik.` : 'Terlalu banyak permintaan. Coba lagi sebentar.'
);

/** Pesan 400 menurut kode; selain itu pesan umum. Pesan ini tampil di dekat kontrol. */
export const PESAN_KODE_400 = Object.freeze({
  RENTANG_TIDAK_SAH: 'Rentang tanggal tidak sah.',
  RENTANG_TERLALU_LEBAR: 'Rentang tanggal terlalu lebar. Paling lama 200 hari.',
  TANGGAL_MASA_DEPAN: 'Tanggal tidak boleh sesudah hari ini.',
  MASUKAN_TIDAK_SAH: PESAN_MASUKAN_TIDAK_SAH,
});

/**
 * Membaca galat HTTP menjadi keterangan layar. `jenis`: batas_laju | audit_gagal | layanan_sementara | galat_server |
 * akses_ditolak | sesi_berakhir | masukan_tidak_sah | tidak_ditemukan | belum_tersedia | jaringan | bentuk_asing | lain.
 *  - `bisaCobaLagi`: tombol "Coba lagi" ada artinya (bukan untuk 400, 403, 401).
 *  - `bisaUlangOtomatis`: hanya putus jaringan, dan hanya sekali.
 *  - `dataLamaAman`: false bila data hasil tersimpan TIDAK boleh ditampilkan bersama galat (audit gagal tertutup, akses dicabut).
 *  - `tanpaAkses`: 403, dipakai `useArahkanBilaTerlarang` (tanpa pengulangan otomatis).
 */
export function klasifikasiGalatKinerja(err) {
  const dasar = bacaGalat(err);
  const info = {
    jenis: 'lain',
    status: dasar.status,
    kode: dasar.kode,
    tunggu: null,
    pesan: PESAN_MUAT_GAGAL,
    bisaCobaLagi: true,
    bisaUlangOtomatis: false,
    dataLamaAman: true,
    tanpaAkses: false,
    letak: 'hasil',
  };
  if (err?.konteksBerubah === true) {
    return { ...info, jenis: 'konteks_berubah', pesan: PESAN_KONTEKS_BERUBAH, dataLamaAman: false };
  }
  if (err?.tanpaKirim === true) return { ...info, jenis: 'batas_laju', tunggu: dasar.tunggu, pesan: err.message || PESAN_TERLALU_BANYAK_KINERJA(dasar.tunggu ?? 0) };
  const { status, kode } = dasar;
  if (status === null) return { ...info, jenis: 'jaringan', bisaUlangOtomatis: true };
  if (status === 401) return { ...info, jenis: 'sesi_berakhir', pesan: PESAN_SESI_BERAKHIR, bisaCobaLagi: false, dataLamaAman: false };
  if (status === 403) {
    return {
      ...info, jenis: 'akses_ditolak', pesan: PESAN_AKSES_DITOLAK, bisaCobaLagi: false, dataLamaAman: false, tanpaAkses: true,
    };
  }
  if (status === 429) {
    return { ...info, jenis: 'batas_laju', tunggu: dasar.tunggu, pesan: PESAN_TERLALU_BANYAK_KINERJA(dasar.tunggu ?? 0) };
  }
  if (status === 503 && kode === 'AUDIT_GAGAL') {
    return { ...info, jenis: 'audit_gagal', pesan: PESAN_PERINGKAT_BELUM_TAMPIL, dataLamaAman: false };
  }
  if (status === 503) {
    // DASHBOARD_SIBUK dan SEDANG_DIPROSES (bacaan lebih dari 15 detik): tombol Coba lagi ada; Retry-After, bila ada, menahannya.
    const tunggu = err?.response?.headers ? detikTunggu(err.response.headers, Date.now(), 0) : 0;
    return { ...info, jenis: 'layanan_sementara', tunggu: tunggu > 0 ? tunggu : null, pesan: PESAN_LAYANAN_SEMENTARA };
  }
  if (status >= 500) return { ...info, jenis: 'galat_server' };
  if (status === 400) {
    return {
      ...info,
      jenis: 'masukan_tidak_sah',
      pesan: Object.hasOwn(PESAN_KODE_400, kode) ? PESAN_KODE_400[kode] : PESAN_MASUKAN_TIDAK_SAH,
      bisaCobaLagi: false,
      letak: 'kontrol',
    };
  }
  if (status === 404) {
    if (adalahEndpointBelumAda(err)) return { ...info, jenis: 'belum_tersedia', pesan: PESAN_LAYANAN_BELUM_TERSEDIA, bisaCobaLagi: false };
    return {
      ...info,
      jenis: 'tidak_ditemukan',
      pesan: kode === 'TIDAK_DITEMUKAN' ? PESAN_SEMESTER_TIDAK_DITEMUKAN : PESAN_DATA_TIDAK_DITEMUKAN,
      bisaCobaLagi: false,
    };
  }
  return info;
}

/** Galat untuk kueri: pesan siap tampil di `pesanPengguna`, keterangan lengkap di `info`. */
const bungkus = (info) => Object.assign(new Error(info.pesan), { pesanPengguna: info.pesan, info });

const galatTenggat = (sisa) => bungkus({
  ...klasifikasiGalatKinerja({ response: { status: 429 } }),
  tunggu: sisa,
  pesan: PESAN_TERLALU_BANYAK_KINERJA(sisa),
});

const galatBentuk = () => bungkus({
  ...klasifikasiGalatKinerja({ response: { status: 200 } }), jenis: 'bentuk_asing', pesan: PESAN_BENTUK_ASING,
});

const galatMasukan = (kode) => bungkus({
  ...klasifikasiGalatKinerja({ response: { status: 400, data: { kode } } }),
});

/** Galat lokal untuk rentang yang tidak boleh dikirim: kodenya sama dengan jawaban 400 server. */
const galatRentang = (rentang) => galatMasukan(
  pesanRentangKinerja(rentang) === PESAN_RENTANG.terlaluPanjang ? 'RENTANG_TERLALU_LEBAR' : 'RENTANG_TIDAK_SAH',
);

// ---------------------------------------------------------------------------------------------
// Konteks akses. Setiap permintaan mencatat "tanda konteks" saat dikirim; bila sesi berakhir, akun berganti, atau penjaga
// (`penjagaKinerjaGuru.js`) menaikkan generasi (akses ditolak, persona kepala berubah, pindah portal), jawaban yang tiba
// terlambat dibuang dan tidak pernah menjadi data kueri.
// ---------------------------------------------------------------------------------------------

let generasiKonteks = 0;
export const naikkanGenerasiKonteks = () => { generasiKonteks += 1; };
const tandaKonteks = () => `${penyimpanKunciHasilTidakPasti.sesi()}:${generasiKonteks}`;
const galatKonteksBerubah = () => bungkus(klasifikasiGalatKinerja({ konteksBerubah: true }));

const dibatalkan = (err) => err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || err?.name === 'AbortError';

/** `retry` kueri: hanya putus jaringan, sekali. Selain itu tombol "Coba lagi" (peringkat tidak murah dihitung). */
export const ulangiMuatKinerja = (jumlahGagal, galat) => Boolean(galat?.info?.bisaUlangOtomatis) && jumlahGagal < 1;

/**
 * Opsi dasar kueri Kinerja Guru. `staleTime` sedang (dua menit), tanpa polling, tanpa muat ulang saat fokus atau sambung
 * ulang. `gcTime` pendek: nama guru dan peringkat tidak lama tinggal di memori sesudah layar ditinggalkan.
 */
export const OPSI_KUERI_KINERJA = Object.freeze({
  retry: ulangiMuatKinerja,
  retryDelay: 1000,
  staleTime: 120_000,
  gcTime: 60_000,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  refetchInterval: false,
});

// ---------------------------------------------------------------------------------------------
// Pemanggilan
// ---------------------------------------------------------------------------------------------

const adalahObjekBiasa = (nilai) => nilai !== null && typeof nilai === 'object' && !Array.isArray(nilai);
const objekAtauNull = (d) => d === null || adalahObjekBiasa(d);

const konfigGet = (params, signal) => {
  const ada = params && Object.keys(params).length > 0;
  return ada || signal ? { ...(ada ? { params } : {}), ...(signal ? { signal } : {}) } : undefined;
};

async function ambil(klien, jalur, params, { bentuk, signal, cakupan }) {
  // Jalur otomatis dan manual melewati pemeriksaan yang sama: Retry-After yang masih berlaku untuk ENDPOINT ini menahan
  // permintaan ke endpoint ini saja.
  const sisa = penyimpanTenggat.sisaDetik(cakupan);
  if (sisa > 0) throw galatTenggat(sisa);
  const sesiKirim = penyimpanKunciHasilTidakPasti.sesi();
  const tanda = tandaKonteks();
  let respons;
  try {
    respons = await klien.get(jalur, konfigGet(params, signal));
  } catch (err) {
    if (dibatalkan(err)) throw err;
    if (tanda !== tandaKonteks()) throw galatKonteksBerubah();
    const info = klasifikasiGalatKinerja(err);
    // 429 menahan endpoint ini saja; jawaban dari sesi lama diabaikan oleh penyimpan.
    if ((info.jenis === 'batas_laju' || info.jenis === 'layanan_sementara') && info.tunggu) penyimpanTenggat.catat(cakupan, info.tunggu, sesiKirim);
    throw bungkus(info);
  }
  if (tanda !== tandaKonteks()) throw galatKonteksBerubah();
  const badan = respons?.data;
  const meta = adalahObjekBiasa(badan?.meta) ? badan.meta : {};
  if (!bentuk(badan?.data)) throw galatBentuk();
  // `hari_berjalan` (kepatuhan) sejajar `data`, bukan di dalamnya; hanya objek yang diteruskan.
  const hariBerjalan = adalahObjekBiasa(badan?.hari_berjalan) ? { hari_berjalan: badan.hari_berjalan } : {};
  return { data: badan.data, meta, ...hariBerjalan };
}

/** GET /guru/kepatuhan?tanggal=: larik (kosong pada hari libur, belum dicatat, dan sebagainya). */
export function ambilKepatuhan(klien, tanggal, signal) {
  // Tanggal kosong: server memakai hari ini. Tanggal terisi tetapi tidak sah (mis. 1999-12-31) tidak pernah dikirim.
  if (tanggal !== undefined && tanggal !== null && tanggal !== '' && pesanTanggalKepatuhan(tanggal) !== null) {
    return Promise.reject(galatMasukan('MASUKAN_TIDAK_SAH'));
  }
  return ambil(klien, JALUR_KINERJA.kepatuhan, paramKepatuhan({ tanggal }), { bentuk: Array.isArray, signal, cakupan: CAKUPAN_KINERJA.kepatuhan });
}

/**
 * GET /guru/peringkat: satu halaman. Rentang di atas 200 hari atau terbalik tidak pernah dikirim (galat masukan lokal,
 * tanpa panggilan).
 */
export function ambilPeringkat(klien, masukan, signal) {
  const { dari, sampai } = masukan ?? {};
  if ((dari || sampai) && pesanRentangKinerja({ dari, sampai })) return Promise.reject(galatRentang({ dari, sampai }));
  return ambil(klien, JALUR_KINERJA.peringkat, paramPeringkat(masukan), { bentuk: Array.isArray, signal, cakupan: CAKUPAN_KINERJA.peringkat });
}

/** GET /perangkat-ajar/ringkasan: objek, atau null bila semester belum diatur. */
export function ambilPerangkatAjar(klien, semesterAjaranId, signal) {
  // Tanpa id: semester aktif. Id terisi yang bukan UUID versi 1, 4, atau 5 (skema backend) tidak pernah dikirim, dan juga
  // tidak diam-diam diganti semester aktif.
  const terisi = semesterAjaranId !== undefined && semesterAjaranId !== null && semesterAjaranId !== '';
  if (terisi && !adalahIdSemesterSah(semesterAjaranId)) return Promise.reject(galatMasukan('MASUKAN_TIDAK_SAH'));
  return ambil(klien, JALUR_KINERJA.perangkatAjar, paramPerangkatAjar({ semesterAjaranId }), {
    bentuk: objekAtauNull, signal, cakupan: CAKUPAN_KINERJA.perangkatAjar,
  });
}

/** GET /tugas-penilaian/ringkasan?dari&sampai: objek (atau null). Rentang tidak sah tidak pernah dikirim. */
export function ambilTugasPenilaian(klien, masukan, signal) {
  const { dari, sampai } = masukan ?? {};
  if ((dari || sampai) && pesanRentangKinerja({ dari, sampai })) return Promise.reject(galatRentang({ dari, sampai }));
  return ambil(klien, JALUR_KINERJA.tugasPenilaian, paramTugasPenilaian(masukan), { bentuk: objekAtauNull, signal, cakupan: CAKUPAN_KINERJA.tugasPenilaian });
}

/** GET /ringkasan: objek blok; hanya `data.semester` yang dibaca. */
export function ambilSemester(klien, signal) {
  return ambil(klien, JALUR_KINERJA.ringkasan, undefined, { bentuk: adalahObjekBiasa, signal, cakupan: CAKUPAN_KINERJA.semester });
}

// ---------------------------------------------------------------------------------------------
// Opsi kueri per tab. Setiap tab memakai SATU kueri dan hanya aktif saat tabnya tampil (`aktif`); dua pengamat tidak
// pernah berbagi kunci dengan fungsi pengambil berbeda.
// ---------------------------------------------------------------------------------------------

const siap = (userId, aktif) => Boolean(userId) && aktif !== false;

export function opsiKepatuhan({ klien, userId, tanggal, hariIni, aktif = true }) {
  // Satu validator dengan kontrol tanggal: tanggal tidak sah (format, jendela 2000 sampai 2100, masa depan) tidak aktif.
  const param = paramKepatuhan({ tanggal });
  const sah = Boolean(param.tanggal) && tanggalKepatuhanSah(tanggal, hariIni);
  return {
    queryKey: kunciKepatuhan(userId, param.tanggal),
    queryFn: ({ signal }) => ambilKepatuhan(klien, param.tanggal, signal),
    enabled: siap(userId, aktif) && sah,
    ...OPSI_KUERI_KINERJA,
  };
}

export function opsiPeringkat({ klien, userId, masukan, hariIni, aktif = true }) {
  const { dari, sampai } = masukan ?? {};
  const sah = pesanRentangKinerja({ dari, sampai }, hariIni) === null;
  return {
    queryKey: kunciPeringkat(userId, masukan),
    queryFn: ({ signal }) => ambilPeringkat(klien, masukan, signal),
    enabled: siap(userId, aktif) && sah,
    ...OPSI_KUERI_KINERJA,
  };
}

export function opsiSemester({ klien, userId, aktif = true }) {
  return {
    queryKey: kunciSemester(userId),
    queryFn: ({ signal }) => ambilSemester(klien, signal),
    enabled: siap(userId, aktif),
    ...OPSI_KUERI_KINERJA,
  };
}

export function opsiPerangkatAjar({ klien, userId, semesterAjaranId, aktif = true }) {
  const terisi = semesterAjaranId !== undefined && semesterAjaranId !== null && semesterAjaranId !== '';
  return {
    queryKey: kunciPerangkatAjar(userId, semesterAjaranId),
    queryFn: ({ signal }) => ambilPerangkatAjar(klien, semesterAjaranId, signal),
    enabled: siap(userId, aktif) && (!terisi || adalahIdSemesterSah(semesterAjaranId)),
    ...OPSI_KUERI_KINERJA,
  };
}

export function opsiTugasPenilaian({ klien, userId, masukan, hariIni, aktif = true }) {
  const { dari, sampai } = masukan ?? {};
  const sah = pesanRentangKinerja({ dari, sampai }, hariIni) === null;
  return {
    queryKey: kunciTugasPenilaian(userId, masukan),
    queryFn: ({ signal }) => ambilTugasPenilaian(klien, masukan, signal),
    enabled: siap(userId, aktif) && sah,
    ...OPSI_KUERI_KINERJA,
  };
}

/** Pesan galat kueri untuk layar; kosong bila kueri tidak galat. */
export const infoGalatKinerja = (kueri) => (kueri?.isError ? (kueri.error?.info ?? klasifikasiGalatKinerja(kueri.error)) : null);
