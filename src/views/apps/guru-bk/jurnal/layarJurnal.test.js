// Jurnal Harian, Tambah, dan Ubah: metadata saja untuk rahasia, batas 1.000 per permintaan, murid lewat state router.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji } from '../../../../utils/ujiKomponen.js';
import {
  GANGGUAN, ID_JURNAL, ID_MURID, MURID, TIRUAN_BK, buatLingkungan, catatan, galat, jeda,
} from '../../../../components/jurnal-bk/ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    harian: 'src/views/apps/guru-bk/jurnal/JurnalHarianPage.jsx',
    tambah: 'src/views/apps/guru-bk/jurnal/JurnalAdd.jsx',
    ubah: 'src/views/apps/guru-bk/jurnal/JurnalEdit.jsx',
  }, { tiruan: TIRUAN_BK });
});

let env;
beforeEach(() => { env = buatLingkungan(); });
afterEach(() => env.tutup());

const muat = async (layar) => { layar.render(); return layar.tunggu(); };
const linimasa = (pohon) => cariNama(pohon, 'LinimasaJurnal').props;

describe('Jurnal Harian', () => {
  const daftar = (total) => (url, params) => (url.endsWith('/jurnal')
    ? { data: params.limit === 1 ? [] : [catatan()], meta: { total } }
    : { data: null });

  it('isi catatan rahasia dari daftar tidak disimpan maupun diteruskan ke linimasa', async () => {
    env.jawab = daftar(1);
    const pohon = await muat(env.pasang(m.harian.default));
    assert.equal(linimasa(pohon).entriList.length, 1);
    assert.doesNotMatch(JSON.stringify(linimasa(pohon).entriList), /ISI-/);
    assert.doesNotMatch(JSON.stringify(env.qc.getQueriesData({ queryKey: ['bk-jurnal'] })), /ISI-/);
  });

  it('muat lanjut di atas 1.000 tidak pernah mengirim limit lebih dari 1.000', async () => {
    env.jawab = daftar(1200);
    const layar = env.pasang(m.harian.default);
    await muat(layar);
    await jeda(450); // pewaktu pencarian 400 ms sudah lewat
    let pohon = layar.render();
    for (let i = 0; i < 20; i += 1) {
      linimasa(pohon).onMuatLagi();
      pohon = await muat(layar);
    }
    const terkirim = env.panggilan.filter((p) => p.url.endsWith('/jurnal'));
    assert.ok(terkirim.every((p) => p.params.limit <= 1000), 'limit melampaui batas server');
    const akhir = terkirim.at(-1).params;
    assert.deepEqual([akhir.page, akhir.limit], [2, 1000]);
    assert.equal(linimasa(pohon).total, 200, 'sisa yang dihitung mulai dari halaman ini');
    linimasa(pohon).onAwal();
    pohon = await muat(layar);
    assert.equal(linimasa(pohon).onAwal, undefined);
  });

  it('label rentang menulis kedua tahun hanya bila berbeda', async () => {
    env.jawab = daftar(1);
    const label = async (search) => {
      const pohon = await muat(env.pasang(m.harian.default, {}, { search }));
      return cariNama(pohon, 'SaringJurnal').props.labelRentang;
    };
    assert.equal(await label('dari=2000-01-01&sampai=2026-12-23'), '1 Jan 2000 – 23 Des 2026');
    assert.equal(await label('dari=2025-12-24&sampai=2026-12-23'), '24 Des 2025 – 23 Des 2026');
    assert.equal(await label('dari=2026-11-16&sampai=2026-12-15'), '16 Nov – 15 Des 2026');
    assert.equal(await label('dari=2026-12-01&sampai=2026-12-15'), '1 – 15 Des 2026');
  });

  it('nama murid dari state router lama tidak lagi dibaca', async () => {
    env.jawab = daftar(1);
    const pohon = await muat(env.pasang(m.harian.default, {}, { state: { muridTerpilih: MURID } }));
    assert.equal(cariNama(pohon, 'SaringJurnal').props.cari, '');
    assert.ok(env.panggilan.every((p) => p.params?.q === undefined));
  });
});

describe('Tambah catatan', () => {
  const state = { muridTerpilih: { id: ID_MURID, nama: MURID.nama, kelas: MURID.kelas } };

  it('murid dari state router terisi di formulir', async () => {
    env.jawab = () => ({ data: MURID });
    const pohon = await muat(env.pasang(m.tambah.default, {}, { state }));
    assert.deepEqual(cariNama(pohon, 'JurnalForm').props.siswaAwal, [
      { id: ID_MURID, nama: MURID.nama, nis: MURID.nis, kelas: MURID.kelas },
    ]);
  });

  it('akses sudah dicabut: murid tidak diisikan', async () => {
    env.jawab = () => { throw galat(404); };
    const pohon = await muat(env.pasang(m.tambah.default, {}, { state }));
    assert.deepEqual(cariNama(pohon, 'JurnalForm').props.siswaAwal, []);
    assert.doesNotMatch(JSON.stringify(pohon), /Murid Uji Akses/);
  });

  it('tanpa state: formulir biasa tanpa permintaan murid', async () => {
    const pohon = await muat(env.pasang(m.tambah.default));
    assert.deepEqual(cariNama(pohon, 'JurnalForm').props.siswaAwal, []);
    assert.equal(env.panggilan.length, 0);
  });
});

describe('Ubah catatan', () => {
  const milik = () => catatan({ bisa_ubah: true, dibaca_dengan_izin: false });
  const pasang = () => env.pasang(m.ubah.default, {}, { params: { id: ID_JURNAL } });

  it('salinan cache lama tidak mengisi formulir; isian berasal dari jawaban server', async () => {
    env.qc.setQueryData(['bk-jurnal-detail', ID_JURNAL], { ...milik(), uraian: null, isi_di_detail: true });
    env.qc.setQueryData(['bk-jurnal-detail', ID_JURNAL, undefined], { ...milik(), uraian: null, isi_di_detail: true });
    env.jawab = () => ({ data: milik() });
    const layar = pasang();
    assert.equal(cariNama(layar.render(), 'JurnalForm'), null);
    assert.equal(cariNama(await layar.tunggu(), 'JurnalForm').props.entri.uraian, 'ISI-URAIAN');
  });

  for (const [nama, ganggu] of Object.entries(GANGGUAN)) {
    it(`salinan cache lengkap, ${nama}: formulir tidak dipasang dan pesan gagal tampil`, async () => {
      env.qc.setQueryData(['bk-jurnal-detail', ID_JURNAL, undefined], milik());
      ganggu(env);
      const layar = pasang();
      assert.equal(cariNama(layar.render(), 'JurnalForm'), null);
      await jeda(60);
      const pohon = layar.render();
      assert.equal(cariNama(pohon, 'JurnalForm'), null);
      assert.match(JSON.stringify(pohon), /Catatan gagal dimuat/);
    });
  }

  it('akses ditolak saat diambil ulang: formulir dan cache hilang', async () => {
    env.jawab = () => ({ data: milik() });
    const layar = pasang();
    await muat(layar);
    env.jawab = () => { throw galat(404); };
    await env.qc.refetchQueries({ queryKey: ['bk-jurnal-detail'] });
    const pohon = await layar.tunggu();
    assert.equal(cariNama(pohon, 'JurnalForm'), null);
    assert.match(JSON.stringify(pohon), /tidak lagi dapat dibuka/);
    await jeda(60);
    layar.render();
    assert.doesNotMatch(JSON.stringify(env.qc.getQueriesData({ queryKey: ['bk-jurnal-detail'] })), /ISI-/);
    assert.equal(env.panggilan.length, 2);
  });
});
