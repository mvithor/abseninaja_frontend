// Unduhan dan pratinjau berkas tugas atau jawaban murid terikat sesi masuk dan dibatalkan saat barisnya dilepas.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
let permintaan;
let tersimpan;
before(async () => {
  globalThis.document = {
    createElement: () => ({ style: {}, click() { tersimpan.push(this.download); }, remove() {} }),
    body: { appendChild: () => {} },
  };
  globalThis.__klienUji = {
    get: (url, cfg) => new Promise((jawab, tolak) => { permintaan.push({ url, cfg, jawab, tolak }); }),
  };
  m = await muatModulUji(
    { berkas: 'src/apps/guru-sekolah/tugas/BerkasGuru.jsx', sesi: 'src/utils/cacheSesi.js' },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default globalThis.__klienUji;' } },
  );
});
beforeEach(() => { permintaan = []; tersimpan = []; });

const tunggu = () => new Promise((r) => { setTimeout(r, 10); });
const LAMPIRAN = [{ id: 'l-1', file_name: 'jawaban.png', berkas: { id: 'b1', unduh: '/api/v1/berkas/b1', tipe: 'image/png', nama: 'jawaban.png' } }];
const PNG = () => ({ data: new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], { type: 'image/png' }), headers: {} });

const daftar = () => renderDangkal(m.berkas.default, { lampiran: LAMPIRAN });
const tombol = (layar, teks) => cariSemua(layar.render(), (e) => e.type === 'button' && e.props.children === teks)[0];
const pasangBaris = () => {
  const el = cariNama(daftar().render(), 'Baris');
  const layar = renderDangkal(el.type, el.props);
  return { layar, unduh: () => tombol(layar, 'Unduh').props.onClick() };
};
const pasangPratinjau = () => {
  const induk = daftar();
  const baris = cariNama(induk.render(), 'Baris');
  baris.props.onLihat(baris.props.b);
  const el = cariNama(induk.render(), 'Pratinjau');
  const layar = renderDangkal(el.type, el.props);
  const cari = (cocok) => cariSemua(layar.render(), cocok);
  return { layar, gambar: () => cari((e) => e.type === 'img'), galat: () => cari((e) => e.props.role === 'alert') };
};

describe('unduhan berkas tugas', () => {
  it('sesi sama dan baris masih terpasang: disimpan, permintaannya membawa penjaga sesi', async () => {
    const b = pasangBaris();
    const jalan = b.unduh();
    await tunggu();
    assert.equal(permintaan[0].cfg.sesiMasihSama(), true);
    permintaan[0].jawab(PNG());
    await jalan;
    assert.deepEqual(tersimpan, ['jawaban.png']);
  });

  it('sesi berganti saat berkas dalam perjalanan: tidak disimpan ke perangkat', async () => {
    const b = pasangBaris();
    const jalan = b.unduh();
    await tunggu();
    m.sesi.naikkanGenerasiSesi();
    permintaan[0].jawab(PNG());
    await jalan;
    assert.deepEqual(tersimpan, []);
  });

  it('layar dibongkar: permintaan dibatalkan dan berkas tidak disimpan', async () => {
    const b = pasangBaris();
    const jalan = b.unduh();
    await tunggu();
    b.layar.bongkar();
    assert.equal(permintaan[0].cfg.signal?.aborted, true);
    permintaan[0].jawab(PNG());
    await jalan;
    assert.deepEqual(tersimpan, []);
  });
});

describe('pratinjau berkas tugas', () => {
  it('sesi sama: gambar tampil', async () => {
    const p = pasangPratinjau();
    await tunggu();
    permintaan[0].jawab(PNG());
    await tunggu();
    assert.equal(p.gambar().length, 1);
    p.layar.bongkar();
  });

  it('sesi berganti sebelum berkas tiba: tidak ditampilkan', async () => {
    const p = pasangPratinjau();
    await tunggu();
    assert.equal(permintaan[0].cfg.sesiMasihSama?.(), true);
    m.sesi.naikkanGenerasiSesi();
    permintaan[0].jawab(PNG());
    await tunggu();
    assert.equal(p.gambar().length, 0);
    assert.equal(p.galat().length, 0);
    p.layar.bongkar();
  });
});
