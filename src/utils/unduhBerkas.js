// Pembantu unduh dan pratinjau berkas privat serta pembuka URL warisan.
// Klien HTTP dapat disuntikkan untuk pengujian `node --test` tanpa memuat store atau import.meta.env.

import {
  adalahJalurUnduhAman,
  adalahUrlWarisanAman,
  bersihkanNamaBerkas,
  bisaDipratinjau,
  buatBlobAman,
  normalisasiTipeMime,
} from './berkas.js';

export const BATAS_WAKTU_UNDUH_MS = 120_000;
const JEDA_CABUT_OBJECT_URL_MS = 1000;

const ambilKlienBawaan = async () => {
  const modul = await import('./axiosInstance.js');
  return modul.default;
};

const buatGalatBerkas = (pesan, kode) => {
  const err = new Error(pesan);
  err.kode = kode;
  return err;
};

const teksBersih = (nilai) => (typeof nilai === 'string' ? nilai.trim() : '');

const ekstrakDariObjek = (obj) => {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { pesanServer: null, kode: null };
  }
  const pesanServer = teksBersih(obj.msg) || teksBersih(obj.message) || null;
  const kode = teksBersih(obj.kode) || null;
  return { pesanServer, kode };
};

const bacaDataBlobSebagaiObjek = async (data) => {
  if (!data) return null;
  if (typeof data === 'object' && typeof data.text === 'function') {
    try {
      const teks = await data.text();
      if (!teks || !teks.trim()) return null;
      const terurai = JSON.parse(teks);
      return terurai && typeof terurai === 'object' ? terurai : null;
    } catch {
      return null;
    }
  }
  if (typeof data === 'object' && !Array.isArray(data)) return data;
  return null;
};

export function adalahGalatDibatalkan(error) {
  return Boolean(
    error &&
      (error.code === 'ERR_CANCELED' ||
        error.name === 'CanceledError' ||
        error.name === 'AbortError' ||
        error.kode === 'DIBATALKAN')
  );
}

const pesanBawaanStatusUnduh = (status, kode) => {
  if (status === 404 || kode === 'BERKAS_TIDAK_DITEMUKAN') {
    return 'Berkas tidak ditemukan atau tidak dapat diakses.';
  }
  if (status === 401) {
    return 'Sesi sudah berakhir. Masuk kembali untuk membuka berkas.';
  }
  if (status === 502) {
    return 'Layanan penyimpanan berkas sedang bermasalah. Coba lagi beberapa saat lagi.';
  }
  if (status === 503) {
    return 'Layanan berkas sedang sibuk atau tidak tersedia. Coba lagi beberapa saat lagi.';
  }
  return 'Berkas gagal diunduh. Coba lagi.';
};

/**
 * Membaca galat unduhan (termasuk respons galat berbentuk Blob JSON, HTML proksi, jaringan, dan batal).
 * Urutan pembacaan pesan badan JSON: `msg` lalu `message`.
 */
export async function ekstrakGalatUnduh(error) {
  if (adalahGalatDibatalkan(error)) {
    return {
      status: null,
      kode: 'DIBATALKAN',
      pesan: 'Unduhan dibatalkan.',
      dibatalkan: true,
    };
  }

  if (
    error?.kode === 'JALUR_UNDUH_TIDAK_AMAN' ||
    error?.kode === 'TIPE_TIDAK_DAPAT_DIPRATINJAU' ||
    error?.kode === 'URL_WARISAN_TIDAK_AMAN'
  ) {
    return {
      status: null,
      kode: error.kode,
      pesan: error.message,
      dibatalkan: false,
    };
  }

  const status = error?.response?.status ?? null;
  if (status === null) {
    const timeout = error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT';
    return {
      status: null,
      kode: timeout ? 'WAKTU_HABIS' : 'GALAT_JARINGAN',
      pesan: timeout
        ? 'Unduhan berkas melebihi batas waktu. Coba lagi.'
        : 'Gagal terhubung ke server. Periksa koneksi internet lalu coba lagi.',
      dibatalkan: false,
    };
  }

  const objek = await bacaDataBlobSebagaiObjek(error.response?.data);
  const { pesanServer, kode } = ekstrakDariObjek(objek);

  // 404 (termasuk BERKAS_TIDAK_DITEMUKAN) memakai satu pesan seragam untuk semua penolakan.
  if (status === 404) {
    return {
      status,
      kode: kode || 'BERKAS_TIDAK_DITEMUKAN',
      pesan: pesanServer || pesanBawaanStatusUnduh(404, 'BERKAS_TIDAK_DITEMUKAN'),
      dibatalkan: false,
    };
  }

  return {
    status,
    kode,
    pesan: pesanServer || pesanBawaanStatusUnduh(status, kode),
    dibatalkan: false,
  };
}

/**
 * Mengambil pesan siap tampil dari galat unduhan berkas.
 */
export async function pesanGalatUnduh(error, cadangan) {
  const info = await ekstrakGalatUnduh(error);
  if (info.pesan) return info.pesan;
  return cadangan || 'Berkas gagal diunduh. Coba lagi.';
}

/**
 * Mengunduh berkas privat dengan GET ber-Bearer melalui `axiosInstance` (`responseType: 'blob'`).
 * Tidak pernah memakai HEAD. Header Content-Disposition hanya dibaca bila pemanggil memberi `namaDariHeader`;
 * hasil kosong darinya jatuh ke `berkas.nama`, dan nama apa pun tetap dibersihkan.
 */
export async function ambilBlobBerkas(berkas, opsi = {}) {
  const { signal, klien, namaDariHeader, untukPratinjau = false, timeout = BATAS_WAKTU_UNDUH_MS } = opsi;

  if (!berkas || typeof berkas !== 'object' || !adalahJalurUnduhAman(berkas.unduh)) {
    throw buatGalatBerkas('Jalur unduhan berkas tidak valid.', 'JALUR_UNDUH_TIDAK_AMAN');
  }

  const tipeBerkas = normalisasiTipeMime(berkas.tipe);
  if (untukPratinjau && !bisaDipratinjau(tipeBerkas)) {
    throw buatGalatBerkas(
      'Format berkas ini tidak dapat dipratinjau di peramban.',
      'TIPE_TIDAK_DAPAT_DIPRATINJAU'
    );
  }

  if (signal?.aborted) {
    throw buatGalatBerkas('Unduhan dibatalkan.', 'DIBATALKAN');
  }

  const batasWaktu =
    typeof timeout === 'number' && Number.isFinite(timeout) && timeout > 0
      ? timeout
      : BATAS_WAKTU_UNDUH_MS;

  const httpKlien = klien ?? (await ambilKlienBawaan());
  const respons = await httpKlien.get(berkas.unduh, {
    responseType: 'blob',
    timeout: batasWaktu,
    ...(signal ? { signal } : {}),
  });

  const blobAman = buatBlobAman(respons.data, tipeBerkas, { untukPratinjau });
  if (!blobAman) {
    throw buatGalatBerkas(
      'Format berkas ini tidak dapat dipratinjau di peramban.',
      'TIPE_TIDAK_DAPAT_DIPRATINJAU'
    );
  }

  return {
    blob: blobAman,
    nama: bersihkanNamaBerkas(namaDariHeader?.(respons.headers) || berkas.nama),
    tipe: blobAman.type,
  };
}

/**
 * Memicu unduhan Blob di peramban menggunakan tautan `<a download>` tanpa `window.open`,
 * lalu menjadwalkan pencabutan Object URL agar memori tidak bocor.
 */
export function picuUnduhBlob(blob, nama, opsi = {}) {
  const {
    doc = typeof document !== 'undefined' ? document : null,
    urlApi = typeof URL !== 'undefined' ? URL : null,
    jadwalkan = (fn, ms) => setTimeout(fn, ms),
    jedaCabutMs = JEDA_CABUT_OBJECT_URL_MS,
  } = opsi;

  if (!doc || !urlApi || typeof urlApi.createObjectURL !== 'function') {
    throw new Error('Lingkungan peramban tidak mendukung unduhan berkas.');
  }

  const namaBersih = bersihkanNamaBerkas(nama);
  const objectUrl = urlApi.createObjectURL(blob);
  const tautan = doc.createElement('a');
  tautan.href = objectUrl;
  tautan.download = namaBersih;
  tautan.rel = 'noopener noreferrer';
  if (tautan.style) tautan.style.display = 'none';

  doc.body.appendChild(tautan);
  try {
    tautan.click();
  } finally {
    if (typeof tautan.remove === 'function') {
      tautan.remove();
    } else if (tautan.parentNode) {
      tautan.parentNode.removeChild(tautan);
    }
    jadwalkan(() => {
      urlApi.revokeObjectURL(objectUrl);
    }, jedaCabutMs);
  }

  return namaBersih;
}

/**
 * Mengunduh berkas privat lalu menyimpannya ke perangkat dengan nama bersih dari `berkas.nama`.
 */
export async function unduhBerkas(berkas, opsi = {}) {
  const hasil = await ambilBlobBerkas(berkas, { ...opsi, untukPratinjau: false });
  picuUnduhBlob(hasil.blob, hasil.nama, opsi);
  return hasil;
}

/**
 * Membuka URL warisan di tab baru dengan `noopener,noreferrer` secara sinkron (hanya http/https).
 */
export function bukaUrlWarisan(url, opsi = {}) {
  const { win = typeof window !== 'undefined' ? window : null } = opsi;
  if (!adalahUrlWarisanAman(url)) {
    throw buatGalatBerkas('Tautan berkas tidak valid.', 'URL_WARISAN_TIDAK_AMAN');
  }
  if (!win || typeof win.open !== 'function') {
    throw new Error('Lingkungan peramban tidak mendukung pembukaan tab baru.');
  }
  const tabBaru = win.open(url.trim(), '_blank', 'noopener,noreferrer');
  if (tabBaru && typeof tabBaru === 'object') {
    try {
      tabBaru.opener = null;
    } catch {
      // Abaikan bila properti opener bersifat read-only.
    }
  }
  return tabBaru;
}
