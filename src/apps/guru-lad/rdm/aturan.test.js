import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isianSasBerlaku, jumlahDikosongkan, namaMurid, nilaiServer, pakaiSemuaSaran, petaNilaiSas, selSas, siapUntuk, susunBadan, tampilRdm,
  terkunciSas, ubahIsian, ubahSelSas,
} from './aturan.js';

const RDM = {
  pengaturan: { bobot: null, remedial: 'KKTP', susunan: 'TP' },
  lembar: [
    { jenis: 'TP', id: 31, ringkasan: null, saran_ringkasan: 'mengidentifikasi teks', kktp: null },
    { jenis: 'TP', id: 32, ringkasan: 'menulis teks', saran_ringkasan: 'menyusun teks', kktp: 70 },
  ],
};

describe('kesiapan', () => {
  it('tab hanya untuk kelas yang memakai RDM', () => {
    assert.equal(tampilRdm({ rapor: 'RDM' }), true);
    assert.equal(tampilRdm({ rapor: null }), false);
    assert.equal(tampilRdm({}), false);
  });

  it('halangan SAS tidak menahan berkas Sumatif, halangan umum menahan keduanya', () => {
    const sas = [{ tingkat: 'menghalangi', untuk: 'SAS' }, { tingkat: 'perlu_setuju', untuk: 'SUMATIF' }];
    assert.equal(siapUntuk(sas, 'SUMATIF'), true);
    assert.equal(siapUntuk(sas, 'SAS'), false);
    assert.equal(siapUntuk([{ tingkat: 'menghalangi', untuk: null }], 'SUMATIF'), false);
  });

  it('nama murid dibatasi', () => {
    const peta = new Map([[1, { nama: 'Dimas' }], [2, { nama: 'Sari' }], [3, { nama: 'Budi' }]]);
    assert.equal(namaMurid(peta, [1, 2, 3], 2), 'Dimas, Sari, dan 1 lainnya');
    assert.equal(namaMurid(peta, []), '');
  });
});

describe('pengaturan', () => {
  const server = nilaiServer(RDM);
  const isi = (...pasangan) => pasangan.reduce((e, [k, v]) => ubahIsian(e, server, k, v), {});

  it('hanya yang berubah dikirim; kosong menjadi null', () => {
    assert.deepEqual(susunBadan({}, server).badan, {});
    const edit = isi(['tp:31:ringkasan', '  memahami teks '], ['tp:32:kktp', ''], ['remedial', 'AWAL'], ['tp:32:ringkasan', 'menulis teks']);
    assert.deepEqual(susunBadan(edit, server).badan, {
      remedial: 'AWAL', tp: [{ id: 31, ringkasan: 'memahami teks' }, { id: 32, kktp: null }],
    });
  });

  it('bobot dikirim berpasangan dan diperiksa', () => {
    assert.ok(susunBadan(isi(['sumatif', '40']), server).galat.sas);
    assert.ok(susunBadan(isi(['sumatif', '0'], ['sas', '0']), server).galat.sas);
    assert.ok(susunBadan(isi(['sumatif', '101'], ['sas', '0']), server).galat.sumatif);
    assert.deepEqual(susunBadan(isi(['sumatif', '40'], ['sas', '60']), server).badan, { bobot: { sumatif: 40, sas: 60 } });
    const ada = nilaiServer({ ...RDM, pengaturan: { bobot: { sumatif: 40, sas: 60 }, remedial: 'KKTP', susunan: 'TP' } });
    assert.deepEqual(susunBadan({ sumatif: '', sas: '' }, ada).badan, { bobot: null });
  });

  it('spasi tambahan pada bobot tidak dikirim', () => {
    assert.deepEqual(susunBadan(isi(['sumatif', ' ']), server).badan, {});
    const ada = nilaiServer({ ...RDM, pengaturan: { bobot: { sumatif: 40, sas: 60 }, remedial: 'KKTP', susunan: 'TP' } });
    assert.deepEqual(susunBadan({ sumatif: '40 ' }, ada).badan, {});
  });

  it('KKTP 1 sampai 97 dan kalimat paling panjang 100 huruf', () => {
    for (const salah of ['0', '98', '7,5', 'x']) assert.ok(susunBadan(isi(['tp:31:kktp', salah]), server).galat['tp:31:kktp'], salah);
    assert.ok(susunBadan(isi(['tp:31:ringkasan', 'a'.repeat(101)]), server).galat['tp:31:ringkasan']);
    assert.ok(susunBadan(isi(['tp:31:ringkasan', 'a\u0007b']), server).galat['tp:31:ringkasan']);
  });

  it('isian untuk TP yang sudah dihapus tidak dikirim', () => {
    assert.deepEqual(susunBadan({ 'tp:99:ringkasan': 'x' }, server).badan, {});
  });

  it('susunan bab memakai kunci bab tanpa KKTP', () => {
    const bab = nilaiServer({ ...RDM, lembar: [{ jenis: 'BAB', id: 4, ringkasan: null, kktp: 75 }] });
    assert.equal('bab:4:kktp' in bab, false);
    assert.deepEqual(susunBadan(ubahIsian({}, bab, 'bab:4:ringkasan', 'membaca'), bab).badan, { bab: [{ id: 4, ringkasan: 'membaca' }] });
  });

  it('pakai semua saran mengisi yang kosong saja dan tidak menimpa ketikan', () => {
    assert.deepEqual(pakaiSemuaSaran({}, server, RDM.lembar), { 'tp:31:ringkasan': 'mengidentifikasi teks' });
    assert.deepEqual(pakaiSemuaSaran({ 'tp:31:ringkasan': 'ketikan' }, server, RDM.lembar), { 'tp:31:ringkasan': 'ketikan' });
  });
});

describe('nilai SAS', () => {
  const daftar = [
    { siswa_id: 1, nilai: 80, terkunci: true }, { siswa_id: 2, nilai: null, terkunci: false },
    { siswa_id: 3, nilai: 70, terkunci: false },
  ];
  const server = petaNilaiSas(daftar);
  const terkunci = terkunciSas(daftar);

  it('sel terkunci, tidak sah, dan asing tidak pernah dikirim', () => {
    const sel = selSas({ 1: '90', 2: '0', 3: 'abc', 9: '50' }, server, terkunci);
    assert.deepEqual(sel, [{ siswa_id: 2, nilai: 0 }]);
  });

  it('isian untuk murid yang sudah keluar, atau yang sudah sama dengan server, tidak berlaku', () => {
    assert.deepEqual(isianSasBerlaku({ 9: '999', 2: 'abc', 3: '70,0' }, server), { 2: 'abc' });
    assert.deepEqual(selSas({ 9: '50', 3: '70' }, server, terkunci), []);
  });

  it('isian yang sama dengan server dibuang, kosong berarti dikosongkan', () => {
    assert.deepEqual(ubahSelSas({ 3: '75' }, server, 3, '70'), {});
    const sel = selSas(ubahSelSas({}, server, 3, ''), server, terkunci);
    assert.deepEqual(sel, [{ siswa_id: 3, nilai: null }]);
    assert.equal(jumlahDikosongkan(sel, server), 1);
    assert.deepEqual(selSas(ubahSelSas({}, server, 3, '74,5'), server, terkunci), [{ siswa_id: 3, nilai: 74.5 }]);
  });
});
