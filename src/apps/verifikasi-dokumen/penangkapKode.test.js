import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { pasangDomUji } from '../../utils/ujiDom.js';
import { pasangPeramban } from './perambanUji.js';
import { UMUR_TITIPAN_MS, pasangPenangkapKode, penangkapKode } from './penangkapKode.js';

const NOMOR = 'ABN-2026-HMPQ-RSTV-WXYZ';
const JALUR = `/verifikasi/${NOMOR}`;

let dom;
let peramban;
let lepasPenangkap;
const mulai = (url) => {
  peramban = pasangPeramban(url);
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

describe('penangkapKode', () => {
  it('muat pertama: fragmen dikosongkan saat dipasang, state riwayat dipertahankan, titipan diambil SEKALI', () => {
    peramban = pasangPeramban(`${JALUR}#kode=abcd-efgh-jkmn`);
    peramban.riwayat.replaceState({ idx: 4, key: 'kunci', usr: null }, '');
    lepasPenangkap = pasangPenangkapKode();
    assert.equal(peramban.url(), JALUR);
    assert.equal(peramban.lokasi.hash, '');
    assert.deepEqual(peramban.riwayat.state, { idx: 4, key: 'kunci', usr: null });
    assert.equal(penangkapKode.adaTertunda(NOMOR), true);
    assert.deepEqual(penangkapKode.ambil(NOMOR), { kode: 'ABCD-EFGH-JKMN' });
    assert.equal(penangkapKode.ambil(NOMOR), undefined, 'sekali pakai');
    assert.equal(penangkapKode.adaTertunda(NOMOR), false);
  });

  it('jalur lain tidak disentuh; fragmen tanpa kode dikosongkan tetapi tidak menitipkan apa pun', () => {
    mulai('/landing#kode=abcdefghjkmn');
    assert.equal(peramban.url(), '/landing#kode=abcdefghjkmn');
    lepasPenangkap();
    mulai(`${JALUR}#atas`);
    assert.equal(peramban.url(), JALUR);
    assert.equal(penangkapKode.ambil(NOMOR), undefined);
  });

  it('parameter kode rusak: dititipkan sebagai null (halaman meminta formulir); URL tetap bersih', () => {
    mulai(`${JALUR}#kode=abc`);
    assert.equal(peramban.url(), JALUR);
    assert.deepEqual(penangkapKode.ambil(NOMOR), { kode: null });
  });

  it('titipan hanya untuk nomornya; nomor lain tidak mengambil dan tidak menghapus', () => {
    mulai(`${JALUR}#kode=abcdefghjkmn`);
    assert.equal(penangkapKode.ambil('ABN-2026-2345-6789-ABCD'), undefined);
    assert.equal(penangkapKode.adaTertunda('ABN-2026-2345-6789-ABCD'), false);
    assert.deepEqual(penangkapKode.ambil(NOMOR), { kode: 'ABCD-EFGH-JKMN' });
  });

  it('kedaluwarsa: titipan yang tidak diambil dibuang', () => {
    mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
    mulai(`${JALUR}#kode=abcdefghjkmn`);
    mock.timers.tick(UMUR_TITIPAN_MS + 1);
    assert.equal(penangkapKode.adaTertunda(NOMOR), false);
    assert.equal(penangkapKode.ambil(NOMOR), undefined);
  });

  it('navigasi fragmen (popstate dan hashchange): dibersihkan SEBELUM pendengar lain yang terdaftar sesudahnya membaca lokasi, dan pelanggan diberi tahu', () => {
    mulai(JALUR);
    const terlihat = [];
    window.addEventListener('popstate', () => terlihat.push(window.location.hash)); // seperti router: terdaftar belakangan
    const kabar = [];
    const lepasLangganan = penangkapKode.langgan(() => kabar.push(penangkapKode.adaTertunda(NOMOR)));
    peramban.navigasiFragmen(`${JALUR}#kode=zzzzzzzzzzzz`);
    assert.deepEqual(terlihat, [''], 'pendengar belakangan tidak pernah melihat kode');
    assert.deepEqual(kabar, [true]);
    assert.equal(peramban.url(), JALUR);
    assert.deepEqual(penangkapKode.ambil(NOMOR), { kode: 'ZZZZ-ZZZZ-ZZZZ' });
    lepasLangganan();
  });

  it('idempoten untuk jendela yang sama dan pelepas mencabut pendengar serta membuang titipan', () => {
    mulai(`${JALUR}#kode=abcdefghjkmn`);
    const n = peramban.jumlahPendengar('popstate');
    assert.equal(pasangPenangkapKode(), lepasPenangkap);
    assert.equal(peramban.jumlahPendengar('popstate'), n);
    lepasPenangkap();
    assert.equal(peramban.jumlahPendengar('popstate'), 0);
    assert.equal(penangkapKode.adaTertunda(NOMOR), false);
  });

  it('tangkapSekarang (jaring pengaman): fragmen yang masih ada di URL ditangkap', () => {
    peramban = pasangPeramban(JALUR);
    lepasPenangkap = pasangPenangkapKode();
    peramban.riwayat.replaceState(null, '', `${JALUR}#kode=abcdefghjkmn`);
    penangkapKode.tangkapSekarang();
    assert.equal(peramban.url(), JALUR);
    assert.deepEqual(penangkapKode.ambil(NOMOR), { kode: 'ABCD-EFGH-JKMN' });
  });
});
