// Kotak masuk guru web (GET /guru/notifikasi, operasional 72.2): pembacaan jawaban, tautan ke halaman web yang ada, dan
// galat. Tanpa React, jadi aman dipakai uji node.
import { AKAR_GURU } from '../../../theme/admin/rute.js';
import { detikDariRetryAfter } from '../../kepala-sekolah/tenggat.js';

export const API_NOTIFIKASI = '/api/v1/guru/notifikasi';
export const KUNCI_NOTIFIKASI = 'guru-notifikasi';
export const LIMIT_NOTIFIKASI = 20;
const JEDA_HITUNGAN_MS = 2 * 60_000;

const TEMPLAT_BUKA_KUNCI = new Set(['PERANGKAT_AJAR_BUKA_KUNCI_DIBUKA', 'PERANGKAT_AJAR_BUKA_KUNCI_DITOLAK']);

/** Jawaban daftar. Bentuk yang tidak dikenal menjadi galat: angka tidak dikarang jadi nol. */
export const petakanDaftar = (balasan) => {
  const { data, meta } = balasan ?? {};
  if (!Array.isArray(data) || !Number.isInteger(meta?.total) || !Number.isInteger(meta?.belum_dibaca)) {
    throw new Error('Jawaban notifikasi tidak dikenali');
  }
  return { butir: data, page: meta.page, limit: meta.limit, total: meta.total, belumDibaca: meta.belum_dibaca };
};

export const halamanBerikutnya = ({ page, limit, total }) => (page * limit < total ? page + 1 : undefined);

const segmen = (nilai) => {
  const id = String(nilai ?? '').trim();
  // `.` dan `..` lolos encodeURIComponent dan akan dibaca router sebagai perpindahan path.
  return id && id !== '.' && id !== '..' ? encodeURIComponent(id) : null;
};

/**
 * Halaman web tujuan satu butir, atau null. `deeplink` milik aplikasi ponsel tidak dipakai. Keduanya rute portal guru
 * sekolah, jadi akun tanpa portal itu (hanya Arsip) tidak diberi tautan.
 */
export const tautanNotifikasi = (butir, { guru }) => {
  if (!guru) return null;
  if (TEMPLAT_BUKA_KUNCI.has(butir?.template_key)) {
    const dokumen = segmen(butir.dokumen_id);
    return `${AKAR_GURU}/perangkat-ajar${dokumen ? `?dokumen=${dokumen}` : ''}`;
  }
  const info = butir?.template_key === 'SCHOOL_ANNOUNCEMENT' ? segmen(butir.info_id) : null;
  return info ? `${AKAR_GURU}/pengumuman/${info}` : null;
};

export const uraiGalatNotifikasi = (error) => {
  const status = error?.response?.status;
  if (status === 429) {
    const header = error.response.headers;
    const detik = detikDariRetryAfter(header?.['retry-after'] ?? header?.get?.('retry-after') ?? null);
    return { detik, bisaCobaLagi: true, pesan: `Terlalu banyak permintaan. Coba lagi dalam ${detik} detik.` };
  }
  if (status === 401) return { bisaCobaLagi: false, pesan: 'Sesi berakhir. Masuk kembali untuk melanjutkan.' };
  if (status === 403) return { bisaCobaLagi: false, pesan: 'Akun ini tidak dapat membuka notifikasi di sekolah ini.' };
  if (!error?.response) return { bisaCobaLagi: true, pesan: 'Sambungan terputus. Periksa jaringan, lalu coba lagi.' };
  return { bisaCobaLagi: true, pesan: 'Notifikasi belum bisa dimuat. Coba lagi beberapa saat lagi.' };
};

/** Jeda penyegaran angka lonceng. Ditolak atau rute belum ada di server: berhenti. */
export const intervalJumlah = (error) => ([401, 403, 404].includes(error?.response?.status) ? false : JEDA_HITUNGAN_MS);
