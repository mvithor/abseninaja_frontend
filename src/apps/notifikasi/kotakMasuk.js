// Pembacaan kotak masuk web (pegawai dan admin sekolah memakai bentuk jawaban yang sama): daftar, paginasi, galat, dan
// jeda penyegaran angka. Tanpa React, jadi aman dipakai uji node.
import { detikDariRetryAfter } from '../kepala-sekolah/tenggat.js';

export const LIMIT_NOTIFIKASI = 20;
const JEDA_HITUNGAN_MS = 2 * 60_000;

/** Jawaban daftar. Bentuk yang tidak dikenal menjadi galat: angka tidak dikarang jadi nol. */
export const petakanDaftar = (balasan) => {
  const { data, meta } = balasan ?? {};
  if (!Array.isArray(data) || !Number.isInteger(meta?.total) || !Number.isInteger(meta?.belum_dibaca)) {
    throw new Error('Jawaban notifikasi tidak dikenali');
  }
  return { butir: data, page: meta.page, limit: meta.limit, total: meta.total, belumDibaca: meta.belum_dibaca };
};

export const halamanBerikutnya = ({ page, limit, total }) => (page * limit < total ? page + 1 : undefined);

/** Butir semua halaman. Paginasi offset: notifikasi baru menggeser butir ke halaman berikutnya, jadi disaring per id. */
export const gabungButir = (halaman) => [...new Map(halaman.flatMap((h) => h.butir).map((b) => [b.id, b])).values()];

const detikJeda = (error) => {
  const header = error?.response?.headers;
  return detikDariRetryAfter(header?.['retry-after'] ?? header?.get?.('retry-after') ?? null);
};

export const uraiGalatNotifikasi = (error) => {
  const status = error?.response?.status;
  if (status === 429) {
    const detik = detikJeda(error);
    return { detik, bisaCobaLagi: true, pesan: `Terlalu banyak permintaan. Coba lagi dalam ${detik} detik.` };
  }
  if (status === 401) return { bisaCobaLagi: false, pesan: 'Sesi berakhir. Masuk kembali untuk melanjutkan.' };
  if (status === 403) return { bisaCobaLagi: false, pesan: 'Akun ini tidak dapat membuka notifikasi di sekolah ini.' };
  if (!error?.response) return { bisaCobaLagi: true, pesan: 'Sambungan terputus. Periksa jaringan, lalu coba lagi.' };
  return { bisaCobaLagi: true, pesan: 'Notifikasi belum bisa dimuat. Coba lagi beberapa saat lagi.' };
};

/** Ditolak, atau rutenya belum ada di server. */
export const ditolak = (error) => [401, 403, 404].includes(error?.response?.status);

/** Jeda penyegaran angka lonceng. Ditolak: berhenti. Dibatasi: menunggu Retry-After, paling cepat jeda biasa. */
export const intervalJumlah = (error) => {
  if (ditolak(error)) return false;
  return error?.response?.status === 429 ? Math.max(JEDA_HITUNGAN_MS, detikJeda(error) * 1000) : JEDA_HITUNGAN_MS;
};

/** Boleh tidaknya angka diambil ulang karena fokus, sambung ulang, atau pasang ulang. */
export const bolehSegarkan = (error) => !ditolak(error) && error?.response?.status !== 429;
