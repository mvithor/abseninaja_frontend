/**
 * Logika murni halaman "Murid Tidak di Sekolah" (`GET /api/v1/admin-sekolah/siswa/nonaktif`)
 * dan aksi aktifkan kembali (`POST /api/v1/admin-sekolah/siswa/:id/aktifkan`).
 * Cermin dari `status-siswa-controller.js` dan `layanan-status-murid.js` (komit backend d756b29).
 * Tanpa impor React/MUI/axios agar dapat diuji langsung dengan `node --test`.
 *
 * Catatan keamanan: `alasan_kode` dan `catatan_nonaktif` dapat memuat data kesehatan terbatas.
 * Jangan pernah ditulis ke log, konsol, URL, atau penyimpanan peramban.
 */

import {
  KODE_GALAT_STATUS_MURID,
  PESAN_PKL_GAGAL_BAWAAN,
  STATUS_MURID,
  labelAlasanMurid,
} from '../statusMurid.js';

export const STATUS_FILTER_MURID = Object.freeze([
  Object.freeze({ nilai: '', label: 'Semua Status' }),
  Object.freeze({ nilai: STATUS_MURID.NONAKTIF, label: 'Nonaktif Sementara' }),
  Object.freeze({ nilai: STATUS_MURID.MUTASI_KELUAR, label: 'Keluar dari Sekolah' }),
]);

export const OPSI_MUTASI_AKTIFKAN_MURID = Object.freeze({
  networkMode: 'always',
});

export const PESAN_HASIL_AKTIFKAN_TIDAK_PASTI = (
  'Hasil pengaktifan kembali murid belum dapat dipastikan karena koneksi terputus atau server tidak menjawab. '
  + 'Muat ulang daftar murid sebelum mencoba lagi.'
);

export const PESAN_CACHE_GAGAL_BAWAAN = (
  'Murid sudah diaktifkan, tetapi cache hak akses belum berhasil dibersihkan (perubahan dapat tertunda hingga satu menit).'
);

const BATAS_ID = 2147483647;
const BATAS_LIMIT = 500;
const BATAS_Q = 100;
const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const teksTerisi = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);

const adalahObjekBiasa = (nilai) => (
  nilai !== null
  && typeof nilai === 'object'
  && !Array.isArray(nilai)
  && !(nilai instanceof Error)
);

const keBilanganBulatPositif = (nilai) => {
  if (nilai === null || nilai === undefined || nilai === '') return null;
  const angka = typeof nilai === 'number' ? nilai : Number(String(nilai).trim());
  if (!Number.isInteger(angka) || angka <= 0 || angka > BATAS_ID) return null;
  return angka;
};

const rangkumErrors = (errors) => {
  if (!Array.isArray(errors) || errors.length === 0) return null;
  const bagian = errors
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (adalahObjekBiasa(item)) return teksTerisi(item.msg) ?? teksTerisi(item.message) ?? '';
      return '';
    })
    .filter(Boolean);
  return bagian.length > 0 ? bagian.join(', ') : null;
};

/** Label dan warna chip untuk status murid pada daftar "Murid Tidak di Sekolah". */
export function metaStatusMuridTidakDiSekolah(status) {
  if (status === STATUS_MURID.NONAKTIF) {
    return { label: 'Nonaktif Sementara', warna: 'warning' };
  }
  if (status === STATUS_MURID.MUTASI_KELUAR) {
    return { label: 'Keluar dari Sekolah', warna: 'error' };
  }
  return { label: status || '-', warna: 'default' };
}

/** Label alasan tampilan: memakai `alasan` dari server atau cadangan peta konstanta lokal. */
export function teksAlasanMuridBaris(baris) {
  const dariServer = teksTerisi(baris?.alasan);
  if (dariServer) return dariServer;
  return labelAlasanMurid(baris?.status, baris?.alasan_kode);
}

/**
 * Menyusun parameter kueri untuk `GET /api/v1/admin-sekolah/siswa/nonaktif`.
 * Hanya menyertakan kunci yang diterima `daftarSchema` (`.unknown(false)`):
 * `status`, `q`, `kelas_terakhir_id`, `limit`, `offset`.
 */
export function bangunParamsMuridTidakDiSekolah({
  status = '',
  q = '',
  kelasTerakhirId = '',
  page = 0,
  rowsPerPage = 10,
} = {}) {
  const limitMentah = Number(rowsPerPage);
  const limit = Number.isInteger(limitMentah) && limitMentah >= 1
    ? Math.min(limitMentah, BATAS_LIMIT)
    : 10;
  const halaman = Number.isInteger(Number(page)) && Number(page) >= 0 ? Number(page) : 0;
  const offset = halaman * limit;

  const params = { limit, offset };
  if (status === STATUS_MURID.NONAKTIF || status === STATUS_MURID.MUTASI_KELUAR) {
    params.status = status;
  }
  const kataCari = typeof q === 'string' ? q.trim().slice(0, BATAS_Q) : '';
  if (kataCari !== '') {
    params.q = kataCari;
  }
  const kelasId = keBilanganBulatPositif(kelasTerakhirId);
  if (kelasId !== null) {
    params.kelas_terakhir_id = kelasId;
  }
  return params;
}

/** Membaca respons `{ data, total }` dari `GET /api/v1/admin-sekolah/siswa/nonaktif`. */
export function bacaDaftarMuridTidakDiSekolah(respons) {
  const data = Array.isArray(respons?.data) ? respons.data : [];
  const totalAngka = Number(respons?.total);
  const total = Number.isInteger(totalAngka) && totalAngka >= 0 ? totalAngka : data.length;
  return { data, total };
}

/** Membaca pesan galat pemuatan daftar murid tidak di sekolah, termasuk fallback backend lama (404). */
export function bacaGalatDaftarMuridTidakDiSekolah(galat) {
  const status = galat?.response?.status;
  const data = adalahObjekBiasa(galat?.response?.data) ? galat.response.data : null;
  const pesanServer = teksTerisi(data?.msg) ?? teksTerisi(data?.message) ?? rangkumErrors(data?.errors);
  if (pesanServer) return pesanServer;
  if (status === 404) {
    return 'Halaman daftar murid tidak di sekolah belum tersedia di server ini.';
  }
  if (galat && typeof galat === 'object' && !galat.response) {
    return 'Gagal terhubung ke server. Periksa koneksi jaringan lalu coba muat ulang.';
  }
  return 'Terjadi kesalahan saat memuat daftar murid tidak di sekolah.';
}

/** Apakah murid ini sudah berstatus `mutasi_keluar` sehingga menerima kembali memerlukan konfirmasi khusus. */
export function perluKonfirmasiAwalAktifkan(murid) {
  return murid?.status === STATUS_MURID.MUTASI_KELUAR;
}

/** Apakah murid ini tidak punya `kelas_terakhir_id` sehingga kelas tujuan wajib dipilih. */
export function perluPilihKelasAwalAktifkan(murid) {
  return keBilanganBulatPositif(murid?.kelas_terakhir_id) === null;
}

/**
 * Menyusun badan JSON `POST /api/v1/admin-sekolah/siswa/:id/aktifkan`.
 * Backend memakai Joi `.strict()` dan `.unknown(false)`:
 * - `kelas_id` WAJIB bertipe `number` (bilangan bulat positif <= 2147483647), tidak pernah string;
 * - `konfirmasi` WAJIB bertipe `boolean` (`true`), hanya disertakan bila benar-benar dikonfirmasi.
 */
export function bangunPayloadAktifkanMurid({ kelasId = null, konfirmasi = false } = {}) {
  const payload = {};
  const kelasAngka = keBilanganBulatPositif(kelasId);
  if (kelasAngka !== null) {
    payload.kelas_id = kelasAngka;
  }
  if (konfirmasi === true) {
    payload.konfirmasi = true;
  }
  return payload;
}

/** Menyusun permintaan POST aktifkan kembali murid; `null` bila id tidak valid. */
export function buatPermintaanAktifkanMurid({ id, kelasId = null, konfirmasi = false } = {}) {
  if (typeof id !== 'string' || !POLA_UUID.test(id.trim())) return null;
  return {
    url: `/api/v1/admin-sekolah/siswa/${id.trim()}/aktifkan`,
    data: bangunPayloadAktifkanMurid({ kelasId, konfirmasi }),
  };
}

/**
 * Mengklasifikasikan galat `POST /siswa/:id/aktifkan`.
 * Menangani `KELAS_WAJIB`, `KONFIRMASI_DIPERLUKAN`, `SISWA_SUDAH_KELUAR`, `SISWA_SUDAH_LULUS`,
 * `RIWAYAT_KELAS_BENTROK`, `KELAS_TIDAK_ADA`, `TAHUN_AJARAN_TIDAK_AKTIF`, putus jaringan, dan 404 backend lama.
 */
export function klasifikasiGalatAktifkanMurid(
  galat,
  { pesanBawaan = 'Terjadi kesalahan saat mengaktifkan kembali murid.' } = {},
) {
  const respons = galat?.response;
  const status = typeof respons?.status === 'number' ? respons.status : null;
  const data = adalahObjekBiasa(respons?.data) ? respons.data : null;

  const tanpaRespons = galat !== null && typeof galat === 'object' && !respons;
  if (tanpaRespons || (status !== null && status >= 500 && !data)) {
    return {
      jenis: 'HASIL_TIDAK_PASTI',
      status,
      kode: null,
      pesan: PESAN_HASIL_AKTIFKAN_TIDAK_PASTI,
      hasilTidakPasti: true,
      muatUlang: true,
    };
  }

  const kode = teksTerisi(data?.kode);
  const pesanServer = teksTerisi(data?.msg) ?? teksTerisi(data?.message) ?? rangkumErrors(data?.errors);

  if (kode === KODE_GALAT_STATUS_MURID.KELAS_WAJIB) {
    return {
      jenis: 'KELAS_WAJIB',
      status,
      kode,
      pesan: pesanServer ?? 'Pilih kelas tujuan untuk mengaktifkan kembali murid.',
      hasilTidakPasti: false,
      muatUlang: false,
    };
  }

  if (kode === KODE_GALAT_STATUS_MURID.KONFIRMASI_DIPERLUKAN) {
    return {
      jenis: 'KONFIRMASI_DIPERLUKAN',
      status,
      kode,
      pesan: pesanServer ?? 'Murid ini sudah keluar dari sekolah. Menerima kembali memerlukan konfirmasi.',
      hasilTidakPasti: false,
      muatUlang: false,
    };
  }

  if (kode === KODE_GALAT_STATUS_MURID.SISWA_SUDAH_LULUS) {
    return {
      jenis: 'SISWA_SUDAH_LULUS',
      status,
      kode,
      pesan: pesanServer ?? 'Murid sudah lulus dan tidak dapat diubah statusnya dari sini.',
      hasilTidakPasti: false,
      muatUlang: true,
    };
  }

  if (kode === KODE_GALAT_STATUS_MURID.SISWA_SUDAH_KELUAR) {
    return {
      jenis: 'SISWA_SUDAH_KELUAR',
      status,
      kode,
      pesan: pesanServer ?? 'Murid sudah keluar dari sekolah.',
      hasilTidakPasti: false,
      muatUlang: true,
    };
  }

  if (kode === KODE_GALAT_STATUS_MURID.RIWAYAT_KELAS_BENTROK) {
    return {
      jenis: 'RIWAYAT_KELAS_BENTROK',
      status,
      kode,
      pesan: pesanServer ?? 'Riwayat kelas murid bentrok dengan catatan yang sudah ada. Hubungi pengelola layanan.',
      hasilTidakPasti: false,
      muatUlang: false,
    };
  }

  if (kode === KODE_GALAT_STATUS_MURID.KELAS_TIDAK_ADA) {
    return {
      jenis: 'KELAS_TIDAK_ADA',
      status,
      kode,
      pesan: pesanServer ?? 'Kelas tujuan tidak ditemukan.',
      hasilTidakPasti: false,
      muatUlang: false,
    };
  }

  if (kode === KODE_GALAT_STATUS_MURID.TAHUN_AJARAN_TIDAK_AKTIF) {
    return {
      jenis: 'TAHUN_AJARAN_TIDAK_AKTIF',
      status,
      kode,
      pesan: pesanServer ?? 'Belum ada tahun ajaran aktif untuk menempatkan murid.',
      hasilTidakPasti: false,
      muatUlang: false,
    };
  }

  if (kode === KODE_GALAT_STATUS_MURID.SISWA_TIDAK_ADA) {
    return {
      jenis: 'SISWA_TIDAK_ADA',
      status,
      kode,
      pesan: pesanServer ?? 'Murid tidak ditemukan.',
      hasilTidakPasti: false,
      muatUlang: true,
    };
  }

  if (status === 404 && !kode && !pesanServer) {
    return {
      jenis: 'GALAT',
      status,
      kode: null,
      pesan: 'Layanan pengaktifan murid belum tersedia di server ini atau data murid tidak ditemukan.',
      hasilTidakPasti: false,
      muatUlang: true,
    };
  }

  return {
    jenis: 'GALAT',
    status,
    kode,
    pesan: pesanServer ?? pesanBawaan,
    hasilTidakPasti: false,
    muatUlang: status === 404,
  };
}

/**
 * Membaca respons sukses `POST /siswa/:id/aktifkan`.
 * Mengumpulkan seluruh peringatan menetap dari `peringatan`, `data.peringatan_pkl`,
 * `data.pkl_gagal`, dan `data.efek.cache_gagal` tanpa menghilangkan informasi penting.
 */
export function bacaHasilAktifkanMurid(respons) {
  const body = adalahObjekBiasa(respons) ? respons : {};
  const pesan = teksTerisi(body.msg) ?? teksTerisi(body.message) ?? 'Murid berhasil diaktifkan kembali.';
  const peringatanUtama = teksTerisi(body.peringatan);

  const mitraMelebihi = Number(body.data?.peringatan_pkl?.mitra_melebihi_kapasitas);
  const jumlahMitraMelebihi = Number.isInteger(mitraMelebihi) && mitraMelebihi > 0 ? mitraMelebihi : 0;
  const pklGagal = Boolean(body.data?.pkl_gagal);
  const cacheGagal = Boolean(body.data?.efek?.cache_gagal);

  const daftarPeringatan = [];
  if (peringatanUtama) {
    daftarPeringatan.push(peringatanUtama);
  }
  if (jumlahMitraMelebihi > 0) {
    const teksPkl = `${jumlahMitraMelebihi} mitra PKL melebihi kapasitas akibat penempatan murid ini yang aktif kembali. Penempatan tidak dibatalkan; tinjau kapasitas mitra.`;
    if (!peringatanUtama || !peringatanUtama.includes(String(jumlahMitraMelebihi))) {
      daftarPeringatan.push(teksPkl);
    }
  }
  if (pklGagal && (!peringatanUtama || !/kapasitas mitra PKL/i.test(peringatanUtama))) {
    daftarPeringatan.push(PESAN_PKL_GAGAL_BAWAAN);
  }
  if (cacheGagal && (!peringatanUtama || !/cache hak akses/i.test(peringatanUtama))) {
    daftarPeringatan.push(PESAN_CACHE_GAGAL_BAWAAN);
  }

  return {
    pesan,
    peringatan: peringatanUtama,
    peringatanPkl: jumlahMitraMelebihi > 0 ? { mitra_melebihi_kapasitas: jumlahMitraMelebihi } : null,
    pklGagal,
    cacheGagal,
    daftarPeringatan,
    berubah: body.data?.berubah !== false,
    kelasId: keBilanganBulatPositif(body.data?.kelas_id),
  };
}
