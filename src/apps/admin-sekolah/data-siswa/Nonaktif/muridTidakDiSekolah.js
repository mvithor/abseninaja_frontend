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
  ALASAN_KELUAR_MURID,
  ALASAN_NONAKTIF_MURID,
  KODE_GALAT_STATUS_MURID,
  PESAN_PKL_GAGAL_SERVER,
  STATUS_MURID,
  TINDAKAN_STATUS_MURID,
  labelAlasanMurid,
  luruskanPeringatanPkl,
} from '../statusMurid.js';
import {
  OPSI_MUTASI_TANPA_JEDA,
  adalahEndpointBelumAda,
  klasifikasiHasilTidakPasti,
  teksServerAman,
} from '../../../../utils/hasilTidakPasti.js';

export const STATUS_FILTER_MURID = Object.freeze([
  Object.freeze({ nilai: '', label: 'Semua Status' }),
  Object.freeze({ nilai: STATUS_MURID.NONAKTIF, label: 'Nonaktif Sementara' }),
  Object.freeze({ nilai: STATUS_MURID.MUTASI_KELUAR, label: 'Keluar dari Sekolah' }),
]);

export const OPSI_MUTASI_AKTIFKAN_MURID = OPSI_MUTASI_TANPA_JEDA;

export const PESAN_DAFTAR_BELUM_TERSEDIA = 'Halaman daftar murid tidak di sekolah belum tersedia di server ini.';
export const PESAN_AKTIFKAN_BELUM_TERSEDIA = 'Layanan pengaktifan murid belum tersedia di server ini.';

export const PESAN_HASIL_AKTIFKAN_TIDAK_PASTI = (
  'Hasil pengaktifan kembali murid belum dapat dipastikan karena koneksi terputus atau server tidak menjawab. '
  + 'Muat ulang daftar murid sebelum mencoba lagi.'
);

export const PESAN_CACHE_GAGAL_BAWAAN = (
  'Murid sudah diaktifkan, tetapi pembaruan hak akses belum berhasil (perubahan dapat tertunda hingga satu menit).'
);

/**
 * Peringatan PKL khusus untuk "Aktifkan kembali" / "Terima kembali" (`POST /siswa/:id/aktifkan`).
 * Setelah murid aktif kembali, baris murid keluar dari daftar "Murid Tidak di Sekolah" dan layar daftar murid
 * aktif tidak memiliki tombol pengaktifan ulang. Menurut backend (`pkl-slot-service.js`, `pkl-placement-service.js`,
 * `keputusan-kajur-service.js`, `layanan-status-murid.js` 682ee2c), pemilihan mitra tetap memakai hitungan slot
 * sebenarnya, dan rasio kapasitas pada data mitra dihitung ulang saat penempatan PKL di mitra itu dibuat, diubah,
 * atau dibatalkan, atau saat status murid berubah lagi.
 */
export const PESAN_PKL_GAGAL_AKTIFKAN = (
  'Rasio kapasitas mitra PKL belum berhasil diperbarui. '
  + 'Pemilihan mitra PKL tetap memakai hitungan slot sebenarnya; '
  + 'rasio pada data mitra dihitung ulang saat penempatan PKL di mitra itu dibuat, diubah, atau dibatalkan, '
  + 'atau saat status murid berubah lagi.'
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

/**
 * Backend lama (`origin/main`) belum punya `GET /siswa/nonaktif`: permintaan jatuh ke `GET /siswa/:id` dan dijawab
 * `400 { msg: 'ID tidak valid.' }` tanpa `kode`, atau 404 umum. Backend d756b29 tidak pernah memakai teks itu di rute ini
 * (validasi `daftarSchema` memakai pesan Joi lain).
 */
export function daftarMuridTidakDiSekolahBelumTersedia(galat) {
  if (adalahEndpointBelumAda(galat)) return true;
  const respons = galat?.response;
  if (!respons || respons.status !== 400) return false;
  const data = adalahObjekBiasa(respons.data) ? respons.data : null;
  return !teksTerisi(data?.kode) && teksTerisi(data?.msg) === 'ID tidak valid.';
}

/** Membaca pesan galat pemuatan daftar murid tidak di sekolah, termasuk backend lama. */
export function bacaGalatDaftarMuridTidakDiSekolah(galat) {
  if (!galat) return '';
  if (daftarMuridTidakDiSekolahBelumTersedia(galat)) return PESAN_DAFTAR_BELUM_TERSEDIA;
  if (typeof galat === 'object' && !galat.response) {
    return 'Gagal terhubung ke server. Periksa koneksi jaringan lalu coba muat ulang.';
  }
  const data = adalahObjekBiasa(galat?.response?.data) ? galat.response.data : null;
  const pesanServer = teksServerAman(data?.msg) ?? teksServerAman(data?.message) ?? teksServerAman(rangkumErrors(data?.errors));
  if (pesanServer) return pesanServer;
  return 'Terjadi kesalahan saat memuat daftar murid tidak di sekolah.';
}

/**
 * Isi tabel yang boleh ditampilkan (A-M5). Data hanya disebut "kosong" bila kueri untuk saringan saat ini
 * benar-benar berhasil dijawab server. Saat luring, kueri dijeda (`fetchStatus: 'paused'`) dan tidak boleh
 * menampilkan "tidak ada murid"; data saringan sebelumnya (`isPlaceholderData`) ditandai, bukan disajikan
 * seolah hasil saringan baru.
 * @returns {{ jenis: 'memuat'|'luring'|'galat'|'kosong'|'data', baris: Array, basi: boolean, pesan: string }}
 */
export function keadaanTampilDaftarMuridTidakDiSekolah({
  data = null,
  status = 'pending',
  fetchStatus = 'idle',
  isPlaceholderData = false,
  error = null,
} = {}) {
  const baris = Array.isArray(data?.data) ? data.data : [];
  if (status === 'error' && !isPlaceholderData) {
    return { jenis: 'galat', baris: [], basi: false, pesan: bacaGalatDaftarMuridTidakDiSekolah(error) };
  }
  const luring = fetchStatus === 'paused';
  if (isPlaceholderData || status !== 'success') {
    if (luring) {
      return {
        jenis: 'luring',
        baris: [],
        basi: false,
        pesan: 'Perangkat sedang luring. Daftar untuk pencarian atau saringan ini belum dimuat; sambungkan internet untuk melihatnya.',
      };
    }
    return { jenis: 'memuat', baris: [], basi: false, pesan: '' };
  }
  const basi = luring;
  if (baris.length === 0) {
    return {
      jenis: 'kosong',
      baris: [],
      basi,
      pesan: basi ? 'Perangkat sedang luring; daftar terakhir yang berhasil dimuat kosong.' : '',
    };
  }
  return {
    jenis: 'data',
    baris,
    basi,
    pesan: basi ? 'Perangkat sedang luring; daftar di bawah adalah data terakhir yang berhasil dimuat.' : '',
  };
}

/**
 * Aksi pada baris "Murid Tidak di Sekolah" sesuai matriks transisi `tentukanTransisi` (d756b29):
 * - nonaktif: ulangi penonaktifan (nop + efek), keluarkan (eskalasi), aktifkan kembali;
 * - mutasi_keluar: ulangi pengeluaran (nop + efek), terima kembali (konfirmasi). Nonaktifkan ditolak server (409).
 */
export function aksiBarisMuridTidakDiSekolah(item) {
  const nama = teksTerisi(item?.nama) ?? 'murid';
  if (item?.status === STATUS_MURID.NONAKTIF) {
    return [
      Object.freeze({
        jenis: 'status', tindakan: TINDAKAN_STATUS_MURID.NONAKTIFKAN, ulang: true, ikon: 'ulang',
        label: 'Ulangi penonaktifan', ariaLabel: `Ulangi penonaktifan ${nama}`,
      }),
      Object.freeze({
        jenis: 'status', tindakan: TINDAKAN_STATUS_MURID.KELUARKAN, ulang: false, ikon: 'keluarkan',
        label: 'Keluarkan dari sekolah', ariaLabel: `Keluarkan dari sekolah ${nama}`,
      }),
      Object.freeze({
        jenis: 'aktifkan', tindakan: null, ulang: false, ikon: 'aktifkan',
        label: 'Aktifkan kembali', ariaLabel: `Aktifkan kembali ${nama}`,
      }),
    ];
  }
  if (item?.status === STATUS_MURID.MUTASI_KELUAR) {
    return [
      Object.freeze({
        jenis: 'status', tindakan: TINDAKAN_STATUS_MURID.KELUARKAN, ulang: true, ikon: 'ulang',
        label: 'Ulangi pengeluaran', ariaLabel: `Ulangi pengeluaran ${nama}`,
      }),
      Object.freeze({
        jenis: 'aktifkan', tindakan: null, ulang: false, ikon: 'aktifkan',
        label: 'Terima kembali', ariaLabel: `Terima kembali ${nama}`,
      }),
    ];
  }
  return [];
}

/**
 * Nilai awal alasan dan catatan untuk pengulangan: alasan dan catatan baris bila sah untuk tindakan,
 * selain itu kosong (admin memilih). Eskalasi (nonaktif ke keluar) selalu kosong karena alasan keluar berbeda.
 */
export function nilaiAwalStatusDariBaris(item, { tindakan, ulang = false } = {}) {
  if (!ulang) return { alasanKode: '', catatan: '' };
  const daftar = tindakan === TINDAKAN_STATUS_MURID.NONAKTIFKAN ? ALASAN_NONAKTIF_MURID : ALASAN_KELUAR_MURID;
  const kode = teksTerisi(item?.alasan_kode);
  if (!kode || !daftar.some((a) => a.kode === kode)) return { alasanKode: '', catatan: '' };
  return { alasanKode: kode, catatan: typeof item?.catatan_nonaktif === 'string' ? item.catatan_nonaktif : '' };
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
  const info = klasifikasiHasilTidakPasti(galat);
  const { status, data } = info;

  if (info.hasilTidakPasti) {
    return {
      jenis: 'HASIL_TIDAK_PASTI',
      status,
      kode: null,
      pesan: PESAN_HASIL_AKTIFKAN_TIDAK_PASTI,
      hasilTidakPasti: true,
      muatUlang: true,
    };
  }

  if (adalahEndpointBelumAda(galat)) {
    return {
      jenis: 'BELUM_TERSEDIA',
      status,
      kode: null,
      pesan: PESAN_AKTIFKAN_BELUM_TERSEDIA,
      hasilTidakPasti: false,
      muatUlang: false,
    };
  }

  const kode = teksTerisi(data?.kode);
  const pesanServer = teksServerAman(data?.msg) ?? teksServerAman(data?.message) ?? teksServerAman(rangkumErrors(data?.errors));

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
      muatUlang: true,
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

  return {
    jenis: 'GALAT',
    status,
    kode,
    pesan: pesanServer ?? (galat?.tanpaKirim ? teksTerisi(galat.message) : null) ?? pesanBawaan,
    hasilTidakPasti: false,
    muatUlang: status === 404,
  };
}

const luruskanPeringatanAktifkan = (teks) => {
  const dasar = luruskanPeringatanPkl(teks);
  if (!dasar) return null;
  return dasar.includes(PESAN_PKL_GAGAL_SERVER)
    ? dasar.replaceAll(PESAN_PKL_GAGAL_SERVER, PESAN_PKL_GAGAL_AKTIFKAN)
    : dasar;
};

/**
 * Membaca respons sukses `POST /siswa/:id/aktifkan`.
 * Mengumpulkan seluruh peringatan menetap dari `peringatan`, `data.peringatan_pkl`,
 * `data.pkl_gagal`, dan `data.efek.cache_gagal` tanpa menghilangkan informasi penting.
 */
export function bacaHasilAktifkanMurid(respons) {
  const body = adalahObjekBiasa(respons) ? respons : {};
  const pesan = teksTerisi(body.msg) ?? teksTerisi(body.message) ?? 'Murid berhasil diaktifkan kembali.';
  const peringatanUtama = luruskanPeringatanAktifkan(body.peringatan);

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
  if (
    pklGagal
    && (!peringatanUtama || (!peringatanUtama.includes(PESAN_PKL_GAGAL_AKTIFKAN) && !/rasio kapasitas mitra pkl/i.test(peringatanUtama)))
  ) {
    daftarPeringatan.push(PESAN_PKL_GAGAL_AKTIFKAN);
  }
  if (cacheGagal && (!peringatanUtama || !/pembaruan hak akses/i.test(peringatanUtama))) {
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

/**
 * Variabel kirim dialog aktifkan (M2): `konfirmasi: true` HANYA bila dialog memang meminta konfirmasi dan admin
 * mencentangnya; kelas tujuan sebagai angka atau `null` (memakai kelas terakhir).
 */
export function variabelKirimAktifkan({ murid, kelasId = '', butuhKonfirmasi = false, sudahKonfirmasi = false } = {}) {
  if (!murid || typeof murid.id !== 'string') return null;
  const kelasAngka = keBilanganBulatPositif(kelasId);
  return {
    id: murid.id,
    nama: teksTerisi(murid.nama) ?? '',
    kelasId: kelasAngka,
    konfirmasi: butuhKonfirmasi === true && sudahKonfirmasi === true,
  };
}

/**
 * Kebijakan ulang kueri daftar: jawaban 4xx (termasuk backend lama "ID tidak valid.") tidak berubah bila diulang,
 * jadi langsung ditampilkan; galat jaringan dan 5xx diulang paling banyak dua kali.
 */
export function ulangiMuatDaftarMuridTidakDiSekolah(jumlahGagal, galat) {
  const status = galat?.response?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) return false;
  return jumlahGagal < 2;
}
