// Penjaga sesi untuk SEMUA portal: sesi tab ini harus sama dengan sesi yang tersimpan di penyimpanan bersama.
//
// Identitas sesi = (token, id akun, id sekolah). Berganti salah satunya berarti sesi lain. Tiga sumber perubahan:
//
//  1. Tab lain mengubah kunci persist (peristiwa `storage`): keluar, ganti akun, akun sekolah lain, atau token baru dengan
//     id sama. Tab ini menghentikan sesi lamanya SECARA LOKAL tanpa menulis ke kunci persist yang kini milik sesi lain: adaptor
//     penyimpanan sesi (`store/penyimpananBerpemilik.js`) memeriksa kepemilikan SAAT tulis dan membuang tulisan tab yang sudah
//     dihentikan, termasuk antrean Redux Persist yang sudah terjadwal (`persistor.pause()` tidak membatalkan antrean, jadi tidak
//     diandalkan). Permintaan dibatalkan, cache dikosongkan, generasi sesi naik; lalu tab dimuat ulang dan merehidrasi dari
//     penyimpanan (atau mendarat di /login). Tab TANPA sesi juga memuat ulang bila tab lain masuk.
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

/**
 * Kunci penyimpanan SESI: `persist:root`, kunci DAN format yang sama dengan versi sebelum SES-W (irisan `user` di bawah kunci
 * `user`, versi persist -1), supaya tab versi lama dan baru yang terbuka bersamaan sepakat tentang sesi. Daftar izin hanya
 * `user` (bidang yang dibutuhkan merehidrasi sesi) dan adaptor berpemilik (store/persistensi.js).
 */
export const KUNCI_SESI = 'persist:root';
/**
 * Kunci preferensi tampilan (customizer, sidebar): `persist:preferensi`, persistoid sendiri tanpa pemeriksaan sesi. Menulis
 * tema atau sidebar tidak pernah menyentuh kunci sesi.
 */
export const KUNCI_PREFERENSI = 'persist:preferensi';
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

/** Id sekolah sesi: dari state (`sekolahId`, diisi login dan jawaban konteks) atau, bila belum ada, klaim token. */
export const sekolahSesi = (user) => user?.sekolahId ?? (user?.accessToken ? sekolahDariToken(user.accessToken) : null);

/** Identitas sesi sebagai teks tunggal; null bila tidak ada sesi (tanpa token). */
export function identitasSesi(user) {
  if (!user?.accessToken) return null;
  return JSON.stringify([user.accessToken, user.userId ?? klaimToken(user.accessToken).userId ?? null, sekolahDariToken(user.accessToken)]);
}

/** Sekolah dianggap sama bila salah satu sisi belum diketahui (null) atau keduanya sama. */
export const sekolahCocok = (a, b) => a === null || b === null || a === undefined || b === undefined || String(a) === String(b);

/**
 * Memeriksa isi mentah kunci sesi. Redux Persist menulis irisan `user` sebagai teks JSON di bawah kunci `user` di dalam satu
 * objek JSON (`{"user":"{\"accessToken\":...}","_persist":"..."}`), sama dengan versi sebelum SES-W. Kunci lain di objek itu
 * (`customizer`, `pendaftaran` dari tab lama) diabaikan.
 *  - `{ status: 'kosong' }`: kunci tidak ada, atau ada tetapi tanpa token (sesi sudah berakhir).
 *  - `{ status: 'rusak' }`: ada tetapi tidak terbaca (bukan JSON). Tidak boleh dianggap "sesi hilang".
 *  - `{ status: 'sesi', userId, accessToken, sekolahId, identitas }`.
 */
export function periksaIsiPenyimpanan(nilai) {
  if (nilai === null || nilai === undefined) return { status: 'kosong' };
  if (typeof nilai !== 'string') return { status: 'rusak' };
  try {
    const akar = JSON.parse(nilai);
    if (!akar || typeof akar !== 'object') return { status: 'rusak' };
    if (!Object.hasOwn(akar, 'user')) return { status: 'kosong' };
    const user = typeof akar.user === 'string' ? JSON.parse(akar.user) : akar.user;
    if (!user || typeof user !== 'object' || !user.accessToken) return { status: 'kosong' };
    return {
      status: 'sesi',
      userId: user.userId ?? null,
      accessToken: user.accessToken,
      sekolahId: sekolahSesi(user),
      identitas: identitasSesi(user),
    };
  } catch {
    return { status: 'rusak' };
  }
}

/** Isi kunci sesi menjadi `{ userId, accessToken, sekolahId, identitas }`; null bila kosong, rusak, atau tanpa token. */
export function bacaSesiDariPenyimpanan(nilai) {
  const hasil = periksaIsiPenyimpanan(nilai);
  if (hasil.status !== 'sesi') return null;
  const { status: _status, ...sisa } = hasil;
  return sisa;
}

/** Tanda tangan konteks akun: sekolah (nama dan id) dan daftar persona. null bila belum diketahui (bukan perubahan). */
export function tandaKonteks(user) {
  const persona = Array.isArray(user?.daftarPersona)
    ? user.daftarPersona.map((p) => `${p?.kode}:${p?.tahun_ajaran_id ?? ''}`).sort().join('|')
    : null;
  return { sekolah: user?.sekolahNama ?? null, sekolahId: user?.sekolahId ?? null, persona };
}

/**
 * true bila lingkup otorisasi berubah: id sekolah (keduanya diketahui) atau daftar persona berbeda. NAMA sekolah hanya
 * penanda cadangan bila id belum diketahui pada salah satu sisi: sekolah yang sama dengan nama diubah (id dan persona tetap)
 * bukan perubahan lingkup, jadi halaman tidak dipasang ulang dan isian formulir tidak hilang.
 */
export function konteksBerubah(lama, baru) {
  const diketahui = (a) => a !== null && a !== undefined;
  const beda = (a, b) => diketahui(a) && diketahui(b) && String(a) !== String(b);
  const idDiketahui = diketahui(lama.sekolahId) && diketahui(baru.sekolahId);
  return (idDiketahui ? beda(lama.sekolahId, baru.sekolahId) : beda(lama.sekolah, baru.sekolah)) || beda(lama.persona, baru.persona);
}

/**
 * Memasang penjaga. Mengembalikan fungsi pelepas semua langganan.
 *
 * @param {object} p
 * @param {object} p.store penyimpan Redux (`getState`, `subscribe`)
 * @param {object} p.queryClient
 * @param {() => void} p.saatSesiBerakhir mengakhiri sesi tab ini (aplikasi: `dispatch(clearUser())`, yang memicu pembersih
 *   cache sesi dan penjaga rute ke /login)
 * @param {object} [p.kepemilikan] kepemilikan kunci sesi (`utils/kepemilikanSesi.js`), dipakai adaptor penyimpanan: tab yang
 *   dihentikan tidak lagi menulis apa pun ke kunci sesi, termasuk penulisan yang sudah terantre
 * @param {() => void} [p.hentikanPenyimpanan] lapis tambahan opsional untuk menjeda pembaruan penyimpanan. Aplikasi TIDAK
 *   memakainya: `persistor.pause()` hanya menghentikan jadwal tulis BARU dan tidak membatalkan antrean yang sudah ada, jadi
 *   perlindungan sebenarnya ada di adaptor penyimpanan (`kepemilikan`)
 * @param {() => void} [p.lanjutkanPenyimpanan] melanjutkannya bila tab ini ternyata masih hidup dan memulai sesi baru
 * @param {() => void} [p.muatUlang] memuat ulang tab agar merehidrasi dari penyimpanan (aplikasi: `location.reload`)
 * @param {{ addEventListener: Function, removeEventListener: Function }} [p.targetPenyimpanan] biasanya `window`
 * @param {object} [p.areaPenyimpanan] `localStorage`: peristiwa `storage` dari area lain (mis. sessionStorage) diabaikan
 * @param {{ addEventListener: Function, removeEventListener: Function, visibilityState?: string }} [p.targetDokumen] `document`
 * @param {() => string|null} [p.bacaPenyimpanan] membaca langsung kunci sesi (aplikasi: `localStorage.getItem`). Peristiwa
 *   `storage` hanya SINYAL: isi terkini dibaca lewat fungsi ini, bukan dari `newValue`.
 * @param {number} [p.jedaPeriksaMs] jeda pemeriksaan kedaluwarsa pasif; 0 mematikannya
 */
export function pasangPenjagaSesi({
  store, queryClient, saatSesiBerakhir, kepemilikan, hentikanPenyimpanan, lanjutkanPenyimpanan, muatUlang,
  targetPenyimpanan, areaPenyimpanan, targetDokumen, bacaPenyimpanan, jedaPeriksaMs = JEDA_PERIKSA_KEDALUWARSA_MS,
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

  // Hanya rehidrasi SESI (persistoid akar, kunci `persist:root`) yang ditunggu; preferensi punya persistoid sendiri.
  const sudahDirehidrasi = () => {
    const persist = store.getState()._persist;
    return !persist || persist.rehydrated === true;
  };

  const jedakan = () => {
    kepemilikan?.hentikan();
    hentikanPenyimpanan?.();
  };

  /** Menghentikan sesi tab ini tanpa menyentuh penyimpanan bersama. */
  const hentikanSesiLokal = () => {
    dijeda = true;
    identitasDihentikan = identitasSesi(store.getState().user);
    jedakan();
    naikkanGenerasiSesi();
    putuskanSoketSesi();
    queryClient.cancelQueries();
    queryClient.clear();
    saatSesiBerakhir?.();
    muatUlang?.();
  };

  /**
   * Bandingkan sesi tab ini dengan isi penyimpanan (hasil `periksaIsiPenyimpanan`).
   * @returns true bila sesi tab ini dihentikan atau tab dimuat ulang.
   */
  const samakanDenganPenyimpanan = (isi, { pembacaan = false, abaikanMenunggu = false } = {}) => {
    if (dijeda || !sudahDirehidrasi()) return false;
    // Isi yang tidak terbaca bukan bukti sesi sudah hilang.
    if (isi.status === 'rusak') return false;
    const user = store.getState().user;
    const sendiri = identitasSesi(user);
    const lain = isi.status === 'sesi' ? isi.identitas : null;
    if (sendiri !== null && sendiri === lain) pernahTerbaca = true;
    // Login lokal yang sah (atau rotasi token, atau keluar lokal) yang belum dituliskan membuat isi penyimpanan berbeda dari
    // state tab ini; itu bukan perubahan asing. Sesudah penulisannya DITOLAK (kunci milik sesi lain) tab mengikuti penyimpanan.
    if (!abaikanMenunggu && kepemilikan?.menungguTulis()) return false;
    // Peristiwa kedaluwarsa: isi terkini sudah sama dengan sesi tab ini (token dan akun; sekolah yang belum diketahui cocok).
    if (sendiri === lain && sekolahCocok(sekolahSesi(user), isi.sekolahId)) return false;
    // Penulisan sesi tab ini GAGAL (kuota penuh, akses ditolak): tab tidak dihentikan bila (a) kunci kosong dan sesi ini belum
    // pernah tersimpan (login yang tidak sempat ditulis; sesi yang PERNAH tersimpan lalu hilang adalah logout di tab lain),
    // atau (b) kunci masih berisi sesi terakhir yang pernah tersimpan milik tab ini (mis. rotasi token yang gagal ditulis).
    // Hanya sesi LAIN di penyimpanan (konflik pemilik) atau sesi tersimpan yang menghilang menghentikannya.
    if (sendiri !== null && kepemilikan?.gagalTulis?.()) {
      const dikenal = kepemilikan.ambilDikenal();
      if (lain === null && dikenal === null) return false;
      if (lain !== null && dikenal !== null && lain === dikenal.id) return false;
    }
    if (pembacaan && lain === null && (!pernahTerbaca || Date.now() - sesiBerubahPada < MASA_TENGGANG_TULIS_MS)) return false;
    if (sendiri === null) {
      // Tab tanpa sesi: tab lain masuk. Muat ulang supaya tab ini tidak kelak menulis `user` kosong menimpa sesi itu.
      dijeda = true;
      identitasDihentikan = null;
      jedakan();
      muatUlang?.();
      return true;
    }
    hentikanSesiLokal();
    return true;
  };

  /** Membaca isi terkini kunci sesi. `ok: false` bila pembaca tidak ada atau gagal (bukan berarti kunci hilang). */
  const bacaAman = () => {
    if (!bacaPenyimpanan) return { ok: false };
    try {
      return { ok: true, isi: periksaIsiPenyimpanan(bacaPenyimpanan() ?? null) };
    } catch {
      return { ok: false };
    }
  };

  // Penulisan sesi tab ini ditolak adaptor (kunci kini milik sesi lain): bandingkan dengan isi terkini tanpa menunggu peristiwa.
  const lepasDitolak = kepemilikan?.pasangSaatDitolak?.(() => {
    const baca = bacaAman();
    if (baca.ok) samakanDenganPenyimpanan(baca.isi, { abaikanMenunggu: true });
  });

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
      kepemilikan?.lanjutkan();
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
    // Lingkup otorisasi berubah (sekolah atau persona) pada sesi yang sama: generasi naik (mutasi dan unduhan yang dimulai di
    // lingkup lama tidak boleh menulis), permintaan lama dibatalkan, dan pengamat aktif mengambil data baru satu kali.
    if (berubah) {
      naikkanGenerasiSesi();
      bersihkanCachePrivat(queryClient, { muatUlangAktif: true, resetKonteks: true });
    }
  });

  const saatPenyimpananBerubah = (peristiwa) => {
    // sessionStorage (atau area lain) tidak menyimpan sesi: `key: null` dari area itu tidak memutus apa pun.
    if (areaPenyimpanan && peristiwa?.storageArea !== areaPenyimpanan) return;
    if (peristiwa?.key !== null && peristiwa?.key !== KUNCI_SESI) return;
    if (bacaPenyimpanan) {
      // Peristiwa hanya sinyal: isi terkini dibaca ulang. Peristiwa yang terlambat atau berurutan tidak dipercaya begitu saja.
      const baca = bacaAman();
      if (baca.ok) samakanDenganPenyimpanan(baca.isi);
      return;
    }
    samakanDenganPenyimpanan(periksaIsiPenyimpanan(peristiwa.key === null ? null : peristiwa.newValue));
  };
  targetPenyimpanan?.addEventListener?.('storage', saatPenyimpananBerubah);

  const periksaKedaluwarsa = () => {
    if (dijeda) return;
    // Penyimpanan dibandingkan lebih dulu: bila sudah milik sesi lain, `clearUser` di bawah akan menimpanya.
    const baca = bacaAman();
    if (baca.ok && samakanDenganPenyimpanan(baca.isi, { pembacaan: true })) return;
    const user = store.getState().user;
    if (!user?.accessToken || !isTokenExpired(user.accessToken)) return;
    naikkanGenerasiSesi();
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
    lepasDitolak?.();
    if (pewaktu) clearInterval(pewaktu);
    targetPenyimpanan?.removeEventListener?.('storage', saatPenyimpananBerubah);
    targetDokumen?.removeEventListener?.('visibilitychange', saatTampilBerubah);
  };
}
