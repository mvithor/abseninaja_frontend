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

  it('bukan rute VD-W (tepat dua segmen): null, termasuk segmen tambahan normal maupun rusak', () => {
    for (const jalur of [
      '/', '/verifikasi', '/verifikasi/', `/verifikasi/${NOMOR}/extra`, '/verifikasi/x/extra', '/verifikasi/x/extra%', `/verifikasi/${NOMOR}/%ZZ`,
      `/verifikasi/${NOMOR}/extra%E0%A4%A`, `/lain/${NOMOR}`, `/verifikasi-lain/${NOMOR}`, '/login', '', null, 5,
    ]) {
      assert.equal(analisisJalur(jalur), null, String(jalur));
    }
  });

  it('percent-encoding rusak pada NOMOR di rute VD-W: rusak; selain itu tidak disentuh', () => {
    for (const jalur of ['/verifikasi/ABN%ZZ', `/verifikasi/${NOMOR}%E0%A4%A`, '/VERIFIKASI/%', '/%76erifikasi/%E0', `/verifikasi//${NOMOR}%ZZ/`]) {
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

  it('state diteruskan APA ADANYA (tanpa key sekalipun): tidak ada penanda atau salinan baru yang disisipkan', () => {
    mulai(`${JALUR}#kode=abcdefghjkmn`);
    assert.equal(peramban.riwayat.state, null);
    assert.equal(peramban.panggilanGanti.length, 1);
    assert.equal(peramban.panggilanGanti[0].state, null);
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
    for (const tujuan of ['/landing#kode=abcdefghjkmn', `${JALUR}#atas`, '/login?x=1#bagian', 'http://lain.test/verifikasi/x#kode=abcdefghjkmn', '/verifikasi', `${JALUR}/extra#kode=abc`, '/verifikasi/x/extra%#kode=abcdefghjkmn']) {
      const state = { key: `k-${tujuan.length}` };
      peramban.riwayat.pushState(state, '', tujuan);
      const url = new URL(tujuan, 'http://uji.test');
      if (url.origin === 'http://uji.test') assert.equal(peramban.url(), `${url.pathname}${url.search}${url.hash}`, tujuan);
      assert.deepEqual(peramban.riwayat.state, state);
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
  it('popstate ke entri lain (tanpa kode, nomor sama): titipan dibuang, tidak dapat dipakai', async () => {
    mulai(JALUR);
    peramban.navigasiFragmen(`${JALUR}#kode=abcdefghjkmn`);
    assert.equal(penangkapKode.adaTertunda(NOMOR), 'sah');
    peramban.mundur();
    await new Promise((r) => { setImmediate(r); });
    assert.equal(peramban.url(), JALUR);
    assert.equal(penangkapKode.adaTertunda(NOMOR), undefined);
    assert.equal(penangkapKode.ambil(NOMOR), undefined);
  });

  it('PUSH sukses tanpa kode gugurkan titipan, juga ke nomor yang sama dan dengan state yang SAMA (menyalin state lama tidak menyelamatkan titipan)', () => {
    mulai(`${JALUR}#kode=abcdefghjkmn`, { idx: 0, key: 'asal', usr: null });
    assert.equal(penangkapKode.adaTertunda(NOMOR), 'sah');
    peramban.riwayat.pushState(peramban.riwayat.state, '', JALUR);
    assert.equal(penangkapKode.adaTertunda(NOMOR), undefined);
    assert.equal(penangkapKode.ambil(NOMOR), undefined);
  });

  it('PUSH ke jalur lain juga menggugurkan', () => {
    mulai(`${JALUR}#kode=abcdefghjkmn`);
    peramban.riwayat.pushState({ key: 'x' }, '', '/halaman-lain');
    assert.equal(penangkapKode.adaTertunda(NOMOR), undefined);
  });

  it('REPLACE yang mengubah tujuan menggugurkan (dua kali dengan state sama, pindah halaman lalu kembali)', () => {
    mulai(`${JALUR}#kode=abcdefghjkmn`, { idx: 0, key: 'asal', usr: null });
    const state = peramban.riwayat.state;
    peramban.riwayat.replaceState(state, '', '/halaman-lain');
    assert.equal(penangkapKode.adaTertunda(NOMOR), undefined, 'pindah halaman');
    peramban.riwayat.replaceState(state, '', JALUR);
    assert.equal(penangkapKode.adaTertunda(NOMOR), undefined, 'kembali ke nomor yang sama: titipan tidak hidup lagi');
    assert.equal(penangkapKode.ambil(NOMOR), undefined);
  });

  it('REPLACE inisialisasi React Router (tanpa URL, hanya state) dan REPLACE ke lokasi yang SAMA tidak menggugurkan', () => {
    mulai(`${JALUR}#kode=abcdefghjkmn`);
    peramban.riwayat.replaceState({ usr: null, key: 'default', idx: 0 }, '');
    peramban.riwayat.replaceState({ usr: null, key: 'default', idx: 0 }, '', undefined);
    peramban.riwayat.replaceState({ idx: 0 }, '', null);
    assert.equal(penangkapKode.adaTertunda(NOMOR), 'sah');
    peramban.riwayat.replaceState({ idx: 0 }, '', JALUR);
    assert.equal(penangkapKode.adaTertunda(NOMOR), 'sah', 'URL eksplisit yang sama dengan lokasi sekarang');
    assert.deepEqual(penangkapKode.ambil(NOMOR), { kode: KODE });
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

describe('penangkapKode: parameter kode di query dan di posisi mana pun pada fragmen', () => {
  it('query ?kode= dihapus dari URL, parameter lain dan jangkar dipertahankan; tanpa titipan', () => {
    const kasus = [
      [`${JALUR}?kode=abcdefghjkmn#atas`, `${JALUR}#atas`],
      [`${JALUR}?x=1&kode=abcdefghjkmn`, `${JALUR}?x=1`],
      [`${JALUR}?kode=abc&x=1&y=%20z`, `${JALUR}?x=1&y=%20z`],
      [`${JALUR}?a=1&kode=a&kode=b&b=2#atas`, `${JALUR}?a=1&b=2#atas`],
      [`/VERIFIKASI/${NOMOR}//?%6Bode=abcdefghjkmn`, JALUR],
    ];
    for (const [awal, akhir] of kasus) {
      lepasPenangkap?.();
      peramban?.lepas();
      mulai(awal);
      assert.equal(peramban.url(), akhir, awal);
      assert.equal(penangkapKode.adaTertunda(NOMOR), undefined, 'query tidak dipakai sebagai kode');
    }
  });

  it('query tanpa kode atau jalur lain tidak disentuh', () => {
    mulai(`${JALUR}?x=1#atas`);
    assert.equal(peramban.url(), `${JALUR}?x=1#atas`);
    assert.equal(peramban.panggilanGanti.length, 0);
    lepasPenangkap();
    peramban.lepas();
    mulai('/landing?kode=abc');
    assert.equal(peramban.url(), '/landing?kode=abc');
  });

  it('kode di posisi mana pun pada hash (#a&kode=, #a#kode=, #a?kode=): hash dibersihkan; sah dititipkan, rusak dititipkan sebagai rusak', () => {
    const kasus = [
      ['#a&kode=abcdefghjkmn', 'sah'], ['#a#kode=abcdefghjkmn', 'sah'], ['#a?kode=abcdefghjkmn', 'sah'], ['#a#kode=abc', 'rusak'],
      ['#a#kode=', 'rusak'], [`#a#kode=${'x'.repeat(3000)}`, 'rusak'],
    ];
    for (const [hash, status] of kasus) {
      lepasPenangkap?.();
      peramban?.lepas();
      mulai(`${JALUR}${hash}`);
      assert.equal(peramban.url(), JALUR, hash.slice(0, 20));
      assert.equal(penangkapKode.adaTertunda(NOMOR), status, hash.slice(0, 20));
    }
  });

  it('query dan hash berkode bersamaan: keduanya bersih, kode dari hash dititipkan', () => {
    mulai(`${JALUR}?x=1&kode=zzzz#kode=abcdefghjkmn`);
    assert.equal(peramban.url(), `${JALUR}?x=1`);
    assert.deepEqual(penangkapKode.ambil(NOMOR), { kode: KODE });
  });

  it('PUSH dengan query atau hash ganda berkode dibersihkan; jalur tambahan tidak diubah', () => {
    mulai(JALUR);
    peramban.riwayat.pushState({ a: 1 }, '', `${JALUR}?kode=x&y=2#atas`);
    assert.equal(peramban.url(), `${JALUR}?y=2#atas`);
    peramban.riwayat.pushState({ a: 2 }, '', `${JALUR}#a#kode=abcdefghjkmn`);
    assert.equal(peramban.url(), JALUR);
    assert.deepEqual(penangkapKode.ambil(NOMOR), { kode: KODE });
    peramban.riwayat.pushState(null, '', '/verifikasi/x/extra%#kode=abcdefghjkmn');
    assert.equal(peramban.url(), '/verifikasi/x/extra%#kode=abcdefghjkmn', 'bukan rute VD-W: apa adanya');
  });
});

describe('penangkapKode: pembungkus history tidak mengubah state, argumen, receiver, dan nilai balik', () => {
  const stateUji = [
    ['string', 'sebuah-string'], ['angka', 42], ['array', [1, 2, { a: 3 }]], ['null', null], ['objek bersarang', { a: { b: [1] }, key: undefined }],
    ['tanggal dan map', { t: new Date(0), m: new Map([[1, 2]]) }],
  ];
  for (const [nama, state] of stateUji) {
    it(`state ${nama} pada URL berkode diteruskan dengan bentuk aslinya (PUSH dan REPLACE)`, () => {
      mulai(JALUR);
      peramban.riwayat.pushState(state, '', `${JALUR}#kode=abcdefghjkmn`);
      assert.deepEqual(peramban.riwayat.state, state);
      assert.equal(Object.getPrototypeOf(Object(peramban.riwayat.state)), Object.getPrototypeOf(Object(state)));
      peramban.riwayat.replaceState(state, '', `${JALUR}#kode=zzzzzzzzzzzz`);
      assert.deepEqual(peramban.riwayat.state, state);
      assert.equal(peramban.url(), JALUR);
    });
  }

  it('state tak dapat dikloning: DataCloneError dari platform merambat; URL, riwayat, dan titipan tidak berubah', () => {
    mulai(JALUR);
    const panjang = peramban.semuaUrl().length;
    for (const nama of ['pushState', 'replaceState']) {
      assert.throws(() => peramban.riwayat[nama](() => 1, '', `${JALUR}#kode=abcdefghjkmn`), (galat) => galat.name === 'DataCloneError');
      assert.equal(peramban.url(), JALUR);
      assert.equal(peramban.semuaUrl().length, panjang);
      assert.equal(penangkapKode.adaTertunda(NOMOR), undefined);
    }
  });

  it('satu konversi URL: toString dipanggil tepat sekali, string yang sama diperiksa dan diteruskan', () => {
    mulai(JALUR);
    let n = 0;
    const url = { toString() { n += 1; return `${JALUR}#kode=abcdefghjkmn`; } };
    peramban.riwayat.pushState(null, '', url);
    assert.equal(n, 1);
    assert.equal(peramban.url(), JALUR);
    let m = 0;
    const lain = { toString() { m += 1; return '/halaman-lain'; } };
    peramban.riwayat.pushState(null, '', lain);
    assert.equal(m, 1);
    assert.equal(peramban.url(), '/halaman-lain');
  });

  it('receiver, jumlah argumen, dan nilai balik: diteruskan apa adanya (jendela tiruan dengan riwayat berpencatat)', () => {
    const panggilan = [];
    const riwayat = {
      state: null,
      pushState(...a) { panggilan.push({ ini: this, a }); return 'balik-push'; },
      replaceState(...a) { panggilan.push({ ini: this, a }); return 'balik-ganti'; },
    };
    const jendela = {
      history: riwayat,
      location: {
        origin: 'http://uji.test', href: `http://uji.test${JALUR}`, pathname: JALUR, search: '', hash: '',
      },
      addEventListener() {},
      removeEventListener() {},
    };
    const lepas = pasangPenangkapKode(jendela);
    try {
      assert.equal(riwayat.pushState({ s: 1 }, 'j', '/lain'), 'balik-push');
      assert.equal(panggilan.at(-1).ini, riwayat);
      assert.deepEqual(panggilan.at(-1).a, [{ s: 1 }, 'j', '/lain']);
      assert.equal(riwayat.replaceState({ s: 2 }, 'j'), 'balik-ganti');
      assert.equal(panggilan.at(-1).a.length, 2, 'argumen URL yang absen tetap absen');
      riwayat.replaceState({ s: 3 }, 'j', undefined);
      assert.equal(panggilan.at(-1).a.length, 3);
      assert.equal(panggilan.at(-1).a[2], undefined);
      riwayat.pushState({ s: 4 }, 'j', null);
      assert.equal(panggilan.at(-1).a[2], null);
      riwayat.pushState({ s: 5 }, '', `${JALUR}#kode=abcdefghjkmn`);
      assert.equal(panggilan.at(-1).a[2], JALUR, 'hanya URL berkode yang diganti');
      assert.deepEqual(panggilan.at(-1).a[0], { s: 5 });
      assert.equal(typeof panggilan.at(-1).a[2], 'string');
    } finally {
      lepas();
    }
  });
});
