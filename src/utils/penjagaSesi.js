// Penjaga sesi untuk SEMUA portal: sesi tab ini harus sama dengan sesi yang tersimpan di penyimpanan bersama.
//
// Identitas sesi = (token, id akun, id sekolah). Berganti salah satunya berarti sesi lain. Tiga sumber perubahan:
//
//  1. Tab lain mengubah kunci persist (peristiwa `storage`): keluar, ganti akun, akun sekolah lain, atau token baru dengan
//     id sama. Tab ini menghentikan sesi lamanya SECARA LOKAL: penyimpanan dijeda dulu (`persistor.pause`), supaya
//     `clearUser` tidak menulis sesi kosong ke kunci yang sekarang milik sesi lain; permintaan dibatalkan, cache dikosongkan,
//     generasi sesi naik; lalu tab dimuat ulang dan merehidrasi dari penyimpanan (atau mendarat di /login). Tab TANPA sesi
//     juga memuat ulang bila tab lain masuk, karena setiap perubahan state pada tab kosong menulis `user` kosong ke kunci bersama.
//  2. Tab kembali aktif (`visibilitychange`): penyimpanan dibaca langsung (peristiwa `storage` pada tab tersembunyi bisa
//     tertunda) dan kedaluwarsa diperiksa.
//  3. Kedaluwarsa pasif (`isTokenExpired`, tiap 30 detik): berlaku untuk semua portal. Penyimpanan dibandingkan lebih dulu;
//     bila isinya sudah milik sesi lain, jalurnya sama dengan butir 1 dan tidak menimpa apa pun.
//
// Sekolah dan persona di konteks akun (GET /konteks) yang berubah pada sesi yang sama membuang semua cache privat
// (`bersihkanCachePrivat`, kunci netral bertahan) tanpa mengakhiri sesi.

import { jwtDecode } from 'jwt-decode';
import isTokenExpired from './isTokenExpired.js';
import { bersihkanCachePrivat, naikkanGenerasiSesi } from './cacheSesi.js';
import { putuskanSoketSesi } from './soketSesi.js';

/** Kunci penyimpanan sesi bawaan aplikasi untuk store (store/persistensi.js: key 'root'). */
export const KUNCI_PERSIST = 'persist:root';
/** Jeda pemeriksaan kedaluwarsa pasif (ms). Memakai `isTokenExpired` yang sudah ada, tanpa dekoder JWT baru. */
export const JEDA_PERIKSA_KEDALUWARSA_MS = 30_000;
/** Sesudah sesi tab ini berubah, kunci yang masih kosong pada pembacaan langsung diberi waktu untuk ditulis penyimpan sesi. */
export const MASA_TENGGANG_TULIS_MS = 5_000;

const klaimToken = (token) => {
  try {
    const klaim = jwtDecode(token);
    return klaim && typeof klaim === 'object' ? klaim : {};
  } catch {
    return {};
  }
};

/** Id sekolah dari klaim token (bila ada); null bila token tidak membawanya. */
export const sekolahDariToken = (token) => {
  const klaim = klaimToken(token);
  return klaim.sekolah_id ?? klaim.sekolahId ?? klaim.idSekolah ?? null;
};

/** Identitas sesi sebagai teks tunggal; null bila tidak ada sesi (tanpa token). */
export function identitasSesi(user) {
  if (!user?.accessToken) return null;
  return JSON.stringify([user.accessToken, user.userId ?? klaimToken(user.accessToken).userId ?? null, sekolahDariToken(user.accessToken)]);
}

/**
 * Isi `persist:root` menjadi `{ userId, accessToken, identitas }`. Penyimpan sesi aplikasi menulis tiap irisan sebagai teks JSON
 * di dalam JSON. Nilai kosong (kunci dihapus), tanpa token, atau tak terbaca menghasilkan null: sesi sudah berakhir.
 */
export function bacaSesiDariPenyimpanan(nilai) {
  if (typeof nilai !== 'string') return null;
  try {
    const akar = JSON.parse(nilai);
    const user = typeof akar?.user === 'string' ? JSON.parse(akar.user) : akar?.user;
    if (!user || typeof user !== 'object' || !user.accessToken) return null;
    return { userId: user.userId ?? null, accessToken: user.accessToken, identitas: identitasSesi(user) };
  } catch {
    return null;
  }
}

/** Tanda tangan konteks akun: sekolah dan daftar persona. null bila belum diketahui (bukan perubahan). */
export function tandaKonteks(user) {
  const persona = Array.isArray(user?.daftarPersona)
    ? user.daftarPersona.map((p) => `${p?.kode}:${p?.tahun_ajaran_id ?? ''}`).sort().join('|')
    : null;
  return { sekolah: user?.sekolahNama ?? null, persona };
}

/** true bila konteks lama dan baru sama-sama diketahui pada salah satu sisi dan berbeda. */
export function konteksBerubah(lama, baru) {
  const beda = (a, b) => a !== null && b !== null && a !== b;
  return beda(lama.sekolah, baru.sekolah) || beda(lama.persona, baru.persona);
}

/**
 * Memasang penjaga. Mengembalikan fungsi pelepas semua langganan.
 *
 * @param {object} p
 * @param {object} p.store penyimpan Redux (`getState`, `subscribe`)
 * @param {object} p.queryClient
 * @param {() => void} p.saatSesiBerakhir mengakhiri sesi tab ini (aplikasi: `dispatch(clearUser())`, yang memicu pembersih
 *   cache sesi dan penjaga rute ke /login)
 * @param {() => void} [p.hentikanPenyimpanan] menjeda penulisan ke penyimpanan bersama (aplikasi: `persistor.pause`)
 * @param {() => void} [p.lanjutkanPenyimpanan] melanjutkannya bila tab ini ternyata masih hidup dan memulai sesi baru
 * @param {() => void} [p.muatUlang] memuat ulang tab agar merehidrasi dari penyimpanan (aplikasi: `location.reload`)
 * @param {{ addEventListener: Function, removeEventListener: Function }} [p.targetPenyimpanan] biasanya `window`
 * @param {{ addEventListener: Function, removeEventListener: Function, visibilityState?: string }} [p.targetDokumen] `document`
 * @param {() => string|null} [p.bacaPenyimpanan] membaca langsung `persist:root` (aplikasi: `localStorage.getItem`)
 * @param {number} [p.jedaPeriksaMs] jeda pemeriksaan kedaluwarsa pasif; 0 mematikannya
 */
export function pasangPenjagaSesi({
  store, queryClient, saatSesiBerakhir, hentikanPenyimpanan, lanjutkanPenyimpanan, muatUlang,
  targetPenyimpanan, targetDokumen, bacaPenyimpanan, jedaPeriksaMs = JEDA_PERIKSA_KEDALUWARSA_MS,
}) {
  /** Sesi tab ini sudah dihentikan karena tab lain; penulisan dijeda sampai tab dimuat ulang atau memulai sesi baru. */
  let dijeda = false;
  /** Identitas sesi tab ini saat dihentikan; hanya sesi yang BERBEDA darinya melanjutkan penyimpanan. */
  let identitasDihentikan = null;
  // Pembacaan langsung (bukan peristiwa) yang mendapati kunci kosong belum tentu berarti "keluar di tab lain": penulisan sesi
  // baru tab ini bisa belum tiba, atau penyimpanan tidak bisa dipakai. Kosong hanya dihitung bila sesi tab ini pernah terbaca
  // di penyimpanan dan sesinya sudah berumur lebih dari `MASA_TENGGANG_TULIS_MS`.
  let pernahTerbaca = false;
  let sesiBerubahPada = Date.now();
  let identitasTerakhir = identitasSesi(store.getState().user);
  let sekolahToken = sekolahDariToken(store.getState().user?.accessToken);
  let konteksSebelumnya = tandaKonteks(store.getState().user);
  let akunSebelumnya = store.getState().user?.userId ?? null;

  const sudahDirehidrasi = () => {
    const persist = store.getState()._persist;
    return !persist || persist.rehydrated === true;
  };

  /** Menghentikan sesi tab ini tanpa menyentuh penyimpanan bersama. */
  const hentikanSesiLokal = () => {
    dijeda = true;
    identitasDihentikan = identitasSesi(store.getState().user);
    hentikanPenyimpanan?.();
    naikkanGenerasiSesi();
    putuskanSoketSesi();
    queryClient.cancelQueries();
    queryClient.clear();
    saatSesiBerakhir?.();
    muatUlang?.();
  };

  /** Bandingkan sesi tab ini dengan isi penyimpanan. @returns true bila sesi tab ini dihentikan atau tab dimuat ulang. */
  const samakanDenganPenyimpanan = (nilai, { pembacaan = false } = {}) => {
    if (dijeda || !sudahDirehidrasi()) return false;
    const sendiri = identitasSesi(store.getState().user);
    const lain = bacaSesiDariPenyimpanan(nilai)?.identitas ?? null;
    if (sendiri !== null && sendiri === lain) pernahTerbaca = true;
    if (sendiri === lain) return false;
    if (pembacaan && lain === null && (!pernahTerbaca || Date.now() - sesiBerubahPada < MASA_TENGGANG_TULIS_MS)) return false;
    if (sendiri === null) {
      // Tab tanpa sesi: tab lain masuk. Muat ulang supaya tab ini tidak kelak menulis `user` kosong menimpa sesi itu.
      dijeda = true;
      identitasDihentikan = null;
      hentikanPenyimpanan?.();
      muatUlang?.();
      return true;
    }
    hentikanSesiLokal();
    return true;
  };

  const lepasStore = store.subscribe(() => {
    const user = store.getState().user;
    const identitasBaru = identitasSesi(user);
    if (identitasBaru !== identitasTerakhir) {
      identitasTerakhir = identitasBaru;
      sesiBerubahPada = Date.now();
    }
    // Sesi baru di tab yang masih hidup (muat ulang batal atau tertahan): penyimpanan dilanjutkan.
    if (dijeda && identitasBaru !== null && identitasBaru !== identitasDihentikan) {
      dijeda = false;
      lanjutkanPenyimpanan?.();
    }
    const sekolahBaru = sekolahDariToken(user?.accessToken);
    const konteksBaru = tandaKonteks(user);
    const akunBaru = user?.userId ?? null;
    const sekolahBerganti = user?.accessToken && sekolahToken !== null && sekolahBaru !== null && sekolahToken !== sekolahBaru;
    const berubah = (akunBaru === akunSebelumnya && konteksBerubah(konteksSebelumnya, konteksBaru)) || sekolahBerganti;
    if (user?.accessToken) {
      sekolahToken = sekolahBaru;
    } else {
      sekolahToken = null;
    }
    // Konteks mengikuti akun: pada pergantian atau keluar akun, tanda dasarnya diganti tanpa membersihkan (cache sesi sudah kosong).
    konteksSebelumnya = konteksBaru;
    akunSebelumnya = akunBaru;
    if (berubah) bersihkanCachePrivat(queryClient);
  });

  const saatPenyimpananBerubah = (peristiwa) => {
    if (peristiwa?.key !== null && peristiwa?.key !== KUNCI_PERSIST) return;
    // `key === null` (storage.clear) dan kunci yang dihapus membawa newValue null: sesi tersimpan sudah tidak ada.
    samakanDenganPenyimpanan(peristiwa.key === null ? null : peristiwa.newValue);
  };
  targetPenyimpanan?.addEventListener?.('storage', saatPenyimpananBerubah);

  const periksaKedaluwarsa = () => {
    if (dijeda) return;
    // Penyimpanan dibandingkan lebih dulu: bila sudah milik sesi lain, `clearUser` di bawah akan menimpanya.
    let tersimpan = null;
    try { tersimpan = bacaPenyimpanan?.() ?? null; } catch { tersimpan = null; }
    if (bacaPenyimpanan && samakanDenganPenyimpanan(tersimpan, { pembacaan: true })) return;
    const user = store.getState().user;
    if (!user?.accessToken || !isTokenExpired(user.accessToken)) return;
    queryClient.cancelQueries();
    queryClient.clear();
    putuskanSoketSesi();
    saatSesiBerakhir?.();
  };
  const pewaktu = jedaPeriksaMs > 0 ? setInterval(periksaKedaluwarsa, jedaPeriksaMs) : null;
  pewaktu?.unref?.();

  const saatTampilBerubah = () => {
    if (targetDokumen?.visibilityState === 'hidden') return;
    periksaKedaluwarsa();
  };
  targetDokumen?.addEventListener?.('visibilitychange', saatTampilBerubah);

  return () => {
    lepasStore();
    if (pewaktu) clearInterval(pewaktu);
    targetPenyimpanan?.removeEventListener?.('storage', saatPenyimpananBerubah);
    targetDokumen?.removeEventListener?.('visibilitychange', saatTampilBerubah);
  };
}
