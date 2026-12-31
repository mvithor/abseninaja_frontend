// Permintaan pengumuman admin sekolah (kontrak E). Klien disuntikkan, jadi teruji tanpa jaringan.
// Satu permintaan per sumber: daftar tidak pernah memanggil rincian per butir.
import { adalahEndpointBelumAda } from '../../../utils/hasilTidakPasti.js';
import { hormati429 } from '../dasbor/sumber/muat.js';
import { bacaDaftar, bacaDiantrekan, bacaHalaman, bacaRincian, bacaTerbuat, pastikanStatus } from './aturan.js';

export const JALUR_PENGUMUMAN = '/api/v1/admin-sekolah/pengumuman';
export const KUNCI_PENGUMUMAN = 'pengumuman-admin';
export const JUMLAH_TERBARU = 3;
export const PER_HALAMAN = 20;
export const KUNCI_DAFTAR = Object.freeze([KUNCI_PENGUMUMAN, 'daftar']);

const jalurSatu = (id) => `${JALUR_PENGUMUMAN}/${encodeURIComponent(id)}`;

/** 4xx (termasuk endpoint belum ada) tidak diulang; gangguan lain diulang dua kali. */
export const ulangPengumuman = (jumlahGagal, galat) => {
  const status = galat?.response?.status;
  if (status >= 400 && status < 500) return false;
  return jumlahGagal < 2;
};

/** Endpoint yang belum terpasang tidak ditanya ulang saat jendela difokuskan atau jaringan tersambung lagi. */
const selainBelumAda = (kueri) => !adalahEndpointBelumAda(kueri.state.error);

/** Tiga terbaru untuk kartu dasbor. Akun dan sekolah ikut kunci supaya tembolok tidak terbaca sesudah ganti akun. */
export const opsiDaftar = (klien, { userId, sekolahId }) => ({
  queryKey: [...KUNCI_DAFTAR, 'terbaru', userId, sekolahId],
  queryFn: hormati429('pgm:daftar', async () => bacaDaftar((await klien.get(`${JALUR_PENGUMUMAN}?halaman=1&per_halaman=${JUMLAH_TERBARU}`)).data)),
  retry: ulangPengumuman,
  refetchOnWindowFocus: selainBelumAda,
  refetchOnReconnect: selainBelumAda,
  staleTime: 30 * 1000,
});

/**
 * Halaman daftar. Saringan status dan halaman dikerjakan server. Akun dan sekolah ikut kunci, dan data halaman
 * sebelumnya hanya dipertahankan untuk akun, sekolah, dan saringan yang sama. Kunci berawalan sama dengan kartu dasbor,
 * jadi satu invalidasi menyegarkan keduanya.
 */
export const opsiHalaman = (klien, { userId, sekolahId, status, halaman }) => ({
  queryKey: [...KUNCI_DAFTAR, 'halaman', userId, sekolahId, status, halaman],
  queryFn: hormati429('pgm:daftar', async () => {
    const isian = new URLSearchParams({ halaman: String(halaman), per_halaman: String(PER_HALAMAN) });
    if (status) isian.set('status', status);
    return bacaHalaman((await klien.get(`${JALUR_PENGUMUMAN}?${isian}`)).data);
  }),
  placeholderData: (lama, kueriLama) => (
    [userId, sekolahId, status].every((bagian, i) => kueriLama?.queryKey[i + 3] === bagian) ? lama : undefined
  ),
  retry: ulangPengumuman,
  refetchOnWindowFocus: selainBelumAda,
  refetchOnReconnect: selainBelumAda,
  staleTime: 30 * 1000,
});

export const opsiRincian = (klien, { userId, sekolahId, id }) => ({
  queryKey: [KUNCI_PENGUMUMAN, 'rincian', userId, sekolahId, id],
  queryFn: hormati429(`pgm:rincian:${id}`, async () => bacaRincian((await klien.get(jalurSatu(id))).data)),
  retry: ulangPengumuman,
});

export const kirimPengumuman = (klien, badan, kunci) => hormati429('pgm:kirim', async () => (
  bacaTerbuat((await klien.post(JALUR_PENGUMUMAN, badan, { headers: { 'Idempotency-Key': kunci } })).data)
))();

export const SELANG_MENGIRIM_MS = 5000;
export const BATAS_MENGIRIM_MS = 2 * 60_000;

/**
 * Selama masih ada baris "mengirim", daftar disegarkan tiap 5 detik, paling lama 2 menit. `sejak`: ref waktu baris
 * pertama terlihat mengirim.
 */
export function selangMengirim(daftar, sejak, sekarang = Date.now()) {
  if (!daftar?.some((p) => p.status === 'mengirim')) {
    sejak.current = null;
    return false;
  }
  sejak.current ??= sekarang;
  return sekarang - sejak.current < BATAS_MENGIRIM_MS ? SELANG_MENGIRIM_MS : false;
}

/** `selangMengirim` untuk `refetchInterval`: berhenti saat akses ditolak (403) atau endpoint belum ada. */
export const selangDaftar = (galat, daftar, sejak) => (
  galat?.response?.status === 403 || adalahEndpointBelumAda(galat) ? false : selangMengirim(daftar, sejak)
);

/** `jenis`: 'batalkan' (terjadwal), 'tarik' (terkirim), atau 'kirimUlang'. */
export const jalankanTindakan = (klien, jenis, id) => hormati429(`pgm:${jenis}:${id}`, () => tindak(klien, jenis, id))();

async function tindak(klien, jenis, id) {
  if (jenis === 'batalkan') {
    pastikanStatus((await klien.delete(jalurSatu(id))).data, id, 'dibatalkan');
    return null;
  }
  if (jenis === 'tarik') {
    pastikanStatus((await klien.post(`${jalurSatu(id)}/tarik`)).data, id, 'ditarik');
    return null;
  }
  if (jenis === 'kirimUlang') return bacaDiantrekan((await klien.post(`${jalurSatu(id)}/kirim-ulang`)).data);
  throw new Error(`Tindakan tidak dikenal: ${jenis}`);
}
