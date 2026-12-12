import { setImmediate } from 'node:timers';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { pasangDomUji } from '../../utils/ujiDom.js';
import { pasangPeramban } from './perambanUji.js';
import {
  JALUR_TOLAK, UMUR_TITIPAN_MS, analisisJalur, pasangPenangkapKode, penangkapKode,
} from './penangkapKode.js';

const NOMOR = 'ABN-2026-HMPQ-RSTV-WXYZ';
const JALUR = `/verifikasi/${NOMOR}`;
const KODE = 'ABCD-EFGH-JKMN';

let dom;
let peramban;
let lepasPenangkap;
const mulai = (url, state) => {
  peramban = pasangPeramban(url);
  if (state) peramban.riwayat.replaceState(state, '');
  lepasPenangkap = pasangPenangkapKode();
};

beforeEach(() => { dom = pasangDomUji(); });
afterEach(() => {
  lepasPenangkap?.();
  peramban?.lepas();
  dom.lepas();
  mock.timers.reset();
  lepasPenangkap = null;
  peramban = null;
});

describe('analisisJalur (kanonikalisasi seperti React Router)', () => {
  it('jalur verifikasi dengan satu nomor, apa pun bentuknya, menghasilkan jalur kanonik', () => {
    for (const jalur of [
      JALUR, `${JALUR}/`, `${JALUR}//`, `${JALUR}///`, `//verifikasi/${NOMOR}`, `/verifikasi//${NOMOR}`, `/VERIFIKASI/${NOMOR}`,
      `/Verifikasi/${NOMOR}`, `/%76erifikasi/${NOMOR}`, `/%56ERIFIKASI/${NOMOR}`, `/verifikasi/ABN-2026-HMPQ-RSTV-WXY%5A`,
    ]) {
      const a = analisisJalur(jalur);
      assert.equal(a?.nomor, NOMOR, jalur);
      assert.match(a.jalurKanonik, /^\/verifikasi\/[^/]+$/, jalur);
    }
  });

  it('bukan jalur verifikasi bernomor: null (tanpa nomor, nomor lebih dari satu segmen, awalan lain)', () => {
    for (const jalur of ['/', '/verifikasi', '/verifikasi/', `/verifikasi/${NOMOR}/extra`, `/lain/${NOMOR}`, `/verifikasi-lain/${NOMOR}`, '/login', '', null, 5]) {
      assert.equal(analisisJalur(jalur), null, String(jalur));
    }
  });

  it('percent-encoding rusak pada jalur berawalan verifikasi: rusak (di segmen mana pun), selain itu tidak disentuh', () => {
    for (const jalur of ['/verifikasi/ABN%ZZ', `/verifikasi/${NOMOR}%E0%A4%A`, `/verifikasi/${NOMOR}/%ZZ`, '/VERIFIKASI/%', '/%76erifikasi/%E0']) {
      assert.deepEqual(analisisJalur(jalur), { rusak: true }, jalur);
    }
    assert.equal(analisisJalur('/lain/%ZZ'), null);
    assert.equal(analisisJalur('/verifikas%ZZ/x'), null);
  });
});

describe('penangkapKode: muat pertama dan popstate', () => {
  it('fragmen berkode: dikosongkan saat dipasang; state riwayat idx/key/usr tidak berubah; titipan diambil SEKALI', () => {
    const state = { idx: 4, key: 'kunci', usr: null };
    mulai(`${JALUR}#kode=abcd-efgh-jkmn`, state);
    assert.equal(peramban.url(), JALUR);
    assert.equal(peramban.lokasi.hash, '');
    assert.deepEqual(peramban.riwayat.state, state, 'state berkunci tidak ditambah apa pun');
    assert.equal(penangkapKode.adaTertunda(NOMOR), 'sah');
    assert.deepEqual(penangkapKode.ambil(NOMOR), { kode: KODE });
    assert.equal(penangkapKode.ambil(NOMOR), undefined, 'sekali pakai');
    assert.equal(penangkapKode.adaTertunda(NOMOR), undefined);
  });

  it('tanpa kunci pada state: hanya penanda entri yang ditambahkan, tanpa kode di state', () => {
    mulai(`${JALUR}#kode=abcdefghjkmn`);
    const state = peramban.riwayat.state;
    assert.match(state.vdw, /^vdw-/);
    assert.equal(JSON.stringify(state).toUpperCase().includes('ABCDEFGH'), false);
  });

  it('fragmen tanpa kode (#atas) DIPERTAHANKAN dan tidak memicu apa pun; jalur lain tidak disentuh', () => {
    mulai(`${JALUR}#atas`);
    assert.equal(peramban.url(), `${JALUR}#atas`);
    assert.equal(peramban.panggilanGanti.length, 0);
    assert.equal(penangkapKode.adaTertunda(NOMOR), undefined);
    lepasPenangkap();
    peramban.lepas();
    mulai('/landing#kode=abcdefghjkmn');
    assert.equal(peramban.url(), '/landing#kode=abcdefghjkmn');
  });

  it('parameter kode rusak (pendek, ganda, kosong, SANGAT panjang): dititipkan sebagai rusak dan URL bersih', () => {
    for (const hash of ['#kode=abc', `#kode=${'a'.repeat(12)}&kode=${'a'.repeat(12)}`, '#kode=', `#kode=${'a'.repeat(5000)}`]) {
      lepasPenangkap?.();
      peramban?.lepas();
      mulai(`${JALUR}${hash}`);
      assert.equal(peramban.url(), JALUR, hash.slice(0, 20));
      assert.equal(penangkapKode.adaTertunda(NOMOR), 'rusak', hash.slice(0, 20));
      assert.deepEqual(penangkapKode.ambil(NOMOR), { kode: null });
    }
  });

  it('variasi jalur: kapital, tersandi persen, garis miring ganda, sebagian tersandi: kode ditangkap dan jalur dikanonikkan tanpa hash', () => {
    const kasus = [`/VERIFIKASI/${NOMOR}`, `/%76erifikasi/${NOMOR}`, `${JALUR}//`, `${JALUR}/`, `//verifikasi/${NOMOR}`, '/verifikasi/ABN-2026-HMPQ-RSTV-WXY%5A'];
    for (const jalur of kasus) {
      lepasPenangkap?.();
      peramban?.lepas();
      mulai(`${jalur}#kode=abcdefghjkmn`);
      assert.match(peramban.url(), /^\/verifikasi\/[^/#?]+$/, jalur);
      assert.equal(peramban.lokasi.hash, '', jalur);
      assert.deepEqual(penangkapKode.ambil(NOMOR), { kode: KODE }, jalur);
    }
  });

  it('percent-encoding rusak: jalur diganti ke penolakan tetap SEBELUM router, hash dibuang, state dipertahankan, tanpa titipan', () => {
    const state = { idx: 1, key: 'k', usr: { a: 1 } };
    mulai('/verifikasi/ABN-2026-HMPQ-RSTV-WXY%ZZ#kode=abcdefghjkmn', state);
    assert.equal(peramban.url(), JALUR_TOLAK);
    assert.deepEqual(peramban.riwayat.state, state);
    assert.equal(penangkapKode.adaTertunda('tidak-sah'), undefined);
    assert.equal(penangkapKode.ambil('ABN-2026-HMPQ-RSTV-WXY%ZZ'), undefined);
  });

  it('titipan hanya untuk nomornya; nomor lain tidak mengambil dan tidak menghapus', () => {
    mulai(`${JALUR}#kode=abcdefghjkmn`);
    assert.equal(penangkapKode.ambil('ABN-2026-2345-6789-ABCD'), undefined);
    assert.equal(penangkapKode.adaTertunda('ABN-2026-2345-6789-ABCD'), undefined);
    assert.deepEqual(penangkapKode.ambil(NOMOR), { kode: KODE });
  });

  it('navigasi fragmen: dibersihkan SEBELUM pendengar yang terdaftar sesudahnya membaca lokasi, dan pelanggan diberi tahu', () => {
    mulai(JALUR);
    const terlihat = [];
    window.addEventListener('popstate', () => terlihat.push(window.location.hash)); // seperti router: terdaftar belakangan
    const kabar = [];
    const lepasLangganan = penangkapKode.langgan(() => kabar.push(penangkapKode.adaTertunda(NOMOR)));
    peramban.navigasiFragmen(`${JALUR}#kode=zzzzzzzzzzzz`);
    assert.deepEqual(terlihat, [''], 'pendengar belakangan tidak pernah melihat kode');
    assert.deepEqual(kabar, ['sah']);
    assert.equal(peramban.url(), JALUR);
    assert.deepEqual(penangkapKode.ambil(NOMOR), { kode: 'ZZZZ-ZZZZ-ZZZZ' });
    lepasLangganan();
  });

  it('tangkapSekarang (jaring pengaman): fragmen yang lolos dari pembungkus (riwayat mentah) tetap ditangkap', () => {
    peramban = pasangPeramban(JALUR);
    const mentah = peramban.riwayat.replaceState; // sebelum dibungkus
    lepasPenangkap = pasangPenangkapKode();
    mentah.call(peramban.riwayat, { idx: 0, key: 'a' }, '', `${JALUR}#kode=abcdefghjkmn`);
    assert.equal(peramban.url(), `${JALUR}#kode=abcdefghjkmn`);
    penangkapKode.tangkapSekarang();
    assert.equal(peramban.url(), JALUR);
    assert.deepEqual(penangkapKode.ambil(NOMOR), { kode: KODE });
  });
});

describe('penangkapKode: pushState dan replaceState dijaga (navigasi internal)', () => {
  it('PUSH ke jalur verifikasi berkode: URL bersih, state diteruskan, titipan terikat pada entri baru', () => {
    mulai(JALUR);
    peramban.riwayat.pushState({ usr: null, key: 'baru', idx: 1 }, '', `${JALUR}#kode=abcdefghjkmn`);
    assert.equal(peramban.url(), JALUR);
    assert.deepEqual(peramban.riwayat.state, { usr: null, key: 'baru', idx: 1 });
    assert.equal(peramban.semuaUrl().length, 2);
    assert.deepEqual(penangkapKode.ambil(NOMOR), { kode: KODE });
  });

  it('REPLACE ke jalur verifikasi berkode (kapital): dikanonikkan dan dibersihkan', () => {
    mulai(JALUR);
    peramban.riwayat.replaceState({ usr: null, key: 'ganti', idx: 0 }, '', `/VERIFIKASI/${NOMOR}/#kode=zzzzzzzzzzzz`);
    assert.equal(peramban.url(), JALUR);
    assert.deepEqual(penangkapKode.ambil(NOMOR), { kode: 'ZZZZ-ZZZZ-ZZZZ' });
  });

  it('PUSH ke jalur dengan encoding rusak: diganti ke penolakan tetap tanpa hash', () => {
    mulai(JALUR);
    peramban.riwayat.pushState({ key: 'x' }, '', `/verifikasi/${NOMOR}%ZZ#kode=abcdefghjkmn`);
    assert.equal(peramban.url(), JALUR_TOLAK);
  });

  it('jalur lain, jangkar tanpa kode, URL kosong, dan lintas origin diteruskan APA ADANYA (argumen dan hasil)', () => {
    mulai(JALUR);
    for (const tujuan of ['/landing#kode=abcdefghjkmn', `${JALUR}#atas`, '/login?x=1#bagian', 'http://lain.test/verifikasi/x#kode=abcdefghjkmn', '/verifikasi', `${JALUR}/extra#kode=abc`]) {
      const state = { key: `k-${tujuan.length}` };
      peramban.riwayat.pushState(state, '', tujuan);
      const url = new URL(tujuan, 'http://uji.test');
      if (url.origin === 'http://uji.test') assert.equal(peramban.url(), `${url.pathname}${url.search}${url.hash}`, tujuan);
      assert.equal(peramban.riwayat.state, state, 'objek state yang sama');
    }
    const sebelum = peramban.url();
    peramban.riwayat.replaceState({ idx: 9 }, '');
    assert.equal(peramban.url(), sebelum, 'replaceState tanpa URL tidak mengubah URL');
  });

  it('idempoten dan dapat dikembalikan: pasang ulang tidak membungkus dua kali; pelepas mengembalikan fungsi asli', () => {
    peramban = pasangPeramban(JALUR);
    const asliPush = peramban.riwayat.pushState;
    const asliGanti = peramban.riwayat.replaceState;
    lepasPenangkap = pasangPenangkapKode();
    const bungkusanPush = peramban.riwayat.pushState;
    assert.notEqual(bungkusanPush, asliPush);
    assert.equal(pasangPenangkapKode(), lepasPenangkap);
    assert.equal(peramban.riwayat.pushState, bungkusanPush, 'tidak dibungkus ulang');
    lepasPenangkap();
    assert.equal(peramban.riwayat.pushState, asliPush);
    assert.equal(peramban.riwayat.replaceState, asliGanti);
    lepasPenangkap = null;
  });
});

describe('penangkapKode: titipan terikat pada entri riwayat dan kedaluwarsa aktif', () => {
  it('kembali ke entri LAIN (tanpa kode, nomor sama): titipan dibuang, tidak dapat dipakai', async () => {
    mulai(JALUR);
    peramban.navigasiFragmen(`${JALUR}#kode=abcdefghjkmn`);
    assert.equal(penangkapKode.adaTertunda(NOMOR), 'sah');
    peramban.mundur();
    await new Promise((r) => { setImmediate(r); });
    assert.equal(peramban.url(), JALUR);
    assert.equal(penangkapKode.adaTertunda(NOMOR), undefined);
    assert.equal(penangkapKode.ambil(NOMOR), undefined);
  });

  it('entri lain aktif tanpa peristiwa (state berubah): titipan tidak lagi valid saat dibaca', () => {
    mulai(`${JALUR}#kode=abcdefghjkmn`, { idx: 0, key: 'asal', usr: null });
    assert.equal(penangkapKode.adaTertunda(NOMOR), 'sah');
    peramban.riwayat.replaceState({ idx: 0, key: 'lain', usr: null }, '');
    assert.equal(penangkapKode.adaTertunda(NOMOR), undefined);
  });

  it('timer kedaluwarsa menghapus titipan TANPA menunggu dibaca', () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
    mulai(`${JALUR}#kode=abcdefghjkmn`);
    mock.timers.tick(UMUR_TITIPAN_MS - 1);
    assert.equal(penangkapKode.adaTertunda(NOMOR), 'sah');
    mock.timers.tick(2);
    // Dibuang oleh timer, bukan oleh pembacaan: tanpa memanggil penangkapKode apa pun di antaranya.
    assert.equal(penangkapKode.ambil(NOMOR), undefined);
  });

  it('timer dibersihkan saat titipan dipakai dan saat pelepasan (tidak ada timer tersisa)', () => {
    const asli = { st: globalThis.setTimeout, ct: globalThis.clearTimeout };
    const aktif = new Set();
    globalThis.setTimeout = (fn, ms, ...a) => { const id = asli.st(fn, ms, ...a); if (ms === UMUR_TITIPAN_MS) aktif.add(id); return id; };
    globalThis.clearTimeout = (id) => { aktif.delete(id); return asli.ct(id); };
    try {
      mulai(`${JALUR}#kode=abcdefghjkmn`);
      assert.equal(aktif.size, 1);
      penangkapKode.ambil(NOMOR);
      assert.equal(aktif.size, 0, 'dipakai');
      peramban.navigasiFragmen(`${JALUR}#kode=zzzzzzzzzzzz`);
      assert.equal(aktif.size, 1);
      lepasPenangkap();
      lepasPenangkap = null;
      assert.equal(aktif.size, 0, 'pelepasan');
    } finally {
      [...aktif].forEach((id) => asli.ct(id));
      Object.assign(globalThis, { setTimeout: asli.st, clearTimeout: asli.ct });
    }
  });
});
