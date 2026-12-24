// Pembantu pengiriman unggahan multipart dengan batas waktu 120 detik dan ulang otomatis 503 sibuk.
// Ketergantungan (klien HTTP dan fungsi tunda) dapat disuntikkan untuk pengujian `node --test`.

import { isLogoutRequest } from './axiosInterceptors.js';
import { adalahJalurUnduhAman } from './berkas.js';
import { analisisGalatUnggah, JEDA_ULANG_BAWAAN_DETIK } from './galatUnggah.js';
import { penyimpanKunciHasilTidakPasti } from './hasilTidakPasti.js';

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

// Keluar akun baru mengganti nomor sesi sesudah server menjawab. Permintaan keluar yang sedang berjalan dihitung
// tersendiri (per klien) agar unggahan tidak dikirim ulang selama jeda itu.
const permintaanKeluar = new WeakMap();

const pantauPermintaanKeluar = (klien) => {
  const pencegat = klien?.interceptors?.request;
  if (typeof pencegat?.use !== 'function' || permintaanKeluar.has(klien)) return;
  permintaanKeluar.set(klien, 0);
  pencegat.use((config) => {
    if (isLogoutRequest(config.url)) permintaanKeluar.set(klien, permintaanKeluar.get(klien) + 1);
    return config;
  });
};

/** Menjalankan jeda yang juga berakhir begitu sesi berganti, agar berkas tidak tertahan sampai jeda habis. */
const tundaSelamaSesiSama = async (tunda, ms, signal, sesiBerganti) => {
  const pengontrol = new AbortController();
  const bangunkan = () => pengontrol.abort();
  const periksaSesi = () => { if (sesiBerganti()) bangunkan(); };
  const lepas = penyimpanKunciHasilTidakPasti.langgan(periksaSesi);
  signal?.addEventListener('abort', bangunkan, { once: true });
  try {
    periksaSesi();
    if (signal?.aborted) bangunkan();
    await tunda(ms, pengontrol.signal);
  } finally {
    lepas();
    signal?.removeEventListener('abort', bangunkan);
  }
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

/** Pada jawaban berupa berkas, badan galat pun datang sebagai Blob: diurai dulu supaya kode dan pesannya terbaca. */
const uraikanBadanBlob = async (error) => {
  const data = error?.response?.data;
  if (typeof data?.text !== 'function') return;
  try {
    error.response.data = JSON.parse(await data.text());
  } catch {
    // Bukan JSON (mis. halaman galat proksi): badan dibiarkan.
  }
};

/**
 * Mengirim permintaan unggahan (FormData) dengan batas waktu 120 detik per percobaan.
 * Mengulang otomatis paling banyak 2 kali khusus untuk 503 sibuk (`UNGGAHAN_SIBUK`,
 * `KONVERSI_SIBUK`) sambil menghormati `AbortSignal`.
 *
 * Unggahan milik sesi masuk yang memulainya. Bila sesi berakhir atau berganti, tidak ada kiriman lagi dan galat
 * apa pun dari sesi itu diganti galat batal (`infoUnggah.dibatalkan`), sehingga tidak tampil kepada akun berikutnya.
 * Jawaban sukses atas kiriman yang sudah sampai tetap diteruskan.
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
    responseType,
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
  // Dicatat sebelum `await` apa pun: pemilik unggahan adalah sesi saat fungsi dipanggil.
  // Nomor sesi berubah setiap kali sesi masuk berakhir atau berganti: keluar, keluar paksa, atau masuk akun lain.
  const sesiAwal = penyimpanKunciHasilTidakPasti.sesi();
  const httpKlien = klien ?? (await ambilKlienBawaan());
  pantauPermintaanKeluar(httpKlien);
  const keluarAwal = permintaanKeluar.get(httpKlien);
  const sesiBerganti = () => penyimpanKunciHasilTidakPasti.sesi() !== sesiAwal
    || permintaanKeluar.get(httpKlien) !== keluarAwal;
  const metodeBersih = String(metode || 'post').toLowerCase();

  const laporkanBatal = (galat, info, percobaan) => {
    tempelInfoUnggah(galat, info);
    panggilStatusAman(onStatus, {
      tahap: 'dibatalkan',
      percobaan: percobaan + 1,
      maksPercobaan,
      jedaDetik: null,
      pesan: '',
      galat: info,
    });
    return galat;
  };
  const batalkan = (percobaan) => {
    const galat = buatGalatBatal();
    return laporkanBatal(galat, analisisGalatUnggah(galat), percobaan);
  };

  for (let percobaan = 0; percobaan <= batasUlang; percobaan += 1) {
    if (sesiBerganti()) throw batalkan(percobaan);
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
      // Dibaca interceptor request aplikasi sesaat sebelum token ditempel.
      sesiMasihSama: () => !sesiBerganti(),
      ...(signal ? { signal } : {}),
      ...(headers ? { headers } : {}),
      ...(responseType ? { responseType } : {}),
      ...(onUploadProgress ? { onUploadProgress } : {}),
    };

    // Untuk klien tanpa interceptor aplikasi. Interceptor axios berjalan asinkron, jadi pemeriksaan yang menentukan
    // ada pada `sesiMasihSama` di atas.
    if (sesiBerganti()) throw batalkan(percobaan);

    let respons;
    try {
      respons = await kirimSekali(httpKlien, config);
    } catch (error) {
      if (responseType === 'blob') await uraikanBadanBlob(error);
      // Galat sesi lama (termasuk badan jawaban server) tidak diteruskan.
      if (sesiBerganti()) throw batalkan(percobaan);
      const waktuKini = typeof sekarangMs === 'function' ? sekarangMs() : undefined;
      const info = analisisGalatUnggah(error, { sekarangMs: waktuKini });
      tempelInfoUnggah(error, info);

      if (info.dibatalkan || signal?.aborted) throw laporkanBatal(error, info, percobaan);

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
          await tundaSelamaSesiSama(tunda, jedaDetik * 1000, signal, sesiBerganti);
        } catch (galatTunda) {
          throw laporkanBatal(galatTunda, analisisGalatUnggah(galatTunda), percobaan);
        }

        if (signal?.aborted) throw batalkan(percobaan);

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
