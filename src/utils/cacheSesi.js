// Isi cache TanStack (data kueri dan mutasi, termasuk mutasi terjeda) milik sesi masuk yang membuatnya.
// Satu pendengar pada store menjangkau semua jalur yang mengakhiri sesi tanpa muat ulang halaman: keluar,
// keluar paksa, `?expired`, dan masuk akun lain.
//
// Tiga lapis, semuanya di berkas ini supaya satu tempat yang dibaca peninjau:
//  1. `pasangPembersihCacheSesi`: sesi berakhir atau berganti, seluruh cache dikosongkan dan GENERASI SESI naik.
//  2. Generasi sesi (`ambilGenerasiSesi`, `jagaMutasiSesi`): jawaban yang tiba SESUDAH sesi berakhir tidak boleh menulis cache
//     atau menjalankan efek samping (setQueryData, invalidasi, unduhan, isi formulir). `clear()` hanya membuang entri yang
//     ada; `onSuccess` mutasi yang sudah berjalan tetap dipanggil TanStack, jadi pemeriksaannya ada di pemanggil.
//  3. `bersihkanCachePrivat`: perpindahan portal, persona dicabut (403), atau sekolah dan persona di konteks berubah pada
//     sesi yang sama. Semua kueri dibuang kecuali daftar putih kunci netral (`AKAR_KUNCI_NETRAL`).

import { putuskanSoketSesi } from './soketSesi.js';

/** Nomor generasi sesi tab ini. Naik tiap kali sesi berakhir, berganti akun, atau dihentikan karena tab lain. */
let generasiSesi = 0;

export const ambilGenerasiSesi = () => generasiSesi;
export const naikkanGenerasiSesi = () => {
  generasiSesi += 1;
  return generasiSesi;
};
/** true bila `generasi` (dicatat saat permintaan dimulai) masih generasi sesi yang berlaku. */
export const sesiMasihSama = (generasi) => generasi === generasiSesi;
/** Merekam generasi sekarang; hasilnya fungsi `masihSah()` untuk dipanggil sebelum efek samping. */
export const rekamSesi = () => {
  const awal = generasiSesi;
  return () => awal === generasiSesi;
};

/**
 * Membungkus opsi `useMutation`: generasi sesi dicatat saat mutasi dimulai (`onMutate`, hasilnya digabung ke konteks yang
 * sudah ada) dan `onSuccess` hanya berjalan bila generasinya masih sama. `onError` dan `onSettled` tetap berjalan, tetapi
 * `onError` ikut dilewati untuk sesi lama supaya pesan galat akun lama tidak muncul di layar sesi baru.
 * Pemanggil yang menulis cache di luar `useMutation` memakai `rekamSesi`.
 */
export function jagaMutasiSesi(opsi = {}) {
  const { onMutate, onSuccess, onError } = opsi;
  const sama = (konteks) => konteks && sesiMasihSama(konteks.generasiSesi);
  return {
    ...opsi,
    onMutate: async (...argumen) => {
      const generasi = generasiSesi;
      const konteks = await onMutate?.(...argumen);
      return { ...(konteks && typeof konteks === 'object' ? konteks : {}), generasiSesi: generasi };
    },
    onSuccess: onSuccess
      ? (hasil, variabel, konteks, ...sisa) => (sama(konteks) ? onSuccess(hasil, variabel, konteks, ...sisa) : undefined)
      : undefined,
    onError: onError
      ? (galat, variabel, konteks, ...sisa) => (sama(konteks) ? onError(galat, variabel, konteks, ...sisa) : undefined)
      : undefined,
  };
}

/** Akar kunci kueri yang netral (tanpa data pribadi) dan boleh bertahan saat cache privat dibersihkan. */
export const AKAR_KUNCI_NETRAL = Object.freeze(['konteks']);
export const adalahKunciNetral = (kunci) => Array.isArray(kunci) && AKAR_KUNCI_NETRAL.includes(kunci[0]);

/**
 * Membuang semua kueri privat (selain daftar putih), membatalkan permintaan yang masih terbang, lalu menandai konteks akun
 * usang supaya disegarkan dari server. `kecuali` (sebuah Query, larik Query, atau fungsi penyaring; mis. kueri yang baru
 * menerima 403) hanya dikosongkan datanya, tidak dihapus: pengamat aktifnya tidak membuat kueri baru yang memicu GET ke
 * endpoint terlarang yang sama tanpa henti. Kueri baru sesudah pembersihan hanya berisi jawaban server dalam konteks yang
 * berlaku sekarang.
 */
export function bersihkanCachePrivat(queryClient, { kecuali = null, segarkanKonteks = true } = {}) {
  let dikecualikan = () => false;
  if (typeof kecuali === 'function') dikecualikan = kecuali;
  else if (Array.isArray(kecuali)) dikecualikan = (q) => kecuali.includes(q);
  else if (kecuali) dikecualikan = (q) => q === kecuali;
  const privat = (q) => !adalahKunciNetral(q.queryKey) && !dikecualikan(q);
  queryClient.cancelQueries({ predicate: privat });
  queryClient.removeQueries({ predicate: privat });
  queryClient.getQueryCache().findAll({ predicate: (q) => !adalahKunciNetral(q.queryKey) && dikecualikan(q) }).forEach((q) => {
    if (q.state.data !== undefined) q.setState({ data: undefined, dataUpdatedAt: 0 });
  });
  if (segarkanKonteks) queryClient.invalidateQueries({ queryKey: [AKAR_KUNCI_NETRAL[0]] });
}

/** Kunci localStorage milik fitur dummy yang sudah tidak ada; dibuang saat sesi berakhir supaya tidak terbaca akun berikutnya. */
export const KUNCI_SISA_PENYIMPANAN = Object.freeze(['pembekalan-pkl-plan-v1']);
export function hapusSisaPenyimpanan(penyimpanan = globalThis.localStorage) {
  try {
    KUNCI_SISA_PENYIMPANAN.forEach((kunci) => penyimpanan?.removeItem?.(kunci));
  } catch {
    // Penyimpanan tidak tersedia atau ditolak: tidak ada yang bisa dihapus.
  }
}

/** @returns fungsi untuk melepas pendengar. */
/** `saatBerakhir` (opsional) dipanggil sesudah cache dikosongkan, untuk membuang keadaan lain milik sesi (mis. tenggat). */
export function pasangPembersihCacheSesi({ store, queryClient, saatBerakhir }) {
  let sebelumnya = store.getState().user;
  return store.subscribe(() => {
    const kini = store.getState().user;
    const berakhir = Boolean(sebelumnya?.accessToken)
      && (!kini?.accessToken || kini.userId !== sebelumnya.userId);
    sebelumnya = kini;
    if (berakhir) {
      naikkanGenerasiSesi();
      queryClient.clear();
      hapusSisaPenyimpanan();
      putuskanSoketSesi();
      saatBerakhir?.();
    }
  });
}
