// Pembantu pengiriman unggahan multipart dengan batas waktu 120 detik dan ulang otomatis 503 sibuk.
// Ketergantungan (klien HTTP dan fungsi tunda) dapat disuntikkan untuk pengujian `node --test`.

import { adalahJalurUnduhAman } from './berkas.js';
import { analisisGalatUnggah, JEDA_ULANG_BAWAAN_DETIK } from './galatUnggah.js';

export const BATAS_WAKTU_UNGGAH_MS = 120_000;
export const MAKS_ULANG_OTOMATIS = 2;

const ambilKlienBawaan = async () => {
  const modul = await import('./axiosInstance.js');
  return modul.default;
};

const buatGalatBatal = () => {
  const err = new Error('Unggahan dibatalkan.');
  err.name = 'AbortError';
  err.kode = 'DIBATALKAN';
  return err;
};

const buatGalatJalur = () => {
  const err = new Error('Jalur unggahan tidak valid.');
  err.kode = 'JALUR_UNGGAH_TIDAK_AMAN';
  return err;
};

const panggilStatusAman = (onStatus, payload) => {
  if (typeof onStatus !== 'function') return;
  try {
    onStatus(payload);
  } catch {
    // Galat pada callback status UI tidak boleh mengubah hasil unggahan.
  }
};

/**
 * Menunda selama `ms` milidetik dan langsung berhenti bila `signal` dibatalkan.
 * Pendengar abort selalu dilepas saat selesai agar tidak terjadi kebocoran memori.
 */
export function tundaDenganSinyal(ms, signal) {
  if (signal?.aborted) {
    return Promise.reject(buatGalatBatal());
  }

  return new Promise((resolve, reject) => {
    const saatBatal = () => {
      clearTimeout(pewaktu);
      reject(buatGalatBatal());
    };

    const pewaktu = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', saatBatal);
      resolve();
    }, ms);

    if (signal) {
      signal.addEventListener('abort', saatBatal, { once: true });
    }
  });
}

const kirimSekali = (httpKlien, config) => {
  if (typeof httpKlien.request === 'function') {
    return httpKlien.request(config);
  }
  return httpKlien(config);
};

const tempelInfoUnggah = (error, info) => {
  if (error && typeof error === 'object') {
    try {
      error.infoUnggah = info;
    } catch {
      // Abaikan bila objek galat dibekukan.
    }
  }
};

/**
 * Mengirim permintaan unggahan (FormData) dengan batas waktu 120 detik per percobaan.
 * Mengulang otomatis paling banyak 2 kali khusus untuk 503 sibuk (`UNGGAHAN_SIBUK`,
 * `KONVERSI_SIBUK`, atau adanya header `Retry-After`) sambil menghormati `AbortSignal`.
 */
export async function kirimUnggah(opsi) {
  const {
    metode = 'post',
    url,
    data,
    signal,
    onStatus,
    onUploadProgress,
    headers,
    timeout = BATAS_WAKTU_UNGGAH_MS,
    maksUlang = MAKS_ULANG_OTOMATIS,
    klien,
    tunda = tundaDenganSinyal,
    sekarangMs,
  } = opsi ?? {};

  if (!adalahJalurUnduhAman(url)) {
    throw buatGalatJalur();
  }

  if (signal?.aborted) {
    const errBatal = buatGalatBatal();
    tempelInfoUnggah(errBatal, analisisGalatUnggah(errBatal));
    throw errBatal;
  }

  const batasUlang = Math.max(
    0,
    Math.min(
      MAKS_ULANG_OTOMATIS,
      typeof maksUlang === 'number' && Number.isFinite(maksUlang)
        ? Math.floor(maksUlang)
        : MAKS_ULANG_OTOMATIS
    )
  );
  const maksPercobaan = batasUlang + 1;
  const httpKlien = klien ?? (await ambilKlienBawaan());
  const metodeBersih = String(metode || 'post').toLowerCase();

  for (let percobaan = 0; percobaan <= batasUlang; percobaan += 1) {
    panggilStatusAman(onStatus, {
      tahap: 'mengirim',
      percobaan: percobaan + 1,
      maksPercobaan,
      jedaDetik: null,
      pesan:
        percobaan === 0
          ? 'Mengunggah berkas...'
          : `Mencoba mengunggah ulang (${percobaan}/${batasUlang})...`,
    });

    const config = {
      method: metodeBersih,
      url,
      data,
      timeout,
      ...(signal ? { signal } : {}),
      ...(headers ? { headers } : {}),
      ...(onUploadProgress ? { onUploadProgress } : {}),
    };

    let respons;
    try {
      respons = await kirimSekali(httpKlien, config);
    } catch (error) {
      const waktuKini = typeof sekarangMs === 'function' ? sekarangMs() : undefined;
      const info = analisisGalatUnggah(error, { sekarangMs: waktuKini });
      tempelInfoUnggah(error, info);

      if (info.dibatalkan || signal?.aborted) {
        panggilStatusAman(onStatus, {
          tahap: 'dibatalkan',
          percobaan: percobaan + 1,
          maksPercobaan,
          jedaDetik: null,
          pesan: '',
          galat: info,
        });
        throw error;
      }

      if (info.ulangOtomatis && percobaan < batasUlang) {
        const jedaDetik = info.jedaDetik ?? JEDA_ULANG_BAWAAN_DETIK;
        panggilStatusAman(onStatus, {
          tahap: 'menunggu_ulang',
          percobaan: percobaan + 1,
          maksPercobaan,
          ulangKe: percobaan + 1,
          maksUlang: batasUlang,
          jedaDetik,
          pesan: `Server sedang sibuk, mencoba lagi dalam ${jedaDetik} detik...`,
        });

        try {
          await tunda(jedaDetik * 1000, signal);
        } catch (galatTunda) {
          const infoBatal = analisisGalatUnggah(galatTunda);
          tempelInfoUnggah(galatTunda, infoBatal);
          panggilStatusAman(onStatus, {
            tahap: 'dibatalkan',
            percobaan: percobaan + 1,
            maksPercobaan,
            jedaDetik: null,
            pesan: '',
            galat: infoBatal,
          });
          throw galatTunda;
        }

        if (signal?.aborted) {
          const errBatal = buatGalatBatal();
          const infoBatal = analisisGalatUnggah(errBatal);
          tempelInfoUnggah(errBatal, infoBatal);
          panggilStatusAman(onStatus, {
            tahap: 'dibatalkan',
            percobaan: percobaan + 1,
            maksPercobaan,
            jedaDetik: null,
            pesan: '',
            galat: infoBatal,
          });
          throw errBatal;
        }

        continue;
      }

      panggilStatusAman(onStatus, {
        tahap: 'gagal',
        percobaan: percobaan + 1,
        maksPercobaan,
        jedaDetik: info.jedaDetik,
        pesan: info.pesan,
        galat: info,
      });
      throw error;
    }

    panggilStatusAman(onStatus, {
      tahap: 'selesai',
      percobaan: percobaan + 1,
      maksPercobaan,
      jedaDetik: null,
      pesan: '',
    });
    return respons;
  }

  return undefined;
}
