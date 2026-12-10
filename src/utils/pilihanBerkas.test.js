import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { kosongkanBilaDitolak, kosongkanInputBerkas, perluKosongkanPilihan } from './pilihanBerkas.js';

describe('perluKosongkanPilihan', () => {
  it('menolak: { valid: false } dan false', () => {
    assert.equal(perluKosongkanPilihan({ valid: false, pesan: 'Terlalu besar.' }), true);
    assert.equal(perluKosongkanPilihan(false), true);
  });

  it('tidak mengosongkan: sah, kosong, atau tanpa keputusan', () => {
    assert.equal(perluKosongkanPilihan({ valid: true, file: {} }), false);
    assert.equal(perluKosongkanPilihan(true), false);
    assert.equal(perluKosongkanPilihan(undefined), false);
    assert.equal(perluKosongkanPilihan(null), false);
    assert.equal(perluKosongkanPilihan({}), false);
  });
});

describe('kosongkanInputBerkas dan kosongkanBilaDitolak', () => {
  it('berkas ditolak: value input dikosongkan dan hasilnya true', () => {
    const input = { value: 'C:\\fakepath\\besar.pdf' };
    assert.equal(kosongkanBilaDitolak(input, { valid: false, pesan: 'x' }), true);
    assert.equal(input.value, '');
  });

  it('berkas sah: input dibiarkan', () => {
    const input = { value: 'C:\\fakepath\\ok.pdf' };
    assert.equal(kosongkanBilaDitolak(input, { valid: true }), false);
    assert.equal(input.value, 'C:\\fakepath\\ok.pdf');
  });

  it('aman untuk input kosong atau bukan objek', () => {
    assert.doesNotThrow(() => kosongkanInputBerkas(null));
    assert.doesNotThrow(() => kosongkanInputBerkas(undefined));
    assert.doesNotThrow(() => kosongkanInputBerkas('teks'));
    assert.equal(kosongkanBilaDitolak(null, { valid: false }), true);
  });
});
