// Aturan kepemilikan kunci sesi saat tulis dan hapus (SES-W putaran 2, butir 1). Tabel keputusan murni; skenario dua dan tiga tab
// dengan Redux Persist nyata ada di `penjagaSesi.test.js`.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buatKepemilikanSesi, bersihkanPenyimpananBilaMilik, identitasDariIsi } from './kepemilikanSesi.js';

const A = '["token-a",1,null]';
const B = '["token-b",2,null]';
const C = '["token-c",3,null]';

/** Tab dengan sesi `sekarang`, yang terakhir mengetahui `dikenal` di penyimpanan. */
const tab = ({ sekarang = null, dikenal = null } = {}) => {
  const k = buatKepemilikanSesi();
  let id = sekarang;
  k.pasangIdentitasSekarang(() => id);
  k.catatDikenal(dikenal);
  return { k, ubahSekarang: (baru) => { id = baru; } };
};

describe('bolehMenulis', () => {
  it('tab yang dihentikan tidak menulis apa pun, walau isi sama dengan sesinya dan kunci kosong', () => {
    const { k } = tab({ sekarang: A, dikenal: A });
    assert.equal(k.bolehMenulis(A, null), true);
    k.hentikan();
    assert.equal(k.bolehMenulis(A, null), false);
    assert.equal(k.bolehMenulis(A, A), false);
    assert.equal(k.bolehMenulis(null, A), false);
    k.lanjutkan();
    assert.equal(k.bolehMenulis(A, A), true);
  });

  it('tulisan usang (isi bukan sesi tab sekarang) dibuang', () => {
    const { k } = tab({ sekarang: B, dikenal: A });
    assert.equal(k.bolehMenulis(A, A), false, 'isi akun lama sesudah tab berganti ke B');
    assert.equal(k.bolehMenulis(null, A), false, 'isi kosong padahal tab punya sesi B');
    assert.equal(k.bolehMenulis(B, A), true);
  });

  it('kunci kosong atau berisi sesi yang sama: boleh', () => {
    const { k } = tab({ sekarang: A });
    assert.equal(k.bolehMenulis(A, null), true);
    assert.equal(k.bolehMenulis(A, A), true);
  });

  it('kunci berisi sesi lain: hanya pemilik terakhir yang diketahui atau sesi baru milik tab yang boleh menimpa', () => {
    // Pemilik terakhir (dikenal A) memperbarui sesinya yang berubah (token baru): boleh.
    const pemilik = tab({ sekarang: B, dikenal: A });
    assert.equal(pemilik.k.bolehMenulis(B, A), true);
    // Penulisan sesi lama oleh tab usang saat kunci sudah milik C: dibuang.
    const usang = tab({ sekarang: A, dikenal: A });
    assert.equal(usang.k.bolehMenulis(A, C), false);
    // Login baru di tab ini menimpa sesi milik tab lain: sah.
    const baru = tab({ sekarang: B, dikenal: A });
    assert.equal(baru.k.bolehMenulis(B, C), true);
  });

  it('penulisan kosong: hanya dari pemilik terakhir yang diketahui (logout) atau saat kunci kosong', () => {
    const logout = tab({ sekarang: null, dikenal: A });
    assert.equal(logout.k.bolehMenulis(null, A), true);
    assert.equal(logout.k.bolehMenulis(null, null), true);
    const tanpaSesi = tab({ sekarang: null, dikenal: null });
    assert.equal(tanpaSesi.k.bolehMenulis(null, B), false, 'tab tanpa sesi tidak mengosongkan sesi tab lain');
    const usang = tab({ sekarang: null, dikenal: A });
    assert.equal(usang.k.bolehMenulis(null, B), false, 'tab usang (pemilik terakhir A) tidak mengosongkan sesi B');
  });
});

describe('bolehMenghapus', () => {
  it('kunci kosong, milik tab ini, atau sama dengan sesi tab sekarang: boleh; sesi lain: tidak', () => {
    const t = tab({ sekarang: null, dikenal: A });
    assert.equal(t.k.bolehMenghapus(null), true);
    assert.equal(t.k.bolehMenghapus(A), true);
    assert.equal(t.k.bolehMenghapus(B), false);
    t.ubahSekarang(B);
    assert.equal(t.k.bolehMenghapus(B), true);
  });

  it('tab yang dihentikan tidak menghapus', () => {
    const t = tab({ sekarang: null, dikenal: A });
    t.k.hentikan();
    assert.equal(t.k.bolehMenghapus(A), false);
    assert.equal(t.k.bolehMenghapus(null), false);
  });
});

describe('pembantu', () => {
  it('identitasDariIsi membaca isi persist; kosong, rusak, dan tanpa token menjadi null', () => {
    const isi = JSON.stringify({ user: JSON.stringify({ userId: 1, accessToken: 'tok' }) });
    assert.equal(identitasDariIsi(isi), '["tok",1,null]');
    for (const v of [null, undefined, '', '{', JSON.stringify({}), JSON.stringify({ user: '{"userId":1}' })]) assert.equal(identitasDariIsi(v), null);
  });

  it('bersihkanPenyimpananBilaMilik: membersihkan hanya bila kunci bukan milik sesi lain; galat penyimpanan tidak melempar', () => {
    const isiA = JSON.stringify({ user: JSON.stringify({ userId: 1, accessToken: 'tok' }) });
    const id = identitasDariIsi(isiA);
    let bersih = 0;
    const penyimpanan = (isi) => ({ getItem: () => isi, clear: () => { bersih += 1; } });
    const pemilik = tab({ sekarang: id, dikenal: id });
    assert.equal(bersihkanPenyimpananBilaMilik(penyimpanan(isiA), pemilik.k), true);
    assert.equal(bersihkanPenyimpananBilaMilik(penyimpanan(null), pemilik.k), true);
    const lain = JSON.stringify({ user: JSON.stringify({ userId: 2, accessToken: 'lain' }) });
    assert.equal(bersihkanPenyimpananBilaMilik(penyimpanan(lain), pemilik.k), false);
    assert.equal(bersih, 2);
    assert.equal(bersihkanPenyimpananBilaMilik({ getItem: () => { throw new Error('diblokir'); }, clear: () => {} }, pemilik.k), false);
  });
});
