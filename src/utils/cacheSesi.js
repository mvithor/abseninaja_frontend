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

// Generasi yang dicatat saat sebuah mutasi DIMULAI, terikat pada objek `variables` yang sama yang diterima `mutationFn`. Opsi
// `useMutation` dibuat ulang tiap render dan TanStack mengganti fungsi `mutationFn` mutasi yang sedang berjalan dengan closure
// baru (`MutationObserver.setOptions`); closure baru itu tidak membawa catatan closure lama. Catatan pada `variables` selamat
// dari penggantian itu, jadi pemeriksaan sebelum kirim selalu memakai generasi saat mutasi itu dimulai.
const generasiMulaiPerVariabel = new WeakMap();
const adalahObjek = (nilai) => nilai !== null && (typeof nilai === 'object' || typeof nilai === 'function');

/**
 * Membungkus opsi `useMutation`: generasi sesi dicatat saat mutasi dimulai (`onMutate`, hasilnya digabung ke konteks yang
 * sudah ada). Dua penjagaan:
 *  - KIRIM: `mutationFn` memeriksa generasi SEBELUM mengirim, memakai generasi saat mutasi ITU dimulai (terikat pada objek
 *    `variables`, bukan pada closure opsi yang dapat diganti saat render ulang; untuk `variables` primitif catatan closure
 *    dipakai). Mutasi yang tertahan lalu dilanjutkan sesudah sesi atau lingkup berganti tidak mengirim apa pun.
 *  - HASIL: `onSuccess` hanya berjalan bila generasinya masih sama. `onError` ikut dilewati untuk sesi lama supaya pesan galat
 *    akun lama tidak muncul di layar sesi baru. `onSettled` tetap berjalan.
 * `networkMode` SELALU `'always'` dan tidak dapat diganti pemanggil: tanpa jaringan mutasi gagal langsung, tidak mengantre
 * menunggu daring (antrean seperti itu akan terkirim atas nama sesi yang berlaku saat itu). Pemakai wajib menerima perilaku itu.
 * Pemanggil yang menulis cache di luar `useMutation` memakai `rekamSesi`.
 */
export function jagaMutasiSesi(opsi = {}) {
  const { onMutate, onSuccess, onError, mutationFn } = opsi;
  const sama = (konteks) => konteks && sesiMasihSama(konteks.generasiSesi);
  let generasiMulai = null;
  return {
    ...opsi,
    networkMode: 'always',
    mutationFn: mutationFn
      ? async (variabel, ...sisa) => {
        const generasi = adalahObjek(variabel) && generasiMulaiPerVariabel.has(variabel)
          ? generasiMulaiPerVariabel.get(variabel)
          : generasiMulai;
        if (generasi !== null && !sesiMasihSama(generasi)) throw galatSesiBerganti();
        return mutationFn(variabel, ...sisa);
      }
      : undefined,
    onMutate: async (...argumen) => {
      const generasi = generasiSesi;
      generasiMulai = generasi;
      if (adalahObjek(argumen[0])) generasiMulaiPerVariabel.set(argumen[0], generasi);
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
 *  - `muatUlangAktif`: kueri yang masih diamati DIRESET di tempat (data lama hilang dari tampilan, TANPA memulai GET) dan kueri
 *    tanpa pengamat dibuang. Sesudah satu giliran pewaktu (halaman yang dipasang ulang karena generasi naik sudah melepas
 *    pengamat lamanya dan pengamat barunya mengambil data saat dipasang), kueri yang MASIH diamati dan belum diambil
 *    sejak reset (pengamat yang bertahan, mis. bilah sisi) diambil ulang SATU kali. Pengamat yang akan dilepas tidak memulai GET yang
 *    langsung dibatalkan, jadi pemasangan ulang tidak menghasilkan GET ganda. Tanpa opsi ini semua dibuang, yang tepat bila
 *    halaman pemiliknya segera dilepas.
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
    const direset = new Set();
    queryClient.getQueryCache().findAll({ predicate: (q) => privat(q) && q.isActive() }).forEach((q) => {
      q.reset();
      direset.add(q);
    });
    if (direset.size > 0) {
      setTimeout(() => {
        // Hanya kueri yang BELUM diambil sejak reset (pending dan menganggur): pengamat yang dipasang ulang sudah mengambilnya.
        queryClient.refetchQueries({
          type: 'active',
          predicate: (q) => direset.has(q) && q.state.status === 'pending' && q.state.fetchStatus === 'idle',
        });
      }, 0);
    }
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
