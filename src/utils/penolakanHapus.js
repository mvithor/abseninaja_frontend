/**
 * Pembaca murni badan penolakan dan hasil penghapusan dari backend (baru maupun lama).
 * Tanpa impor React/MUI/axios supaya dapat diuji langsung dengan `node --test`.
 */

export const KODE_PENOLAKAN_HAPUS = Object.freeze({
  KONFIRMASI_NAMA_SALAH: 'KONFIRMASI_NAMA_SALAH',
  PUNYA_JEJAK: 'PUNYA_JEJAK',
  HAPUS_DIRI_SENDIRI: 'HAPUS_DIRI_SENDIRI',
  AKUN_PUNYA_PROFIL_LAIN: 'AKUN_PUNYA_PROFIL_LAIN',
  ADMIN_TERAKHIR: 'ADMIN_TERAKHIR',
  LAD_TERDAFTAR: 'LAD_TERDAFTAR',
  SEDANG_DIPROSES: 'SEDANG_DIPROSES',
  TIDAK_DITEMUKAN: 'TIDAK_DITEMUKAN',
  DATA_TIDAK_DITEMUKAN: 'DATA_TIDAK_DITEMUKAN',
  SEKOLAH_TIDAK_DITENTUKAN: 'SEKOLAH_TIDAK_DITENTUKAN',
});

export const SARAN_HAPUS = Object.freeze({
  NONAKTIFKAN: 'NONAKTIFKAN',
  KELUARKAN_DARI_SEKOLAH: 'KELUARKAN_DARI_SEKOLAH',
});

export const INFO_SARAN_HAPUS = Object.freeze({
  [SARAN_HAPUS.NONAKTIFKAN]: Object.freeze({
    kode: SARAN_HAPUS.NONAKTIFKAN,
    label: 'Nonaktifkan',
    teks: 'Nonaktifkan sebagai gantinya agar riwayat tetap tersimpan.',
  }),
  [SARAN_HAPUS.KELUARKAN_DARI_SEKOLAH]: Object.freeze({
    kode: SARAN_HAPUS.KELUARKAN_DARI_SEKOLAH,
    label: 'Keluarkan dari sekolah',
    teks: 'Keluarkan murid dari sekolah agar riwayat tetap tersimpan.',
  }),
});

export const LABEL_KATEGORI_HAPUS = Object.freeze({
  KEHADIRAN: 'Kehadiran',
  NILAI_DAN_TUGAS: 'Nilai dan tugas',
  PERIZINAN: 'Perizinan',
  RIWAYAT_KELAS: 'Riwayat kelas',
  PRESTASI: 'Prestasi',
  EKSKUL: 'Ekstrakurikuler',
  PKL: 'PKL',
  PENUGASAN: 'Penugasan',
  KANTIN: 'Kantin',
  AKTIVITAS_AKUN: 'Aktivitas akun',
});

export const PESAN_TANPA_RESPONS = (
  'Hasil penghapusan belum dapat dipastikan. Muat ulang daftar sebelum mencoba lagi.'
);

const PESAN_BAWAAN_KODE = Object.freeze({
  [KODE_PENOLAKAN_HAPUS.KONFIRMASI_NAMA_SALAH]:
    'Nama yang diketik tidak cocok. Ketik nama persis seperti tampil di daftar untuk menghapus.',
  [KODE_PENOLAKAN_HAPUS.PUNYA_JEJAK]: 'Data tidak dapat dihapus karena sudah memiliki riwayat.',
  [KODE_PENOLAKAN_HAPUS.HAPUS_DIRI_SENDIRI]: 'Akun sendiri tidak dapat dihapus.',
  [KODE_PENOLAKAN_HAPUS.AKUN_PUNYA_PROFIL_LAIN]:
    'Akun ini masih memiliki peran lain, sehingga tidak dapat dihapus dari sini.',
  [KODE_PENOLAKAN_HAPUS.ADMIN_TERAKHIR]: 'Admin sekolah aktif terakhir tidak dapat dihapus.',
  [KODE_PENOLAKAN_HAPUS.LAD_TERDAFTAR]:
    'Akun ini terdaftar di Analitik Pembelajaran dan tidak dapat dihapus.',
  [KODE_PENOLAKAN_HAPUS.SEDANG_DIPROSES]: 'Data sedang diproses. Coba lagi sebentar lagi.',
  [KODE_PENOLAKAN_HAPUS.TIDAK_DITEMUKAN]: 'Data tidak ditemukan.',
  [KODE_PENOLAKAN_HAPUS.DATA_TIDAK_DITEMUKAN]: 'Data tidak ditemukan.',
  [KODE_PENOLAKAN_HAPUS.SEKOLAH_TIDAK_DITENTUKAN]:
    'Tindakan ini hanya dapat dilakukan oleh admin sekolah.',
});

const PESAN_BAWAAN_UMUM = 'Penghapusan tidak dapat dilakukan.';
const PESAN_SUKSES_BAWAAN = 'Data berhasil dihapus.';
const PENANDA_TERBACA = Symbol('penolakanHapusTerbaca');

const teksTerisi = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai : null);

const adalahObjekBiasa = (nilai) => (
  nilai !== null
  && typeof nilai === 'object'
  && !Array.isArray(nilai)
  && !(nilai instanceof Error)
);

/** Memetakan larik kode kategori publik ke `{ kode, label }`; nilai tak dikenal dan duplikat diabaikan. */
export function bacaKategoriHapus(daftar) {
  if (!Array.isArray(daftar)) return [];
  const hasil = [];
  const sudah = new Set();
  for (const item of daftar) {
    if (typeof item !== 'string') continue;
    const kode = item.trim();
    if (!Object.hasOwn(LABEL_KATEGORI_HAPUS, kode) || sudah.has(kode)) continue;
    sudah.add(kode);
    hasil.push({ kode, label: LABEL_KATEGORI_HAPUS[kode] });
  }
  return hasil;
}

/** Membaca informasi saran yang dikenali; mengembalikan null untuk nilai kosong atau tak dikenal. */
export function bacaSaranHapus(saran) {
  if (typeof saran !== 'string') return null;
  const kode = saran.trim();
  return Object.hasOwn(INFO_SARAN_HAPUS, kode) ? INFO_SARAN_HAPUS[kode] : null;
}

const punyaKunciBadanGalat = (obj) => (
  'msg' in obj || 'message' in obj || 'kode' in obj || 'alasan' in obj || 'saran' in obj || 'kategori' in obj
);

const ambilSumberRespons = (galat) => {
  if (galat && typeof galat === 'object' && 'response' in galat) {
    if (galat.response && typeof galat.response === 'object') {
      const status = typeof galat.response.status === 'number' ? galat.response.status : null;
      const data = adalahObjekBiasa(galat.response.data) ? galat.response.data : null;
      return { adaRespons: true, status, data };
    }
    return { adaRespons: false, status: null, data: null };
  }
  if (galat instanceof Error) {
    return { adaRespons: false, status: null, data: null };
  }
  if (adalahObjekBiasa(galat) && (galat.isAxiosError === true || ('request' in galat && !punyaKunciBadanGalat(galat)))) {
    return { adaRespons: false, status: null, data: null };
  }
  if (adalahObjekBiasa(galat) && !punyaKunciBadanGalat(galat) && 'data' in galat) {
    const status = typeof galat.status === 'number' ? galat.status : null;
    const data = adalahObjekBiasa(galat.data) ? galat.data : null;
    return { adaRespons: true, status, data };
  }
  if (adalahObjekBiasa(galat)) {
    const status = typeof galat.status === 'number' ? galat.status : null;
    return { adaRespons: true, status, data: galat };
  }
  return { adaRespons: false, status: null, data: null };
};

/**
 * Membaca galat penghapusan (galat axios, objek respons, badan JSON mentah, atau string).
 * Urutan pesan saat ada respons: `msg` server apa adanya -> `message` server apa adanya -> `opsi.pesanBawaan` -> bawaan kode/status.
 * Saat tidak ada respons server (jaringan atau batas waktu): menandai `hasilTidakPasti: true` dengan `PESAN_TANPA_RESPONS`.
 * Mengembalikan `null` bila `galat` kosong.
 */
export function bacaPenolakanHapus(galat, opsi = {}) {
  if (galat === null || galat === undefined || galat === '') return null;
  if (typeof galat === 'object' && galat[PENANDA_TERBACA]) return galat;

  const pesanBawaanOpsi = teksTerisi(opsi?.pesanBawaan);

  if (typeof galat === 'string') {
    const pesan = teksTerisi(galat);
    if (!pesan) return null;
    return buatHasilPenolakan({
      status: null,
      kode: null,
      alasan: null,
      pesan,
      infoSaran: null,
      kategori: [],
      hasilTidakPasti: false,
    });
  }

  const { adaRespons, status, data } = ambilSumberRespons(galat);
  if (!adaRespons) {
    return buatHasilPenolakan({
      status: null,
      kode: null,
      alasan: null,
      pesan: PESAN_TANPA_RESPONS,
      infoSaran: null,
      kategori: [],
      hasilTidakPasti: true,
    });
  }

  const kodeRaw = teksTerisi(data?.kode)?.trim() ?? null;
  const alasanRaw = teksTerisi(data?.alasan)?.trim() ?? null;
  const kode = kodeRaw ?? alasanRaw;
  const alasan = alasanRaw ?? kodeRaw;

  const infoSaran = bacaSaranHapus(data?.saran);
  const kategori = bacaKategoriHapus(data?.kategori);

  const pesanServer = teksTerisi(data?.msg) ?? teksTerisi(data?.message);
  const pesanDariKode = (kode && Object.hasOwn(PESAN_BAWAAN_KODE, kode)) ? PESAN_BAWAAN_KODE[kode] : null;
  const pesanDariStatus = status === 404
    ? PESAN_BAWAAN_KODE[KODE_PENOLAKAN_HAPUS.TIDAK_DITEMUKAN]
    : status === 403
      ? PESAN_BAWAAN_KODE[KODE_PENOLAKAN_HAPUS.SEKOLAH_TIDAK_DITENTUKAN]
      : null;

  const pesan = pesanServer ?? pesanBawaanOpsi ?? pesanDariKode ?? pesanDariStatus ?? PESAN_BAWAAN_UMUM;

  return buatHasilPenolakan({
    status,
    kode,
    alasan,
    pesan,
    infoSaran,
    kategori,
    hasilTidakPasti: false,
  });
}

function buatHasilPenolakan({ status, kode, alasan, pesan, infoSaran, kategori, hasilTidakPasti }) {
  const adalahTidakDitemukan = (
    status === 404
    || kode === KODE_PENOLAKAN_HAPUS.TIDAK_DITEMUKAN
    || kode === KODE_PENOLAKAN_HAPUS.DATA_TIDAK_DITEMUKAN
  );
  const hasil = {
    status,
    kode,
    alasan,
    pesan,
    saran: infoSaran ? infoSaran.kode : null,
    infoSaran,
    kategori,
    hasilTidakPasti: Boolean(hasilTidakPasti),
    adalahKonfirmasiNamaSalah: kode === KODE_PENOLAKAN_HAPUS.KONFIRMASI_NAMA_SALAH,
    adalahTidakDitemukan,
    adalahSedangDiproses: kode === KODE_PENOLAKAN_HAPUS.SEDANG_DIPROSES,
    adalahDilarangSekolah: kode === KODE_PENOLAKAN_HAPUS.SEKOLAH_TIDAK_DITENTUKAN,
  };
  Object.defineProperty(hasil, PENANDA_TERBACA, { value: true });
  return hasil;
}

/**
 * Membaca badan sukses penghapusan (axios response atau JSON langsung).
 * Mendukung `peringatan` (teks menetap atau null) dan `data.efek` untuk hapus akun.
 */
export function bacaHasilHapus(respons, opsi = {}) {
  const adalahPembungkus = (
    respons !== null
    && typeof respons === 'object'
    && !('msg' in respons || 'message' in respons || 'peringatan' in respons)
    && adalahObjekBiasa(respons.data)
  );
  const body = adalahPembungkus ? respons.data : (adalahObjekBiasa(respons) ? respons : {});
  const pesan = teksTerisi(body.msg)
    ?? teksTerisi(body.message)
    ?? teksTerisi(opsi?.pesanBawaan)
    ?? PESAN_SUKSES_BAWAAN;
  const peringatan = teksTerisi(body.peringatan);
  const efek = adalahObjekBiasa(body.data?.efek) ? body.data.efek : null;
  return { pesan, peringatan, efek };
}

/**
 * Membangun konfigurasi `axiosInstance.delete(url, buatOpsiHapus(nama, params))`.
 * Menempatkan `konfirmasi_nama` hanya di badan JSON dan mencegahnya bocor ke parameter query.
 */
export function buatOpsiHapus(konfirmasiNama, params) {
  const opsi = {
    data: {
      konfirmasi_nama: typeof konfirmasiNama === 'string' ? konfirmasiNama : '',
    },
  };
  if (adalahObjekBiasa(params)) {
    const bersih = { ...params };
    delete bersih.konfirmasi_nama;
    if (Object.keys(bersih).length > 0) opsi.params = bersih;
  }
  return opsi;
}
