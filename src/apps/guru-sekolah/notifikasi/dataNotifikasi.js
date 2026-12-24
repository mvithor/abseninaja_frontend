// Kotak masuk guru web (GET /guru/notifikasi, operasional 72.2): pembacaan jawaban, tautan ke halaman web yang ada, dan
// galat. Tanpa React, jadi aman dipakai uji node.
import { validate as isUUID } from 'uuid';
import { AKAR_GURU, AKAR_WAKA } from '../../../theme/admin/rute.js';
import { detikDariRetryAfter } from '../../kepala-sekolah/tenggat.js';

export const API_NOTIFIKASI = '/api/v1/guru/notifikasi';
export const KUNCI_NOTIFIKASI = 'guru-notifikasi';
export const LIMIT_NOTIFIKASI = 20;
const JEDA_HITUNGAN_MS = 2 * 60_000;

const TEMPLAT_BUKA_KUNCI = new Set(['PERANGKAT_AJAR_BUKA_KUNCI_DIBUKA', 'PERANGKAT_AJAR_BUKA_KUNCI_DITOLAK']);
const TEMPLAT_PENGADUAN_BK = new Set(['BK_PENGADUAN_BARU', 'BK_PENGADUAN_BALASAN']);
const DEEPLINK_PENGADUAN_BK = 'abseninaja://bk/pengaduan/';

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

// Butir pengaduan tidak punya bidang id: id-nya hanya ada di deeplink. Selain awalan persis + UUID, tujuannya daftar.
const tujuanPengaduan = (deeplink) => {
  const daftar = '/dashboard/guru-bk/pengaduan';
  if (typeof deeplink !== 'string' || !deeplink.startsWith(DEEPLINK_PENGADUAN_BK)) return daftar;
  const id = deeplink.slice(DEEPLINK_PENGADUAN_BK.length);
  return isUUID(id) ? `${daftar}/${id}` : daftar;
};

// Pesan perangkat ajar untuk Waka Kurikulum membawa `tujuan` = { guru_id, jenis_kode, dokumen_id, permintaan_id,
// semester_ajaran_id }, tiap isian boleh null. Hanya id dan kode yang masuk alamat, tidak pernah nama guru.
const idGuru = (nilai) => (/^[1-9]\d*$/.test(String(nilai ?? '')) ? String(nilai) : null);
const kodeSah = (nilai) => (/^[A-Za-z0-9_-]+$/.test(String(nilai ?? '')) ? String(nilai) : null);
const alamat = (jalur, isian) => {
  const kueri = new URLSearchParams(Object.entries(isian).filter(([, nilai]) => nilai)).toString();
  return kueri ? `${jalur}?${kueri}` : jalur;
};

const PERANGKAT_WAKA = `${AKAR_WAKA}/perangkat-ajar`;
// Per templat: halaman tujuannya, atau null bila isian yang dibutuhkan halaman itu tidak ada.
const TUJUAN_WAKA = new Map([
  ['PERANGKAT_AJAR_BUKA_KUNCI_DIMINTA', (t, semester) => (
    kodeSah(t.permintaan_id) || kodeSah(t.dokumen_id) ? alamat(`${PERANGKAT_WAKA}/permintaan-buka-kunci`, { semester }) : null
  )],
  ['PERANGKAT_AJAR_DIUNGGAH', (t, semester) => (
    idGuru(t.guru_id) ? alamat(`${PERANGKAT_WAKA}/guru/${idGuru(t.guru_id)}`, { semester }) : null
  )],
  ['PERANGKAT_AJAR_TENGGAT_WAKA', (t, semester) => (
    kodeSah(t.jenis_kode) ? alamat(PERANGKAT_WAKA, { status: 'belum_unggah', jenis: kodeSah(t.jenis_kode), semester }) : null
  )],
]);

/**
 * Halaman web tujuan satu butir, atau null. `deeplink` milik aplikasi ponsel hanya dibaca untuk id pengaduan BK, tidak
 * pernah diteruskan sebagai path. Tujuan diberikan hanya bila akun boleh membuka portalnya: `bk` untuk pengaduan BK,
 * `waka` untuk pesan Waka Kurikulum, `guru` untuk yang lain (akun hanya Arsip tidak punya portal itu).
 */
export const tautanNotifikasi = (butir, { guru, bk, waka }) => {
  const keWaka = TUJUAN_WAKA.get(butir?.template_key);
  if (keWaka) {
    const { tujuan } = butir;
    return waka && tujuan ? keWaka(tujuan, kodeSah(tujuan.semester_ajaran_id)) : null;
  }
  if (TEMPLAT_PENGADUAN_BK.has(butir?.template_key)) return bk ? tujuanPengaduan(butir.deeplink) : null;
  if (!guru) return null;
  if (TEMPLAT_BUKA_KUNCI.has(butir?.template_key)) {
    const dokumen = segmen(butir.dokumen_id);
    return `${AKAR_GURU}/perangkat-ajar${dokumen ? `?dokumen=${dokumen}` : ''}`;
  }
  const info = butir?.template_key === 'SCHOOL_ANNOUNCEMENT' ? segmen(butir.info_id) : null;
  return info ? `${AKAR_GURU}/pengumuman/${info}` : null;
};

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
