// Nama aksesibel tombol unduh.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { daftar, muatArsip, offering, pasang, tunggu } from './ujiArsip.js';

let m;
before(async () => { m = await muatArsip(); });

describe('nama aksesibel tombol unduh', () => {
  it('menyebut jenis, mapel, kelas, dan semester sehingga tiap tombol unik dan memuat teks yang terlihat', async () => {
    const data = [
      offering('o-1', 'ganjil', 'Matematika', 'XI-1'),
      offering('o-2', 'genap', 'Matematika', 'XI-1'),
    ];
    const h = pasang(m, () => ({ data: daftar({ data }) }));
    await tunggu();

    const tombol = h.tombolUnduh();
    const nama = tombol.map((t) => t.props['aria-label']);
    assert.equal(nama[0], 'Unduh Jurnal Matematika kelas XI-1 semester Ganjil');
    assert.equal(nama[3], 'Unduh Jurnal Matematika kelas XI-1 semester Genap');
    assert.equal(new Set(nama).size, nama.length);
    tombol.forEach((t, i) => assert.ok(nama[i].includes(h.teksTombol(t))));
    // Tombol asli (bukan elemen yang diberi onClick), jadi Tab, Enter, dan Spasi berlaku.
    assert.ok(tombol.every((t) => t.type.name === 'Button' && t.props.component === undefined));
  });
});
