// Draf yang dikembalikan ke nilai awal, dan draf milik murid yang tidak lagi bisa disimpan. Semua nama karangan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { drafBerlaku, pakaiDasarKonflik, susunKiriman, tulisDraf } from './aturanNilai.js';

const BIDANG = { angka: 'score', catatan: 'feedback' };
const murid = (id, angka = null, catatan = null) => ({ id, nama: `Murid ${id}`, angka, catatan });

describe('draf yang dikembalikan', () => {
  it('angka kembali ke nilai awal dilepas, sehingga nilai server berikutnya yang tampil', () => {
    let d = tulisDraf({}, murid('a', 70), 'angka', '700');
    d = tulisDraf(d, murid('a', 70), 'angka', '70');
    assert.deepEqual(d, {});
    assert.deepEqual(tulisDraf(tulisDraf({}, murid('b'), 'angka', '5'), murid('b'), 'angka', ''), {});
  });

  it('hanya bidang yang kembali yang dilepas; bidang lain tetap terkirim', () => {
    let d = tulisDraf({}, murid('a', 70), 'angka', '75');
    d = tulisDraf(d, murid('a', 70), 'catatan', 'rapi');
    d = tulisDraf(d, murid('a', 70), 'angka', '70');
    assert.equal(d.a.angka, undefined);
    assert.deepEqual(susunKiriman(d, BIDANG).entries, [{ siswa_id: 'a', feedback: 'rapi' }]);
  });

  it('sesudah bentrok, isian yang sama dengan yang tersimpan tidak ditahan di draf', () => {
    const d = tulisDraf({}, murid('a', 70), 'angka', '95');
    assert.deepEqual(pakaiDasarKonflik(d, [{ siswa_id: 'a', score: 95 }], BIDANG), {});
  });

  it('murid yang terkunci atau keluar daftar tidak dihitung', () => {
    const d = { a: { angka: '1', dasar: { angka: null } }, b: { angka: '2', dasar: { angka: null } }, c: { angka: '3', dasar: { angka: null } } };
    assert.deepEqual(Object.keys(drafBerlaku(d, [{ id: 'a' }, { id: 'b', terkunci: true }])), ['a']);
  });
});

describe('useIsianNilai', () => {
  let m;
  before(async () => {
    globalThis.window = Object.assign(new EventTarget(), {
      location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x' },
      history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
    });
    globalThis.document = new EventTarget();
    m = await muatModulUji({ isian: 'src/apps/guru-sekolah/penilaian-bersama/useIsianNilai.js' });
  });

  it('murid yang dilewati lalu keluar daftar tidak membuat layar tetap belum disimpan', async () => {
    globalThis.__uji = { navigate: () => {} };
    let daftar = [murid('a'), murid('b')];
    let isian;
    const layar = renderDangkal(() => {
      isian = m.isian.default({
        murid: daftar, bidang: BIDANG, kirim: async () => ({ summary: { invalid: 1 }, results: [{ siswa_id: 'b', status: 'invalid' }] }),
      });
      return null;
    });
    isian.ubahAngka('a', '80');
    layar.render();
    isian.ubahAngka('b', '90');
    layar.render();
    await isian.simpan();
    daftar = [murid('a', 80)];
    layar.render();
    assert.equal(isian.kotor, false);
    assert.equal(isian.jumlahBerubah, 0);
    layar.bongkar();
  });
});
