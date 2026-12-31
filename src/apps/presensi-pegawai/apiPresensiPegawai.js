// SATU-SATUNYA tempat pemanggilan API presensi pegawai. `klien` adalah axiosInstance (di uji: tiruan).
// Kontrak: operasional.MD backend bagian 38. Hanya parameter yang ada di kontrak yang dikirim (parameter tambahan
// ditolak server). Identitas pegawai berasal dari sesi, jadi klien tidak pernah mengirim `pegawai_id` untuk dirinya.

import { klasifikasiHasilTidakPasti, teksServerAman } from '../../utils/hasilTidakPasti.js';
import { jedaDariRetryAfter } from './aturanPresensi.js';
import { denganPresensiMulai } from './presensiMulai.js';

export const JALUR = Object.freeze({
  pegawai: '/api/v1/presensi-pegawai',
  kepala: '/api/v1/kepala-sekolah/kehadiran-pegawai',
  admin: '/api/v1/admin-sekolah/presensi-pegawai',
});

// Kunci kueri memuat id akun DAN semua parameter. Tiap fungsi pengambil punya kunci sendiri (tidak ada dua pengamat
// berkunci sama dengan `queryFn` berbeda). Data kehadiran tidak pernah masuk URL halaman atau penyimpanan peramban.
export const kunciHariIni = (userId) => ['presensi-pegawai', userId, 'hari-ini'];
export const kunciRiwayatSaya = (userId, bulan) => ['presensi-pegawai', userId, 'riwayat', bulan];
export const kunciRekap = (userId, tanggal) => ['kehadiran-pegawai', userId, 'rekap', tanggal];
export const kunciRiwayatPegawai = (userId, pegawaiId, dari, sampai) => (
  ['kehadiran-pegawai', userId, 'riwayat-pegawai', pegawaiId, dari, sampai]
);
export const kunciTerlambat = (userId, hari) => ['kehadiran-pegawai', userId, 'terlambat', hari];
export const kunciTrenPegawai = (userId, hari) => ['kehadiran-pegawai', userId, 'tren', hari];
export const kunciPengaturan = (userId) => ['presensi-pengaturan', userId, 'pengaturan'];
export const kunciJamKerja = (userId) => ['presensi-pengaturan', userId, 'jam-kerja'];

export const PESAN_MUAT_GAGAL = 'Data belum dapat dimuat. Periksa koneksi lalu coba lagi.';
export const PESAN_BENTUK_ASING = 'Jawaban server tidak dikenali. Muat ulang halaman lalu coba lagi.';
export const PESAN_TERLALU_SERING = 'Terlalu sering, coba lagi sebentar';
export const PESAN_LAYANAN_TIDAK_TERSEDIA = 'Layanan sementara tidak tersedia';
export const PESAN_GAGAL_UMUM = 'Permintaan belum berhasil. Coba lagi.';
// 409 TANGGAL_BERUBAH: layar sudah memuat ulang sendiri, jadi ajakan "muat ulang" dari server tidak dipakai.
export const PESAN_TANGGAL_BERUBAH = (
  'Tanggal di sekolah sudah berganti, jadi presensi belum tercatat. '
  + 'Keadaan hari ini dimuat ulang; periksa dulu sebelum menekan tombol lagi.'
);
export const PESAN_HASIL_TIDAK_PASTI = (
  'Koneksi terputus atau server tidak menjawab dengan pasti, jadi perubahan mungkin sudah tersimpan. '
  + 'Data dimuat ulang; periksa dulu sebelum mengulang.'
);

// Gerbang fitur mati menjawab 403 dengan `kode: "FITUR_TIDAK_AKTIF"` dan `fitur: "<kunci>"` (operasional.MD backend 38.1).
// Server yang belum diperbarui hanya mengirim pesan "Fitur presensi_pegawai tidak aktif untuk sekolah ini." tanpa kode:
// pencocokan pesan itu dipertahankan sebagai cadangan.
const KODE_FITUR_MATI = 'FITUR_TIDAK_AKTIF';
const KUNCI_FITUR = 'presensi_pegawai';
const POLA_FITUR_MATI = /^Fitur presensi_pegawai tidak aktif untuk sekolah ini\.?$/i;
const KODE_MASUK_ULANG = Object.freeze(['SESI_WEB_DIPERLUKAN', 'SESI_PRESENSI_SAJA']);

// Dipakai hanya bila server menolak dengan kode ini tanpa `msg`.
const PESAN_PER_KODE = Object.freeze({
  BELUM_WAKTU_MASUK: 'Presensi masuk belum dibuka.',
  LEWAT_BATAS_PRESENSI: 'Batas presensi masuk hari ini sudah lewat.',
  BELUM_JAM_PULANG: 'Belum jam pulang. Presensi pulang dapat dicatat sesudah jam pulang.',
  LOKASI_WAJIB: 'Lokasi wajib disertakan untuk presensi.',
  LOKASI_TIDAK_AKURAT: 'Lokasi kurang akurat untuk presensi.',
  DI_LUAR_AREA: 'Perangkat berada di luar area sekolah.',
});

/**
 * Membaca galat axios menjadi keterangan tunggal untuk layar:
 * `pesan` teks yang ditampilkan (teks server bila ada), `status`, `kode`, `fitur` (kunci fitur dari gerbang fitur
 * mati, bila ada), `jedaMs` (429), `fiturMati` (403 fitur presensi belum menyala), `perluMasukUlang` (sesi bukan sesi web presensi), `hasilTidakPasti`, dan `tanpaUlang` (4xx).
 */
export function bacaGalat(galat) {
  const { hasilTidakPasti, status, data, kode } = klasifikasiHasilTidakPasti(galat);
  const msg = teksServerAman(data?.msg) ?? teksServerAman(data?.message);
  const info = {
    pesan: msg ?? PESAN_PER_KODE[kode] ?? PESAN_GAGAL_UMUM,
    status,
    kode,
    fitur: null,
    jedaMs: null,
    fiturMati: false,
    perluMasukUlang: false,
    hasilTidakPasti,
    tanpaUlang: status !== null && status >= 400 && status < 500,
  };
  if (status === 429) {
    info.pesan = PESAN_TERLALU_SERING;
    info.jedaMs = jedaDariRetryAfter(galat?.response?.headers);
  } else if (status === 403) {
    info.perluMasukUlang = KODE_MASUK_ULANG.includes(kode);
    // Penentu utama: `kode === 'FITUR_TIDAK_AKTIF'` (atau `fitur === 'presensi_pegawai'`). `fitur` dibawa apa adanya supaya
    // gerbang fitur lain memakai bentuk yang sama; layar presensi hanya menandai fitur mati bila fiturnya presensi
    // (atau tidak disebut), jadi gerbang fitur lain tidak tampil sebagai "Presensi belum diaktifkan".
    // Cadangan untuk server lama tanpa `kode`: pesan gerbang fitur presensi. 403 lain ("Akses ditolak", "Forbidden: ...",
    // "Sekolah tidak terverifikasi") adalah galat akses biasa dan tampil dengan msg server.
    info.fitur = typeof data?.fitur === 'string' && data.fitur.trim() !== '' ? data.fitur.trim() : null;
    const gerbangFitur = kode === KODE_FITUR_MATI || info.fitur === KUNCI_FITUR;
    // Cadangan pesan HANYA untuk respons tanpa kode dan tanpa kunci fitur (server lama). Respons berkode lain, mis.
    // AKSES_DITOLAK, tetap galat akses walau pesannya kebetulan menyebut presensi_pegawai.
    const responsLama = kode === null && info.fitur === null;
    info.fiturMati = !info.perluMasukUlang && (
      gerbangFitur ? (info.fitur === null || info.fitur === KUNCI_FITUR) : (responsLama && POLA_FITUR_MATI.test(msg ?? ''))
    );
  } else if (status === 503) {
    info.pesan = PESAN_LAYANAN_TIDAK_TERSEDIA;
  } else if (status === null && !galat?.tanpaKirim) {
    info.pesan = PESAN_MUAT_GAGAL;
  }
  return info;
}

/**
 * Teks galat untuk layar mutasi. 503 menampilkan pesan layanan tidak tersedia (sama di semua layar); 5xx lain dan
 * putus jaringan menampilkan pesan hasil belum pasti; sisanya `msg` server. Layar tetap memuat ulang data bila
 * `info.hasilTidakPasti` (termasuk 503).
 */
export const pesanGalatTulis = (info) => (
  info.hasilTidakPasti && info.status !== 503 ? PESAN_HASIL_TIDAK_PASTI : info.pesan
);

/** Galat kueri baca: membawa keterangan `bacaGalat` supaya layar dan `retry` tidak membaca ulang respons mentah. */
const galatKueri = (galat) => {
  const info = bacaGalat(galat);
  return Object.assign(new Error(info.pesan), { pesanPengguna: info.pesan, ...info });
};

/** `retry` kueri: jawaban 4xx dan bentuk asing tidak berubah bila diulang. */
export const ulangiMuat = (jumlahGagal, galat) => !galat?.tanpaUlang && jumlahGagal < 3;

const bentukAsing = () => Object.assign(new Error(PESAN_BENTUK_ASING), {
  pesanPengguna: PESAN_BENTUK_ASING, tanpaUlang: true, status: null, fiturMati: false, perluMasukUlang: false,
});

const adalahObjek = (nilai) => nilai !== null && typeof nilai === 'object' && !Array.isArray(nilai);

/** `lengkapi(data, meta)`: rute yang jawabannya juga membawa keterangan di `meta`. */
async function baca(permintaan, periksa, lengkapi = (data) => data) {
  let respons;
  try {
    respons = await permintaan;
  } catch (galat) {
    throw galatKueri(galat);
  }
  const data = respons?.data?.data;
  if (!periksa(data)) throw bentukAsing();
  return lengkapi(data, respons.data.meta);
}

/** Penulisan: galat axios dibiarkan apa adanya (dibaca `bacaGalat`); 2xx berbentuk asing menjadi hasil belum pasti. */
async function tulis(permintaan, periksa) {
  const respons = await permintaan;
  const data = respons?.data?.data;
  if (!periksa(data)) throw new Error(PESAN_BENTUK_ASING);
  return data;
}

const punyaRetryAfter = (headers) => {
  const nilai = typeof headers?.get === 'function' ? headers.get('retry-after') : (headers?.['retry-after'] ?? headers?.['Retry-After']);
  return nilai !== null && nilai !== undefined && String(nilai).trim() !== '';
};

/**
 * Galat bacaan ringkasan kepala sekolah (terlambat, tren). Selain `galatKueri`:
 *  - 403 akses (bukan sakelar fitur mati, bukan masuk ulang) = persona dicabut: `info.tanpaAkses`, sama dengan rute kepsek
 *    lain, supaya `useArahkanBilaTerlarang` membuang cache privat dan mengalihkan ke halaman terlarang.
 *  - 503 dengan Retry-After membawa `jedaMs` (tenggat baca dicatat pemanggil); tanpa header tetap tanpa jeda.
 */
const galatKueriRingkasan = (galat) => {
  const hasil = galatKueri(galat);
  if (hasil.status === 503 && punyaRetryAfter(galat?.response?.headers)) hasil.jedaMs = jedaDariRetryAfter(galat.response.headers);
  if (hasil.status === 403 && !hasil.fiturMati && !hasil.perluMasukUlang) hasil.info = { tanpaAkses: true };
  return hasil;
};

/**
 * Seperti `baca`, tetapi jawabannya boleh berpembungkus `{ data }` atau berupa objek di tingkat atas (rute rentang K3 pernah
 * menjawab tanpa pembungkus). Kandidat pertama yang lolos pemeriksaan bentuk dipakai; selain itu bentuk asing.
 */
async function bacaToleran(permintaan, periksa, lengkapi = (data) => data) {
  let respons;
  try {
    respons = await permintaan;
  } catch (galat) {
    throw galatKueriRingkasan(galat);
  }
  const badan = respons?.data;
  const cocok = [badan?.data, badan].find((kandidat) => periksa(kandidat));
  if (cocok === undefined) throw bentukAsing();
  return lengkapi(cocok, badan?.meta);
}

const punyaKeadaan = (d) => adalahObjek(d) && typeof d.keadaan === 'string';
const punyaDaftar = (d) => adalahObjek(d) && Array.isArray(d.daftar);

// Pegawai (portal presensi pegawai)
export const ambilHariIni = (klien) => baca(klien.get(`${JALUR.pegawai}/hari-ini`), punyaKeadaan);
export const kirimMasuk = (klien, badan) => tulis(klien.post(`${JALUR.pegawai}/masuk`, badan ?? {}), punyaKeadaan);
export const kirimPulang = (klien, badan) => tulis(klien.post(`${JALUR.pegawai}/pulang`, badan ?? {}), punyaKeadaan);
export const ambilRiwayatSaya = (klien, bulan) => (
  baca(klien.get(`${JALUR.pegawai}/riwayat`, { params: { bulan } }), punyaDaftar, denganPresensiMulai)
);

// Kepala sekolah
export const ambilRekap = (klien, tanggal) => (
  baca(
    klien.get(JALUR.kepala, { params: tanggal ? { tanggal } : undefined }),
    (d) => punyaDaftar(d) && adalahObjek(d.ringkasan),
    denganPresensiMulai,
  )
);
export const ambilRiwayatPegawai = (klien, { pegawaiId, dari, sampai }) => baca(
  klien.get(`${JALUR.kepala}/riwayat`, { params: { pegawai_id: pegawaiId, dari, sampai } }),
  punyaDaftar,
  denganPresensiMulai,
);
/** GET /kehadiran-pegawai/terlambat?hari=: pegawai yang terlambat dalam `hari` hari (bawaan 14). */
export const ambilTerlambat = (klien, hari = 14, signal) => bacaToleran(
  klien.get(`${JALUR.kepala}/terlambat`, { params: { hari }, ...(signal ? { signal } : {}) }),
  (d) => punyaDaftar(d),
  denganPresensiMulai,
);
/** GET /kehadiran-pegawai/tren?hari=: titik harian guru dan staf (bawaan 7). */
export const ambilTrenPegawai = (klien, hari = 7, signal) => bacaToleran(
  klien.get(`${JALUR.kepala}/tren`, { params: { hari }, ...(signal ? { signal } : {}) }),
  (d) => adalahObjek(d) && Array.isArray(d.titik),
);
export const kirimKoreksi = (klien, badan) => tulis(klien.post(`${JALUR.kepala}/koreksi`, badan), adalahObjek);

// Admin sekolah
const satu = (id) => `${JALUR.admin}/jam-kerja/${encodeURIComponent(id)}`;
export const ambilPengaturan = (klien) => baca(klien.get(`${JALUR.admin}/pengaturan`), adalahObjek);
export const simpanPengaturan = (klien, badan) => tulis(klien.put(`${JALUR.admin}/pengaturan`, badan), adalahObjek);
export const ambilJamKerja = (klien) => baca(klien.get(`${JALUR.admin}/jam-kerja`), Array.isArray);
export const tambahJamKerja = (klien, badan) => tulis(klien.post(`${JALUR.admin}/jam-kerja`, badan), adalahObjek);
export const ubahJamKerja = (klien, id, badan) => tulis(klien.put(satu(id), badan), adalahObjek);
/** DELETE menjawab 204 tanpa badan: berhasil bila tidak melempar galat. */
export async function hapusJamKerja(klien, id) {
  await klien.delete(satu(id));
  return null;
}
