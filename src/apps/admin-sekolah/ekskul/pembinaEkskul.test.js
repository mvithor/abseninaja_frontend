import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  gabungkanOpsiPembina,
  idPembinaUntukKirim,
  samaPembina,
  susunPembinaAwal,
} from './pembinaEkskul.js';

describe('susunPembinaAwal (M-1)', () => {
  it('memakai pembinaTerpilih dari detail ekskul, tanpa bergantung pada dropdown guru', () => {
    const detail = {
      id: 5,
      pembina_ids: [1, 2],
      pembinaTerpilih: [
        { id: 1, nama: 'Bu Ani' },
        { id: 2, nama: 'Pak Budi' },
      ],
    };
    assert.deepEqual(susunPembinaAwal(detail), [
      { id: 1, nama: 'Bu Ani' },
      { id: 2, nama: 'Pak Budi' },
    ]);
  });

  it('nama kosong diganti label pengganti tanpa membuang id', () => {
    assert.deepEqual(susunPembinaAwal({ pembinaTerpilih: [{ id: 3, nama: '' }] }), [
      { id: 3, nama: 'Pegawai 3' },
    ]);
  });

  it('cadangan pembina_ids bila pembinaTerpilih tidak ada, sehingga Simpan tidak menghapus pembina', () => {
    assert.deepEqual(susunPembinaAwal({ pembina_ids: [1, 2] }), [
      { id: 1, nama: 'Pegawai 1' },
      { id: 2, nama: 'Pegawai 2' },
    ]);
    assert.deepEqual(idPembinaUntukKirim(susunPembinaAwal({ pembina_ids: [1, 2] })), [1, 2]);
  });

  it('detail tanpa pembina menghasilkan larik kosong', () => {
    assert.deepEqual(susunPembinaAwal({}), []);
    assert.deepEqual(susunPembinaAwal(null), []);
  });
});

describe('gabungkanOpsiPembina dan samaPembina', () => {
  it('dropdown gagal atau belum dimuat: pembina terpilih tetap menjadi opsi', () => {
    const terpilih = [{ id: 1, nama: 'Bu Ani' }];
    assert.deepEqual(gabungkanOpsiPembina([], terpilih), terpilih);
    assert.deepEqual(gabungkanOpsiPembina(undefined, terpilih), terpilih);
  });

  it('tidak menggandakan pembina yang sudah ada di dropdown, dan menambah pembina nonaktif', () => {
    const dropdown = [
      { id: 1, nama: 'Bu Ani' },
      { id: 4, nama: 'Pak Dedi' },
    ];
    const terpilih = [
      { id: 1, nama: 'Bu Ani' },
      { id: 9, nama: 'Pak Lama' },
    ];
    assert.deepEqual(gabungkanOpsiPembina(dropdown, terpilih), [
      { id: 1, nama: 'Bu Ani' },
      { id: 4, nama: 'Pak Dedi' },
      { id: 9, nama: 'Pak Lama' },
    ]);
    assert.equal(gabungkanOpsiPembina(dropdown, [{ id: '4', nama: 'x' }]), dropdown);
  });

  it('kesamaan berdasarkan id angka maupun teks', () => {
    assert.equal(samaPembina({ id: 1 }, { id: '1' }), true);
    assert.equal(samaPembina({ id: 1 }, { id: 2 }), false);
    assert.equal(samaPembina({}, {}), false);
  });
});
