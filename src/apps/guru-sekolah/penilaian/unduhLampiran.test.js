// Unduhan lampiran jawaban: tidak disimpan ke perangkat bila dialog sudah ditutup atau sesi masuk berganti.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import unduhLampiran from './unduhLampiran.js';

const BERKAS = { id: 'b1', unduh: '/api/v1/berkas/b1', tipe: 'application/pdf', nama: 'jawaban.pdf' };
const jalankan = async ({ sebelumTiba = () => {}, gagal = false, sah = { nilai: true } } = {}) => {
  const pengontrol = new AbortController();
  const tersimpan = [];
  const klien = {
    get: async () => {
      sebelumTiba({ pengontrol, sah });
      if (gagal) throw Object.assign(new Error('x'), { response: { status: 404, data: {} } });
      return { data: new Blob(['%PDF'], { type: 'application/pdf' }), headers: {} };
    },
  };
  const pesan = await unduhLampiran(BERKAS, {
    klien, signal: pengontrol.signal, masihSah: () => sah.nilai, picu: (_blob, nama) => tersimpan.push(nama),
  });
  return { pesan, tersimpan };
};

describe('unduhLampiran', () => {
  it('menyimpan berkas bila dialog masih terbuka dan sesi sama', async () => {
    assert.deepEqual(await jalankan(), { pesan: '', tersimpan: ['jawaban.pdf'] });
  });

  it('dialog ditutup atau sesi berganti saat berkas dalam perjalanan: tidak disimpan', async () => {
    assert.deepEqual((await jalankan({ sebelumTiba: ({ pengontrol }) => pengontrol.abort() })).tersimpan, []);
    assert.deepEqual((await jalankan({ sebelumTiba: ({ sah }) => { sah.nilai = false; } })).tersimpan, []);
  });

  it('galat ditampilkan hanya untuk sesi yang masih berlaku', async () => {
    assert.ok((await jalankan({ gagal: true })).pesan);
    assert.equal((await jalankan({ gagal: true, sebelumTiba: ({ sah }) => { sah.nilai = false; } })).pesan, '');
  });
});
