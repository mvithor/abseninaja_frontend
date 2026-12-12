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

/**
 * Nomor generasi sesi tab ini: SATU-SATUNYA batas generasi, dipakai semua jalur penghentian sesi (logout, keluar paksa,
 * kedaluwarsa pasif, penghentian karena tab lain, akun berganti) dan perubahan lingkup otorisasi (sekolah atau persona).
 * Penyimpan kunci hasil belum pasti (`hasilTidakPasti.js`) membaca nomor yang sama dan dikosongkan lewat pendengar generasi.
 */
let generasiSesi = 0;
const pendengarGenerasi = new Set();

export const ambilGenerasiSesi = () => generasiSesi;
export const naikkanGenerasiSesi = () => {
  generasiSesi += 1;
  [...pendengarGenerasi].forEach((fn) => {
    try {
      fn(generasiSesi);
    } catch {
      // Satu pendengar yang gagal tidak menahan yang lain.
    }
  });
  return generasiSesi;
};
/** @returns fungsi pencabut. Dipanggil setiap generasi naik. */
export const daftarkanPendengarGenerasi = (fn) => {
  pendengarGenerasi.add(fn);
  return () => { pendengarGenerasi.delete(fn); };
};
/** true bila `generasi` (dicatat saat permintaan dimulai) masih generasi sesi yang berlaku. */
export const sesiMasihSama = (generasi) => generasi === generasiSesi;
/** Merekam generasi sekarang; hasilnya fungsi `masihSah()` untuk dipanggil sebelum efek samping. */
export const rekamSesi = () => {
  const awal = generasiSesi;
  return () => awal === generasiSesi;
};

/** Galat untuk pengiriman yang dibatalkan karena sesi atau lingkup berganti sebelum permintaan dikirim (tanpa jaringan). */
export const galatSesiBerganti = () => Object.assign(new Error('Sesi berganti sebelum permintaan dikirim.'), {
  code: 'ERR_CANCELED',
  tanpaKirim: true,
});

/**
 * Membungkus opsi `useMutation`: generasi sesi dicatat saat mutasi dimulai (`onMutate`, hasilnya digabung ke konteks yang
 * sudah ada). Dua penjagaan:
 *  - KIRIM: `mutationFn` memeriksa generasi SEBELUM mengirim. Mutasi yang terjeda (luring) lalu dilanjutkan sesudah sesi atau
 *    lingkup berganti tidak mengirim apa pun. Mode jaringan bawaan `always`: tanpa jaringan mutasi gagal langsung, tidak
 *    mengantre menunggu daring (antrean seperti itu akan terkirim atas nama sesi yang berlaku saat itu).
 *  - HASIL: `onSuccess` hanya berjalan bila generasinya masih sama. `onError` dan `onSettled` tetap berjalan, tetapi `onError`
 *    ikut dilewati untuk sesi lama supaya pesan galat akun lama tidak muncul di layar sesi baru.
 * Pemanggil yang menulis cache di luar `useMutation` memakai `rekamSesi`.
 */
export function jagaMutasiSesi(opsi = {}) {
  const { onMutate, onSuccess, onError, mutationFn } = opsi;
  const sama = (konteks) => konteks && sesiMasihSama(konteks.generasiSesi);
  let generasiMulai = null;
  return {
    networkMode: 'always',
    ...opsi,
    mutationFn: mutationFn
      ? async (...argumen) => {
        if (generasiMulai !== null && !sesiMasihSama(generasiMulai)) throw galatSesiBerganti();
        return mutationFn(...argumen);
      }
      : undefined,
    onMutate: async (...argumen) => {
      const generasi = generasiSesi;
      generasiMulai = generasi;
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
 *
 * Opsi:
 *  - `muatUlangAktif`: kueri yang masih diamati DIRESET (data lama hilang dari tampilan) dan diambil ulang SATU kali; kueri
 *    tanpa pengamat dibuang. Tanpa opsi ini semua dibuang, yang tepat bila halaman pemiliknya segera dilepas. Pengamat yang
 *    tetap terpasang pada kueri yang dibuang tidak pernah menerima data baru, karena itu pembersihan di tempat memakainya.
 *  - `resetKonteks`: kueri konteks juga dibatalkan dan direset (identitas otorisasi berubah, jadi GET konteks yang sedang
 *    berjalan tidak boleh dipakai ulang). Tanpa opsi ini konteks hanya ditandai usang dan bertahan (navigasi dalam lingkup sama).
 *  - `saring`: hanya kueri yang lolos fungsi ini yang dibersihkan (mis. jepretan cache sebelum perpindahan portal).
 */
export function bersihkanCachePrivat(queryClient, {
  kecuali = null, segarkanKonteks = true, muatUlangAktif = false, resetKonteks = false, saring = null,
} = {}) {
  let dikecualikan = () => false;
  if (typeof kecuali === 'function') dikecualikan = kecuali;
  else if (Array.isArray(kecuali)) dikecualikan = (q) => kecuali.includes(q);
  else if (kecuali) dikecualikan = (q) => q === kecuali;
  const cakupan = (q) => !adalahKunciNetral(q.queryKey) && (!saring || saring(q));
  const privat = (q) => cakupan(q) && !dikecualikan(q);
  queryClient.cancelQueries({ predicate: privat });
  if (muatUlangAktif) {
    queryClient.removeQueries({ predicate: (q) => privat(q) && !q.isActive() });
    queryClient.resetQueries({ predicate: (q) => privat(q) && q.isActive() });
  } else {
    queryClient.removeQueries({ predicate: privat });
  }
  queryClient.getQueryCache().findAll({ predicate: (q) => cakupan(q) && dikecualikan(q) }).forEach((q) => {
    if (q.state.data !== undefined) q.setState({ data: undefined, dataUpdatedAt: 0 });
  });
  const kunciKonteks = [AKAR_KUNCI_NETRAL[0]];
  if (resetKonteks) {
    queryClient.cancelQueries({ queryKey: kunciKonteks });
    queryClient.resetQueries({ queryKey: kunciKonteks });
  } else if (segarkanKonteks) {
    queryClient.invalidateQueries({ queryKey: kunciKonteks });
  }
}

/**
 * Jepretan cache sekarang (Map kueri ke Set pengamat yang terpasang saat itu). Dipakai pemantau portal: hanya kueri yang SUDAH
 * ada sebelum perpindahan yang dibersihkan, dan pengamat baru dapat dibedakan dari pengamat lama.
 */
export const ambilJepretanCache = (queryClient) => new Map(
  queryClient.getQueryCache().getAll().map((q) => [q, new Set(q.observers)]),
);

/** Kunci localStorage milik fitur dummy yang sudah tidak ada; dibuang saat sesi berakhir supaya tidak terbaca akun berikutnya. */
export const KUNCI_SISA_PENYIMPANAN = Object.freeze(['pembekalan-pkl-plan-v1']);
export function hapusSisaPenyimpanan(penyimpanan) {
  // Akses `localStorage` (getter yang dapat melempar SecurityError) ada DI DALAM try, juga untuk nilai bawaan.
  try {
    const sasaran = penyimpanan ?? globalThis.localStorage;
    KUNCI_SISA_PENYIMPANAN.forEach((kunci) => sasaran?.removeItem?.(kunci));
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
