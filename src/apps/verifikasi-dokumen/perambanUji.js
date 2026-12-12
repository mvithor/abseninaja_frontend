// Alat uji VD-W (hanya diimpor berkas `*.test.js`): peramban tiruan kecil dengan riwayat sesi sungguhan (URL, state, dorong,
// ganti, mundur, maju, navigasi fragmen) dan pendengar `popstate`/`hashchange`. Dipasang sebagai `window.location`, `window.history`,
// dan `addEventListener` global, sehingga `createBrowserRouter` dan penangkap kode membaca LOKASI YANG SAMA.

import { setImmediate } from 'node:timers';

const ASAL = 'http://uji.test';

export function pasangPeramban(urlAwal, { window: jendela = globalThis.window } = {}) {
  const entri = [{ url: urlAwal, state: null }];
  let indeks = 0;
  const pendengar = new Map();
  const panggilanGanti = [];
  // Relatif terhadap dokumen seperti peramban; jalur berawalan '//' pada entri awal dibaca sebagai jalur (bukan host).
  const url = (relatif) => (String(relatif).startsWith('//') ? new URL(`${ASAL}${relatif}`) : new URL(relatif, `${ASAL}${entri[indeks].url}`));
  const bagian = () => new URL(`${ASAL}${entri[indeks].url}`);
  const picu = (jenis) => (pendengar.get(jenis) ?? []).slice().forEach((fn) => fn({ type: jenis }));

  const dorong = (state, tujuan) => {
    // Semantik platform: state disalin lewat structuredClone (DataCloneError untuk fungsi, dst.) SEBELUM riwayat berubah.
    const salinan = structuredClone(state);
    entri.splice(indeks + 1);
    const u = url(tujuan);
    entri.push({ url: `${u.pathname}${u.search}${u.hash}`, state: salinan });
    indeks += 1;
  };

  const lokasi = {
    origin: ASAL,
    get href() { return `${ASAL}${entri[indeks].url}`; },
    get pathname() { return bagian().pathname; },
    get search() { return bagian().search; },
    get hash() { return bagian().hash; },
  };
  const riwayat = {
    scrollRestoration: 'auto',
    // Seperti peramban: `history.state` mengembalikan salinan, bukan objek yang sama dengan yang didorong.
    get state() { return structuredClone(entri[indeks].state); },
    get length() { return entri.length; },
    pushState(state, _judul, tujuan) { dorong(state, tujuan); },
    replaceState(state, _judul, tujuan) {
      const salinan = structuredClone(state);
      const u = tujuan == null ? null : url(tujuan);
      panggilanGanti.push({ state, url: u ? `${u.pathname}${u.search}${u.hash}` : null });
      entri[indeks] = { url: u ? `${u.pathname}${u.search}${u.hash}` : entri[indeks].url, state: salinan };
    },
    go(delta) {
      // Seperti peramban: perpindahan riwayat tidak serempak, lalu `popstate`.
      setImmediate(() => {
        const baru = indeks + delta;
        if (baru < 0 || baru >= entri.length) return;
        indeks = baru;
        picu('popstate');
      });
    },
    back() { riwayat.go(-1); },
    forward() { riwayat.go(1); },
  };
  const asli = {
    location: jendela.location, history: jendela.history, addEventListener: jendela.addEventListener, removeEventListener: jendela.removeEventListener,
  };
  jendela.location = lokasi;
  jendela.history = riwayat;
  jendela.addEventListener = (jenis, fn) => { pendengar.set(jenis, [...(pendengar.get(jenis) ?? []), fn]); };
  jendela.removeEventListener = (jenis, fn) => { pendengar.set(jenis, (pendengar.get(jenis) ?? []).filter((x) => x !== fn)); };

  return {
    lokasi,
    riwayat,
    panggilanGanti,
    url: () => entri[indeks].url,
    semuaUrl: () => entri.map((e) => e.url),
    jumlahPendengar: (jenis) => (pendengar.get(jenis) ?? []).length,
    /** Pengguna menempel atau membuka tautan yang hanya berbeda fragmen: entri baru, lalu `popstate` dan `hashchange`. */
    navigasiFragmen(tujuan) {
      // Navigasi dari peramban (bukan skrip): tidak melewati `history.pushState` yang mungkin dibungkus.
      dorong(null, tujuan);
      picu('popstate');
      picu('hashchange');
    },
    /** Menyisipkan entri mentah (mis. pemulihan sesi) tanpa peristiwa; dipakai bersama `mundur`/`maju`. */
    isiEntri(tujuan, posisi) {
      entri.splice(posisi ?? indeks, 0, { url: tujuan, state: null });
      if (posisi === undefined || posisi <= indeks) indeks += 1;
    },
    mundur: () => riwayat.back(),
    maju: () => riwayat.forward(),
    lepas() {
      Object.assign(jendela, asli);
      if (asli.location === undefined) delete jendela.location;
    },
  };
}

const giliran = () => new Promise((r) => { setImmediate(r); });

/** Menunggu sampai `kondisi()` benar (diamati), bukan jeda tetap. Gagal dengan pesan jelas bila tak tercapai. */
export async function sampai(kondisi, pesan = 'kondisi tidak tercapai', maks = 300) {
  for (let i = 0; i < maks; i += 1) {
    if (kondisi()) return;
    await giliran();
  }
  throw new Error(`Menunggu: ${pesan}`);
}

/** Memberi kesempatan pada pekerjaan tertunda (efek, janji, penjadwal React) sebelum menegaskan bahwa SESUATU TIDAK terjadi. */
export async function stabil(putaran = 12) {
  for (let i = 0; i < putaran; i += 1) {
    await giliran();
  }
}
