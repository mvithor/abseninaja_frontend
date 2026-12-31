// Jawaban yang terlambat sesudah pindah halaman, ganti tahun, atau ganti akun tidak berbuat apa pun.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  daftar, galatHttp, muatArsip, pasang, pasangDokumenTiruan, pdf, TA_LALU, tertunda, tunggu,
} from './ujiArsip.js';

let m;
let terunduh;
before(async () => { m = await muatArsip(); });
beforeEach(() => {
  terunduh = pasangDokumenTiruan();
  m.sesi.penyimpanKunciHasilTidakPasti.bersihkan();
});

const peristiwa = {
  'pindah halaman': (h) => h.bongkar(),
  'ganti tahun': (h) => h.pilihanTahun().props.onChange({ target: { value: TA_LALU } }),
  'ganti akun': () => m.sesi.penyimpanKunciHasilTidakPasti.bersihkan(),
};

async function mulaiUnduh() {
  const jawaban = tertunda();
  const h = pasang(m, (url) => (url.endsWith('/rekap') ? { data: daftar() } : jawaban.janji));
  await tunggu();
  h.tombolUnduh()[0].props.onClick();
  await tunggu();
  return { h, jawaban, cfg: h.permintaan[1].cfg };
}

describe('jawaban terlambat', () => {
  for (const [nama, picu] of Object.entries(peristiwa)) {
    it(`${nama}: PDF yang datang sesudahnya tidak diunduh`, async () => {
      const { h, jawaban } = await mulaiUnduh();
      picu(h);
      jawaban.selesai(pdf());
      await tunggu();
      assert.deepEqual(terunduh, []);
    });

    it(`${nama}: galat yang datang sesudahnya tidak menampilkan pesan`, async () => {
      const { h, jawaban } = await mulaiUnduh();
      picu(h);
      jawaban.gagal(galatHttp(400, new Blob([JSON.stringify({ message: 'Terlambat.' })])));
      await tunggu();
      assert.deepEqual(h.semua('AlertOtomatis'), []);
    });
  }

  for (const nama of ['pindah halaman', 'ganti tahun']) {
    it(`${nama}: permintaan dibatalkan dan giliran bebas seketika`, async () => {
      const { h, cfg } = await mulaiUnduh();
      assert.equal(cfg.signal.aborted, false);
      peristiwa[nama](h);
      assert.equal(cfg.signal.aborted, true);
      assert.equal(m.pembatas.pembatasUnduhArsip.berjalan(), null);
    });
  }

  it('permintaan terikat pada sesi pembuatnya supaya token akun lain tidak menempel', async () => {
    const { cfg } = await mulaiUnduh();
    assert.equal(cfg.sesiMasihSama(), true);
    m.sesi.penyimpanKunciHasilTidakPasti.bersihkan();
    assert.equal(cfg.sesiMasihSama(), false);
  });

  it('web tidak mengirim pilihan tanggal atau parameter apa pun pada unduhan', async () => {
    const { cfg, h } = await mulaiUnduh();
    assert.equal(cfg.params, undefined);
    assert.doesNotMatch(h.permintaan[1].url, /\?/);
  });
});
