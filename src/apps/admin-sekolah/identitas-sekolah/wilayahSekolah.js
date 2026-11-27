/**
 * Aturan murni wilayah bertingkat (provinsi sampai desa atau kelurahan).
 *
 * Daftar turunan disimpan per kode induk (kunci kueri memuat kode itu), sehingga jawaban lambat untuk induk
 * lama masuk ke cache induk lama dan tidak pernah menimpa daftar induk yang sedang dipilih.
 * Server mengirim `Cache-Control: private, max-age=86400`; muat ulang atas permintaan pengguna meminta peramban
 * melewati cache itu agar daftar yang baru diimpor terlihat.
 */

import { teksServerAman } from '../../../utils/hasilTidakPasti.js';

export const TINGKAT_WILAYAH = Object.freeze([
  Object.freeze({ kunci: 'provinsi', label: 'Provinsi', jalur: 'provinsi', induk: null }),
  Object.freeze({ kunci: 'kabupaten_kota', label: 'Kabupaten atau Kota', jalur: 'kabupaten-kota', induk: 'provinsi' }),
  Object.freeze({ kunci: 'kecamatan', label: 'Kecamatan', jalur: 'kecamatan', induk: 'kabupaten_kota' }),
  Object.freeze({ kunci: 'kelurahan_desa', label: 'Desa atau Kelurahan', jalur: 'desa-kelurahan', induk: 'kecamatan' }),
]);

const cariTingkat = (kunci) => TINGKAT_WILAYAH.find((tingkat) => tingkat.kunci === kunci);
const SEHARI_MS = 24 * 60 * 60 * 1000;
const PESAN_DAFTAR_GAGAL = 'Daftar wilayah belum dapat dimuat. Periksa koneksi lalu coba lagi.';

/** Nilai `wilayah` dari server menjadi pilihan `{ kode, nama } | null` per tingkat. */
export function wilayahDariIdentitas(wilayah) {
  return Object.fromEntries(TINGKAT_WILAYAH.map(({ kunci }) => {
    const { kode, nama } = wilayah?.[kunci] ?? {};
    return [kunci, kode ? { kode, nama: nama || kode } : null];
  }));
}

/** Memilih nilai pada satu tingkat; bila kodenya berubah, seluruh turunan dikosongkan. */
export function pilihWilayah(wilayah, kunci, pilihan) {
  const mulai = TINGKAT_WILAYAH.findIndex((tingkat) => tingkat.kunci === kunci);
  if (mulai < 0 || (wilayah[kunci]?.kode ?? null) === (pilihan?.kode ?? null)) return wilayah;
  const hasil = { ...wilayah };
  hasil[kunci] = pilihan ? { kode: pilihan.kode, nama: pilihan.nama } : null;
  for (const { kunci: turunan } of TINGKAT_WILAYAH.slice(mulai + 1)) hasil[turunan] = null;
  return hasil;
}

export const badanWilayah = (wilayah) => Object.fromEntries(
  TINGKAT_WILAYAH.map(({ kunci }) => [`${kunci}_kode`, wilayah[kunci]?.kode ?? null]),
);

export const wilayahSama = (a, b) => TINGKAT_WILAYAH.every(
  ({ kunci }) => (a[kunci]?.kode ?? null) === (b[kunci]?.kode ?? null),
);

/** Daftar opsi yang selalu memuat pilihan saat ini, walau daftar belum datang atau tidak memuatnya. */
export function opsiPilihanWilayah(daftar, terpilih) {
  const opsi = Array.isArray(daftar) ? daftar : [];
  if (!terpilih || opsi.some((satu) => satu.kode === terpilih.kode)) return opsi;
  return [terpilih, ...opsi];
}

const adalahDaftar = (nilai) => Array.isArray(nilai)
  && nilai.every((satu) => typeof satu?.kode === 'string' && typeof satu?.nama === 'string');

const galatDaftar = (pesan) => Object.assign(new Error(pesan), { pesanPengguna: pesan });

/** Opsi `useQuery` untuk satu daftar. `segarkan()` bernilai true berarti lewati cache peramban. */
export function opsiKueriWilayah(klien, kunci, kodeInduk, { segarkan } = {}) {
  const { jalur, induk } = cariTingkat(kunci);
  return {
    queryKey: ['wilayah-identitas', kunci, induk ? kodeInduk ?? null : null],
    enabled: !induk || Boolean(kodeInduk),
    staleTime: SEHARI_MS,
    retry: 1,
    queryFn: async ({ signal } = {}) => {
      let respons;
      try {
        respons = await klien.get(`/api/v1/admin-sekolah/wilayah/${jalur}`, {
          signal,
          params: induk ? { [induk]: kodeInduk } : undefined,
          ...(segarkan?.() ? { headers: { 'Cache-Control': 'no-cache' } } : {}),
        });
      } catch (err) {
        const data = err?.response?.data;
        throw galatDaftar(teksServerAman(data?.msg) ?? teksServerAman(data?.message) ?? PESAN_DAFTAR_GAGAL);
      }
      const daftar = respons?.data?.data;
      if (!adalahDaftar(daftar)) throw galatDaftar(PESAN_DAFTAR_GAGAL);
      return daftar;
    },
  };
}

/** Keadaan satu isian wilayah beserta keterangan yang ditampilkan di bawahnya. */
export function keadaanDaftarWilayah({ tingkat, kodeInduk, data, fetchStatus, isError, galat }) {
  const { label, induk } = cariTingkat(tingkat);
  if (induk && !kodeInduk) {
    return { jenis: 'menunggu_induk', nonaktif: true, pesan: `Pilih ${cariTingkat(induk).label} terlebih dahulu.` };
  }
  const hasil = (jenis, pesan = '') => ({ jenis, nonaktif: false, pesan });
  if (Array.isArray(data) && data.length > 0) return hasil('siap');
  // Galat atau luring diperiksa sebelum daftar kosong: TanStack mempertahankan `[]` lama saat muat ulang gagal.
  if (fetchStatus === 'paused') return hasil('luring', `Perangkat sedang luring. Daftar ${label} belum dimuat.`);
  if (isError && fetchStatus !== 'fetching') return hasil('galat', galat?.pesanPengguna ?? PESAN_DAFTAR_GAGAL);
  if (Array.isArray(data) && fetchStatus !== 'fetching') {
    return hasil('kosong', induk
      ? `Daftar ${label} untuk pilihan di atas belum tersedia di server.`
      : 'Daftar wilayah belum diimpor di server. Hubungi pengelola layanan; isian lain tetap dapat disimpan.');
  }
  return hasil('memuat', `Memuat daftar ${label}...`);
}
