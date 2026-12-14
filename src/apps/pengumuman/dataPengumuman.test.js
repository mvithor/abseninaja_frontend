import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  petakanDaftar, petakanRincian, tandaiDibacaDiDaftar, tautanPengumuman, tidakTersedia,
} from './dataPengumuman.js';

const BADAN = {
  data: [
    { id: 'a', judul: 'Rapat', ringkas: 'Sabtu pukul 09.00', terkirim_at: '2026-12-14T02:00:00Z', dibaca_at: null },
    { id: 'b', judul: 'Libur', ringkas: 'Semester', terkirim_at: '2026-12-13T02:00:00Z', dibaca_at: '2026-12-13T03:00:00Z' },
  ],
  meta: { halaman: 1, per_halaman: 20, total: 41 },
};

describe('pemetaan respons pengumuman', () => {
  it('daftar: penanda belum dibaca dari dibaca_at, jumlah halaman dari meta', () => {
    const d = petakanDaftar(BADAN);
    assert.deepEqual(d.butir.map((b) => b.belumDibaca), [true, false]);
    assert.equal(d.butir[0].terkirimAt, '2026-12-14T02:00:00Z');
    assert.equal(d.total, 41);
    assert.equal(d.jumlahHalaman, 3);
  });

  it('daftar kosong tetap satu halaman; bentuk asing menjadi galat', () => {
    assert.equal(petakanDaftar({ data: [], meta: { total: 0 } }).jumlahHalaman, 1);
    assert.throws(() => petakanDaftar({}));
    assert.throws(() => petakanDaftar('<!doctype html>'));
  });

  it('rincian: isi dan nama sekolah; tanpa id menjadi galat', () => {
    const r = petakanRincian({ data: { id: 'a', judul: 'Rapat', isi: 'Baris 1\nBaris 2', terkirim_at: 'x', sekolah_nama: 'MTs Contoh' } });
    assert.equal(r.isi, 'Baris 1\nBaris 2');
    assert.equal(r.sekolahNama, 'MTs Contoh');
    assert.throws(() => petakanRincian({ data: null }));
  });

  it('404 dibaca sebagai tidak tersedia, galat lain tidak', () => {
    assert.equal(tidakTersedia({ response: { status: 404 } }), true);
    assert.equal(tidakTersedia({ response: { status: 500 } }), false);
    assert.equal(tidakTersedia(new Error('jaringan')), false);
  });

  it('penandaan dibaca hanya menyentuh butir yang dibuka', () => {
    const d = petakanDaftar(BADAN);
    const sesudah = tandaiDibacaDiDaftar(d, 'a');
    assert.deepEqual(sesudah.butir.map((b) => b.belumDibaca), [false, false]);
    assert.equal(d.butir[0].belumDibaca, true, 'data lama tidak diubah di tempat');
    assert.equal(tandaiDibacaDiDaftar(undefined, 'a'), undefined);
  });

  it('notifikasi dengan info_id menautkan ke rincian, tanpa info_id tidak', () => {
    assert.equal(tautanPengumuman({ info_id: 'a-1' }), '/dashboard/wali/pengumuman/a-1');
    assert.equal(tautanPengumuman({ info_id: '../x' }), '/dashboard/wali/pengumuman/..%2Fx');
    assert.equal(tautanPengumuman({ info_id: '  ' }), null);
    assert.equal(tautanPengumuman({ info_id: '.' }), null);
    assert.equal(tautanPengumuman({ info_id: '..' }), null);
    assert.equal(tautanPengumuman({ type: 'INFO' }), null);
  });
});
