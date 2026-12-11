// Validasi berkas unggahan dan pemetaan galat unggah murni (tanpa impor store/env).

export const BATAS_GAMBAR_BYTE = 12 * 1024 * 1024; // 12 MiB
export const BATAS_DOKUMEN_BYTE = 9_961_472; // 9,5 MiB
export const BATAS_TOTAL_BYTE = 30 * 1024 * 1024; // 30 MiB

export const JEDA_ULANG_MIN_DETIK = 1;
export const JEDA_ULANG_MAKS_DETIK = 30;
export const JEDA_ULANG_BAWAAN_DETIK = 5;

const MIME_KE_INFO = Object.freeze({
  'image/jpeg': { kategori: 'gambar', format: 'jpeg' },
  'image/png': { kategori: 'gambar', format: 'png' },
  'image/webp': { kategori: 'gambar', format: 'webp' },
  'image/heic': { kategori: 'gambar', format: 'heic' },
  'image/heif': { kategori: 'gambar', format: 'heic' },
  'image/heic-sequence': { kategori: 'gambar', format: 'heic' },
  'image/heif-sequence': { kategori: 'gambar', format: 'heic' },
  'application/pdf': { kategori: 'dokumen', format: 'pdf' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    kategori: 'dokumen',
    format: 'docx',
  },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {
    kategori: 'dokumen',
    format: 'xlsx',
  },
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': {
    kategori: 'dokumen',
    format: 'pptx',
  },
});

const EKSTENSI_KE_INFO = Object.freeze({
  jpg: { kategori: 'gambar', format: 'jpeg' },
  jpeg: { kategori: 'gambar', format: 'jpeg' },
  png: { kategori: 'gambar', format: 'png' },
  webp: { kategori: 'gambar', format: 'webp' },
  heic: { kategori: 'gambar', format: 'heic' },
  heif: { kategori: 'gambar', format: 'heic' },
  pdf: { kategori: 'dokumen', format: 'pdf' },
  docx: { kategori: 'dokumen', format: 'docx' },
  xlsx: { kategori: 'dokumen', format: 'xlsx' },
  pptx: { kategori: 'dokumen', format: 'pptx' },
});

// Format tambahan (mis. .xls untuk impor Excel warisan) hanya dikenali bila diminta eksplisit lewat `formatDiizinkan`.
const EKSTRA_MIME_KE_INFO = Object.freeze({
  'application/vnd.ms-excel': { kategori: 'dokumen', format: 'xls' },
});

const EKSTRA_EKSTENSI_KE_INFO = Object.freeze({
  xls: { kategori: 'dokumen', format: 'xls' },
});

const KODE_503_ULANG_OTOMATIS = new Set(['UNGGAHAN_SIBUK', 'KONVERSI_SIBUK']);

const normalisasiMime = (mime) =>
  typeof mime === 'string' ? mime.split(';')[0].trim().toLowerCase() : '';

const ambilEkstensi = (nama) => {
  if (typeof nama !== 'string') return '';
  const titik = nama.lastIndexOf('.');
  if (titik <= 0 || titik === nama.length - 1) return '';
  return nama.slice(titik + 1).trim().toLowerCase();
};

const formatMib = (byte) => {
  const mib = byte / (1024 * 1024);
  if (Number.isInteger(mib)) return `${mib} MiB`;
  return `${Number(mib.toFixed(1)).toString().replace('.', ',')} MiB`;
};

const kecilkanBatas = (batasBawaan, batasPemanggil) => {
  if (typeof batasPemanggil !== 'number' || !Number.isFinite(batasPemanggil) || batasPemanggil <= 0) {
    return batasBawaan;
  }
  return Math.min(batasBawaan, Math.floor(batasPemanggil));
};

/**
 * Mengenali jenis berkas unggahan (gambar atau dokumen).
 * HEIC (serta berkas tanpa MIME atau `application/octet-stream`) dikenali juga lewat ekstensi.
 * Jika peramban melaporkan MIME eksplisit yang tidak didukung (mis. `text/html`), tetap ditolak.
 */
export function deteksiJenisBerkasUnggah(berkas, opsi = {}) {
  if (!berkas || typeof berkas !== 'object') return null;

  const formatSet = Array.isArray(opsi?.formatDiizinkan)
    ? new Set(opsi.formatDiizinkan.map((f) => String(f).toLowerCase()))
    : null;

  const mime = normalisasiMime(berkas.type);
  if (mime && mime !== 'application/octet-stream') {
    const standar = MIME_KE_INFO[mime];
    if (standar) return standar;
    const ekstra = EKSTRA_MIME_KE_INFO[mime];
    if (ekstra && formatSet?.has(ekstra.format)) return ekstra;
    return null;
  }

  const ekstensi = ambilEkstensi(berkas.name);
  if (!ekstensi) return null;
  const standar = EKSTENSI_KE_INFO[ekstensi];
  if (standar) return standar;
  const ekstra = EKSTRA_EKSTENSI_KE_INFO[ekstensi];
  if (ekstra && formatSet?.has(ekstra.format)) return ekstra;
  return null;
}

/**
 * Memvalidasi satu atau beberapa berkas sebelum diunggah ke server.
 * Pemanggil dapat mengecilkan batas ukuran atau membatasi kategori/format/jumlah berkas.
 */
export function validasiBerkasUnggah(daftarBerkas, opsi = {}) {
  const berkasArray =
    daftarBerkas == null
      ? []
      : Array.isArray(daftarBerkas)
        ? daftarBerkas
        : typeof daftarBerkas.length === 'number' && typeof daftarBerkas !== 'string'
          ? Array.from(daftarBerkas)
          : [daftarBerkas];

  const batasGambar = kecilkanBatas(BATAS_GAMBAR_BYTE, opsi.batasGambarByte);
  const batasDokumen = kecilkanBatas(BATAS_DOKUMEN_BYTE, opsi.batasDokumenByte);
  const batasTotal = kecilkanBatas(BATAS_TOTAL_BYTE, opsi.batasTotalByte);
  const kategoriSet = Array.isArray(opsi.kategoriDiizinkan)
    ? new Set(opsi.kategoriDiizinkan)
    : null;
  const formatSet = Array.isArray(opsi.formatDiizinkan)
    ? new Set(opsi.formatDiizinkan.map((f) => String(f).toLowerCase()))
    : null;

  const galat = [];
  let totalByte = 0;

  if (
    typeof opsi.maksJumlah === 'number' &&
    Number.isFinite(opsi.maksJumlah) &&
    opsi.maksJumlah > 0 &&
    berkasArray.length > opsi.maksJumlah
  ) {
    galat.push({
      indeks: null,
      nama: null,
      kode: 'JUMLAH_MELEBIHI_BATAS',
      pesan: `Jumlah berkas maksimal ${opsi.maksJumlah} per unggahan.`,
    });
  }

  berkasArray.forEach((berkas, indeks) => {
    const nama = typeof berkas?.name === 'string' && berkas.name.trim() ? berkas.name.trim() : `Berkas #${indeks + 1}`;
    const info = deteksiJenisBerkasUnggah(berkas, opsi);
    const tipeLolos =
      Boolean(info) &&
      (!kategoriSet || kategoriSet.has(info.kategori)) &&
      (!formatSet || formatSet.has(info.format));

    if (!tipeLolos) {
      galat.push({
        indeks,
        nama,
        kode: 'TIPE_TIDAK_DIDUKUNG',
        pesan: `Format berkas "${nama}" tidak didukung.`,
      });
    }

    const ukuran = berkas?.size;
    if (typeof ukuran !== 'number' || !Number.isFinite(ukuran) || ukuran < 0) {
      galat.push({
        indeks,
        nama,
        kode: 'UKURAN_TIDAK_VALID',
        pesan: `Ukuran berkas "${nama}" tidak dapat dibaca.`,
      });
      return;
    }

    totalByte += ukuran;

    if (info) {
      const batasBerkas = info.kategori === 'gambar' ? batasGambar : batasDokumen;
      if (ukuran > batasBerkas) {
        galat.push({
          indeks,
          nama,
          kode: 'UKURAN_MELEBIHI_BATAS',
          pesan: `Ukuran "${nama}" melebihi batas maksimal ${formatMib(batasBerkas)}.`,
        });
      }
    }
  });

  if (totalByte > batasTotal) {
    galat.push({
      indeks: null,
      nama: null,
      kode: 'UKURAN_TOTAL_MELEBIHI_BATAS',
      pesan: `Total ukuran seluruh berkas melebihi batas maksimal ${formatMib(batasTotal)}.`,
    });
  }

  return {
    valid: galat.length === 0,
    galat,
    pesan: galat[0]?.pesan ?? null,
    totalByte,
  };
}

/**
 * Validasi praktis untuk satu berkas tunggal.
 */
export function validasiSatuBerkasUnggah(berkas, opsi = {}) {
  if (!berkas) {
    return { valid: true, galat: [], pesan: null, totalByte: 0 };
  }
  return validasiBerkasUnggah([berkas], { ...opsi, maksJumlah: 1 });
}

/**
 * Menjepit nilai jeda ulang ke rentang [1, 30] detik (bawaan 5 detik bila tidak valid).
 */
export function jepitJedaDetik(detik, bawaan = JEDA_ULANG_BAWAAN_DETIK) {
  if (typeof detik !== 'number' || !Number.isFinite(detik)) return bawaan;
  const bulat = Math.ceil(detik);
  return Math.min(JEDA_ULANG_MAKS_DETIK, Math.max(JEDA_ULANG_MIN_DETIK, bulat));
}

const ambilHeaderCaseInsensitive = (headers, namaDicari) => {
  if (!headers || typeof headers !== 'object') return undefined;
  if (typeof headers.get === 'function') {
    const nilai = headers.get(namaDicari);
    if (nilai !== undefined && nilai !== null) return nilai;
  }
  const target = namaDicari.toLowerCase();
  for (const kunci of Object.keys(headers)) {
    if (kunci.toLowerCase() === target) {
      return headers[kunci];
    }
  }
  return undefined;
};

/**
 * Membaca header `Retry-After` (detik atau HTTP-date) dan menjepitnya ke 1..30 detik.
 * Mengembalikan `null` bila header tidak ada atau tidak valid.
 */
export function bacaRetryAfterDetik(headers, sekarangMs = Date.now()) {
  const mentah = ambilHeaderCaseInsensitive(headers, 'retry-after');
  if (mentah === undefined || mentah === null) return null;

  const nilai = Array.isArray(mentah) ? mentah[0] : mentah;
  if (typeof nilai === 'number' && Number.isFinite(nilai)) {
    return jepitJedaDetik(nilai);
  }
  if (typeof nilai !== 'string') return null;

  const teks = nilai.trim();
  if (!teks) return null;

  if (/^\d+(?:\.\d+)?$/.test(teks)) {
    return jepitJedaDetik(Number(teks));
  }

  const tanggalMs = Date.parse(teks);
  if (!Number.isNaN(tanggalMs)) {
    const selisihDetik = (tanggalMs - sekarangMs) / 1000;
    return jepitJedaDetik(selisihDetik);
  }

  return null;
}

const ekstrakBadanGalat = (data) => {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { pesanServer: null, kode: null };
  }
  const msg = typeof data.msg === 'string' ? data.msg.trim() : '';
  const message = typeof data.message === 'string' ? data.message.trim() : '';
  const kode = typeof data.kode === 'string' ? data.kode.trim() : '';
  return {
    pesanServer: msg || message || null,
    kode: kode || null,
  };
};

const adalahDibatalkan = (error) =>
  Boolean(
    error &&
      (error.code === 'ERR_CANCELED' ||
        error.name === 'CanceledError' ||
        error.name === 'AbortError' ||
        error.kode === 'DIBATALKAN')
  );

const pesan413Bawaan = (kode) => {
  if (kode === 'UKURAN_MELEBIHI_BATAS') {
    return 'Ukuran berkas melebihi batas yang diizinkan.';
  }
  if (kode === 'UKURAN_TOTAL_MELEBIHI_BATAS') {
    return 'Total ukuran unggahan melebihi batas maksimal 30 MiB.';
  }
  if (kode === 'BATAS_FORMULIR_TERLAMPAUI') {
    return 'Isian formulir melebihi batas yang diizinkan.';
  }
  return 'Ukuran unggahan melebihi batas yang diizinkan.';
};

/** Pesan server (bila ada) disertai peringatan agar daftar diperiksa sebelum mengirim ulang. */
const pesanBelumPasti = (pesanServer, pesanBawaan) => {
  if (!pesanServer) return pesanBawaan;
  if (/periksa daftar/i.test(pesanServer)) return pesanServer;
  return `${pesanServer} Hasilnya belum dapat dipastikan; periksa daftar dulu apakah data sudah tersimpan sebelum mengirim ulang.`;
};

/**
 * Menganalisis galat unggah sesuai kontrak gerbang unggah dan backend lama:
 * menentukan apakah boleh diulang otomatis (hanya 503 `UNGGAHAN_SIBUK` / `KONVERSI_SIBUK`),
 * jeda tunggu, ulang manual, muat ulang data (409 SEMESTER_BERUBAH), dan pesan bersih.
 */
export function analisisGalatUnggah(error, opsi = {}) {
  const sekarangMs = typeof opsi.sekarangMs === 'number' ? opsi.sekarangMs : Date.now();

  if (adalahDibatalkan(error)) {
    return {
      status: null,
      kode: 'DIBATALKAN',
      pesan: 'Unggahan dibatalkan.',
      pesanServer: null,
      ulangOtomatis: false,
      dapatDiulangManual: false,
      hasilTidakPasti: false,
      perluMuatUlang: false,
      dibatalkan: true,
      jedaDetik: null,
      adaHeaderRetryAfter: false,
    };
  }

  const respons = error?.response;
  const status = typeof respons?.status === 'number' ? respons.status : null;

  // Galat jaringan atau batas waktu: hasil di server tidak pasti (POST mungkin sudah tersimpan).
  // JANGAN diulang otomatis; minta periksa daftar dulu sebelum mengirim ulang.
  if (status === null) {
    const waktuHabis = error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT';
    return {
      status: null,
      kode: waktuHabis ? 'WAKTU_HABIS' : 'GALAT_JARINGAN',
      pesan: waktuHabis
        ? 'Unggahan melebihi batas waktu dan hasilnya belum dapat dipastikan. Periksa daftar dulu apakah data sudah tersimpan sebelum mengirim ulang.'
        : 'Koneksi terputus saat mengunggah dan hasilnya belum dapat dipastikan. Periksa daftar dulu apakah data sudah tersimpan sebelum mengirim ulang.',
      pesanServer: null,
      ulangOtomatis: false,
      dapatDiulangManual: true,
      hasilTidakPasti: true,
      perluMuatUlang: false,
      dibatalkan: false,
      jedaDetik: null,
      adaHeaderRetryAfter: false,
    };
  }

  const { pesanServer, kode } = ekstrakBadanGalat(respons.data);
  const jedaHeader = bacaRetryAfterDetik(respons.headers, sekarangMs);
  const adaHeaderRetryAfter = jedaHeader !== null;

  if (status === 503) {
    // Hanya dua kode ini yang pasti dijawab server sebelum penulisan data. `Retry-After` sendiri bukan tandanya:
    // server dan proksi juga mengirimnya untuk 503 yang nasib permintaannya tidak diketahui.
    if (kode !== null && KODE_503_ULANG_OTOMATIS.has(kode)) {
      const pesanBawaan =
        kode === 'KONVERSI_SIBUK'
          ? 'Pemrosesan berkas sedang sibuk. Coba lagi beberapa saat lagi.'
          : 'Server sedang menerima banyak unggahan. Coba lagi dalam beberapa detik.';
      return {
        status,
        kode,
        pesan: pesanServer || pesanBawaan,
        pesanServer,
        ulangOtomatis: true,
        dapatDiulangManual: true,
        hasilTidakPasti: false,
        perluMuatUlang: false,
        dibatalkan: false,
        jedaDetik: jedaHeader ?? JEDA_ULANG_BAWAAN_DETIK,
        adaHeaderRetryAfter,
      };
    }

    return {
      status,
      kode,
      pesan: pesanBelumPasti(
        pesanServer,
        'Layanan sementara tidak merespons dan hasilnya belum dapat dipastikan. Periksa daftar dulu apakah data sudah tersimpan sebelum mengirim ulang.'
      ),
      pesanServer,
      ulangOtomatis: false,
      dapatDiulangManual: true,
      hasilTidakPasti: true,
      perluMuatUlang: false,
      dibatalkan: false,
      jedaDetik: null,
      adaHeaderRetryAfter,
    };
  }

  if (status === 429) {
    const pesanDasar = pesanServer || 'Terlalu banyak unggahan berlangsung bersamaan.';
    const sudahSebutDetik = jedaHeader !== null && /\b\d+\s*detik\b/i.test(pesanDasar);
    const pesan =
      jedaHeader !== null && !sudahSebutDetik
        ? `${pesanDasar} Tunggu ${jedaHeader} detik lalu coba kirim ulang.`
        : pesanDasar;
    return {
      status,
      kode: kode || 'UNGGAHAN_TERLALU_BANYAK',
      pesan,
      pesanServer,
      ulangOtomatis: false,
      dapatDiulangManual: true,
      hasilTidakPasti: false,
      perluMuatUlang: false,
      dibatalkan: false,
      jedaDetik: jedaHeader,
      adaHeaderRetryAfter,
    };
  }

  if (status === 408) {
    return {
      status,
      kode: kode || 'UNGGAHAN_TERLALU_LAMA',
      pesan:
        pesanServer ||
        'Pengiriman berkas terlalu lama. Coba kirim ulang dengan jaringan yang lebih stabil.',
      pesanServer,
      ulangOtomatis: false,
      dapatDiulangManual: true,
      hasilTidakPasti: false,
      perluMuatUlang: false,
      dibatalkan: false,
      jedaDetik: null,
      adaHeaderRetryAfter,
    };
  }

  if (status === 502) {
    // 502 dari proksi (bukan badan JSON server) dapat terjadi sesudah backend memproses data.
    const adalahJsonServer = Boolean(pesanServer || kode);
    return {
      status,
      kode,
      pesan: adalahJsonServer
        ? pesanServer || 'Server sementara tidak merespons. Coba kirim ulang beberapa saat lagi.'
        : 'Server sementara tidak merespons dan hasilnya belum dapat dipastikan. Periksa daftar dulu apakah data sudah tersimpan sebelum mengirim ulang.',
      pesanServer,
      ulangOtomatis: false,
      dapatDiulangManual: true,
      hasilTidakPasti: !adalahJsonServer,
      perluMuatUlang: false,
      dibatalkan: false,
      jedaDetik: null,
      adaHeaderRetryAfter,
    };
  }

  if (status === 413) {
    return {
      status,
      kode,
      pesan: pesanServer || pesan413Bawaan(kode),
      pesanServer,
      ulangOtomatis: false,
      dapatDiulangManual: false,
      hasilTidakPasti: false,
      perluMuatUlang: false,
      dibatalkan: false,
      jedaDetik: null,
      adaHeaderRetryAfter,
    };
  }

  if (status === 415 || status === 422) {
    return {
      status,
      kode,
      pesan:
        pesanServer ||
        (status === 415
          ? 'Format berkas tidak didukung.'
          : 'Data unggahan tidak valid. Periksa kembali berkas dan isian.'),
      pesanServer,
      ulangOtomatis: false,
      dapatDiulangManual: false,
      hasilTidakPasti: false,
      perluMuatUlang: false,
      dibatalkan: false,
      jedaDetik: null,
      adaHeaderRetryAfter,
    };
  }

  if (status === 409) {
    if (kode === 'SEDANG_DIPROSES') {
      return {
        status,
        kode,
        pesan:
          pesanServer ||
          'Data sedang diproses oleh permintaan lain. Coba kirim ulang sebentar lagi.',
        pesanServer,
        ulangOtomatis: false,
        dapatDiulangManual: true,
        hasilTidakPasti: false,
        perluMuatUlang: false,
        dibatalkan: false,
        jedaDetik: null,
        adaHeaderRetryAfter,
      };
    }

    if (kode === 'SEMESTER_BERUBAH') {
      const pesanDasar = pesanServer || 'Semester aktif telah berubah atau dikunci.';
      const sudahMintaMuatUlang = /muat ulang/i.test(pesanDasar);
      return {
        status,
        kode,
        pesan: sudahMintaMuatUlang
          ? pesanDasar
          : `${pesanDasar} Muat ulang data lalu kirim kembali.`,
        pesanServer,
        ulangOtomatis: false,
        dapatDiulangManual: false,
        hasilTidakPasti: false,
        perluMuatUlang: true,
        dibatalkan: false,
        jedaDetik: null,
        adaHeaderRetryAfter,
      };
    }

    return {
      status,
      kode,
      pesan: pesanServer || 'Permintaan tidak dapat diproses karena data sudah berubah.',
      pesanServer,
      ulangOtomatis: false,
      dapatDiulangManual: false,
      hasilTidakPasti: false,
      perluMuatUlang: false,
      dibatalkan: false,
      jedaDetik: null,
      adaHeaderRetryAfter,
    };
  }

  if (status === 500 || status === 504 || status === 524) {
    const adalahTimeoutGerbang = status === 504 || status === 524;
    const pesanBawaan = adalahTimeoutGerbang
      ? 'Server tidak sempat membalas tepat waktu dan hasilnya belum dapat dipastikan. Periksa daftar dulu apakah data sudah tersimpan sebelum mengirim ulang.'
      : 'Terjadi kesalahan di server dan hasilnya belum dapat dipastikan. Periksa daftar dulu apakah data sudah tersimpan sebelum mengirim ulang.';
    return {
      status,
      kode,
      pesan: pesanBelumPasti(pesanServer, pesanBawaan),
      pesanServer,
      ulangOtomatis: false,
      dapatDiulangManual: true,
      hasilTidakPasti: true,
      perluMuatUlang: false,
      dibatalkan: false,
      jedaDetik: null,
      adaHeaderRetryAfter,
    };
  }

  if (status >= 500) {
    const adalahJsonServer = Boolean(pesanServer || kode);
    return {
      status,
      kode,
      pesan: adalahJsonServer
        ? pesanServer || 'Unggahan gagal diproses. Coba lagi.'
        : 'Server tidak memberikan respons yang jelas dan hasilnya belum dapat dipastikan. Periksa daftar dulu apakah data sudah tersimpan sebelum mengirim ulang.',
      pesanServer,
      ulangOtomatis: false,
      dapatDiulangManual: true,
      hasilTidakPasti: !adalahJsonServer,
      perluMuatUlang: false,
      dibatalkan: false,
      jedaDetik: null,
      adaHeaderRetryAfter,
    };
  }

  return {
    status,
    kode,
    pesan: pesanServer || 'Unggahan gagal diproses. Coba lagi.',
    pesanServer,
    ulangOtomatis: false,
    dapatDiulangManual: false,
    hasilTidakPasti: false,
    perluMuatUlang: false,
    dibatalkan: false,
    jedaDetik: null,
    adaHeaderRetryAfter,
  };
}

/**
 * Mengambil informasi galat unggah siap tampil, memakai `error.infoUnggah` dari `kirimUnggah`
 * bila sudah tersedia, dan mendukung daftar rincian `response.data.errors` dari endpoint lama.
 */
export function ekstrakInfoGalatUnggah(error, opsi = {}) {
  const dasar =
    error?.infoUnggah && typeof error.infoUnggah === 'object'
      ? error.infoUnggah
      : analisisGalatUnggah(error, opsi);

  const daftarErrors = error?.response?.data?.errors;
  if (
    !dasar.pesanServer &&
    !dasar.hasilTidakPasti &&
    !dasar.perluMuatUlang &&
    Array.isArray(daftarErrors) &&
    daftarErrors.length > 0
  ) {
    const gabungan = daftarErrors
      .filter((item) => typeof item === 'string' && item.trim())
      .join(', ');
    if (gabungan) {
      return { ...dasar, pesan: gabungan };
    }
  }

  return dasar;
}
