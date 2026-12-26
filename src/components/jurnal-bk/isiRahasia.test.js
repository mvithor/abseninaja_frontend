// Isi jurnal rahasia hanya tampil sesudah GET /jurnal/:id menjawab, dan kosong bila akses ditolak.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji } from '../../utils/ujiKomponen.js';
import { GANGGUAN, ID_JURNAL, TIRUAN_BK, buatLingkungan, catatan, galat, jeda } from './ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    linimasa: 'src/apps/guru-bk/jurnal/LinimasaJurnal.jsx',
    dialog: 'src/components/jurnal-bk/PenangananDetailDialog.jsx',
    akses: 'src/components/jurnal-bk/useAksesRahasia.js',
    aturan: 'src/components/jurnal-bk/aksesBk.js',
  }, { tiruan: TIRUAN_BK });
});

let env;
beforeEach(() => { env = buatLingkungan(); });
afterEach(() => env.tutup());

const teks = (pohon) => JSON.stringify(pohon);
const detail = () => env.panggilan.filter((p) => p.url.endsWith(`/jurnal/${ID_JURNAL}`));
const cacheDetail = () => JSON.stringify(env.qc.getQueriesData({ queryKey: ['bk-jurnal-detail'] }));

const bukaBaris = (entri) => {
  const layar = env.pasang(m.linimasa.default, {
    entriList: [entri], total: 1, hariIni: '2026-12-02', onDetail: () => {}, onMuatLagi: () => {},
  });
  cariSemua(layar.render(), (el) => 'aria-expanded' in el.props)[0].props.onClick();
  return layar.render();
};

describe('aturan akses BK', () => {
  it('hanya 403 dan 404 yang dianggap penolakan; gangguan lain tetap dicoba ulang', () => {
    const { aksesDitolak, cobaUlangBk } = m.aturan;
    assert.deepEqual([403, 404, 500, undefined].map((s) => aksesDitolak(galat(s))), [true, true, false, false]);
    assert.equal(cobaUlangBk(0, galat(404)), false);
    assert.equal(cobaUlangBk(0, galat()), true);
  });

  it('baris rahasia disimpan tanpa isi; catatan biasa dan terbatas tidak diubah', () => {
    const { tanpaIsiRahasia } = m.aturan;
    const bersih = tanpaIsiRahasia(catatan());
    assert.doesNotMatch(teks(bersih), /ISI-/);
    assert.equal(bersih.isi_di_detail, true);
    assert.equal(bersih.judul, 'Judul catatan uji');
    const biasa = catatan({ rahasia: false });
    assert.equal(tanpaIsiRahasia(biasa), biasa);
    const terbatas = catatan({ terbatas: true });
    assert.equal(tanpaIsiRahasia(terbatas), terbatas);
  });

  it('daftar akses rahasia disimpan tanpa isi', async () => {
    env.jawab = () => ({ data: { masuk: [catatan()], keluar: [catatan()] } });
    let hasil;
    const layar = env.pasang(() => { hasil = m.akses.useDaftarAksesRahasia(); return null; });
    await layar.tunggu();
    assert.equal(hasil.data.masuk.length, 1);
    assert.doesNotMatch(teks(hasil.data), /ISI-/);
  });
});

describe('LinimasaJurnal: baris rahasia yang dibentangkan', () => {
  it('isi dari daftar tidak dipakai; isi diminta lewat komponen rincian', () => {
    const pohon = bukaBaris(catatan());
    assert.doesNotMatch(teks(pohon), /ISI-/);
    assert.ok(cariNama(pohon, 'RincianRahasia'));
  });

  it('baris berpenanda isi_di_detail (isi null) juga memakai rincian dari server', () => {
    const pohon = bukaBaris(catatan({ rahasia: true, isi_di_detail: true, uraian: null, tindakan: null, hasil: null }));
    assert.ok(cariNama(pohon, 'RincianRahasia'));
  });

  it('catatan biasa tetap dibentangkan tanpa permintaan tambahan', () => {
    const pohon = bukaBaris(catatan({ rahasia: false }));
    assert.equal(cariNama(pohon, 'RincianRahasia'), null);
    assert.ok(cariNama(pohon, 'IsiCatatan'));
    assert.equal(detail().length, 0);
  });

  it('rincian: satu permintaan, lalu isi dan cache dikosongkan saat akses ditolak, tanpa permintaan berulang', async () => {
    env.jawab = () => ({ data: catatan() });
    const layar = env.pasang(m.linimasa.RincianRahasia, { id: ID_JURNAL, hariIni: '2026-12-02' });
    assert.doesNotMatch(teks(layar.render()), /ISI-/);
    await layar.tunggu();
    assert.equal(cariNama(layar.render(), 'IsiCatatan').props.entri.uraian, 'ISI-URAIAN');
    assert.equal(detail().length, 1);

    env.jawab = () => { throw galat(404); };
    await env.qc.refetchQueries({ queryKey: ['bk-jurnal-detail'] });
    const pohon = await layar.tunggu();
    assert.doesNotMatch(teks(pohon), /ISI-/);
    assert.equal(cariNama(pohon, 'IsiCatatan'), null);
    assert.match(teks(pohon), /tidak dapat dibuka/);
    await jeda(60);
    layar.render();
    assert.doesNotMatch(cacheDetail(), /ISI-/);
    assert.equal(detail().length, 2, 'penolakan tidak diminta ulang');
    layar.bongkar();
  });

  it('rincian: isi lama di cache tidak tampil sebelum server menjawab', async () => {
    env.qc.setQueryData(['bk-jurnal-detail', ID_JURNAL, 0], catatan({ uraian: 'ISI-LAMA' }));
    env.jawab = () => ({ data: catatan({ terbatas: true, uraian: null, tindakan: null, hasil: null }) });
    const layar = env.pasang(m.linimasa.RincianRahasia, { id: ID_JURNAL, hariIni: '2026-12-02' });
    assert.doesNotMatch(teks(layar.render()), /ISI-LAMA/);
    const pohon = await layar.tunggu();
    assert.doesNotMatch(teks(pohon), /ISI-LAMA/);
    layar.bongkar();
  });
});

describe('PenangananDetailDialog', () => {
  const props = (entri) => ({ entri, timezone: 'Asia/Jakarta', onClose: () => {} });

  it('catatan rahasia: isi baris daftar tidak tampil sebelum GET detail menjawab', async () => {
    let lepas;
    const tahan = new Promise((r) => { lepas = r; });
    env.jawab = async () => { await tahan; return { data: catatan({ uraian: 'ISI-TERBARU' }) }; };
    const layar = env.pasang(m.dialog.default, props(catatan()));
    assert.doesNotMatch(teks(layar.render()), /Judul catatan uji|Murid Uji Akses|Guru Penulis/, 'metadata baris pembuka juga menunggu');
    assert.doesNotMatch(teks(layar.render()), /ISI-/);
    lepas();
    assert.match(teks(await layar.tunggu()), /ISI-TERBARU/);
    layar.bongkar();
  });

  for (const rahasia of [true, false]) {
    it(`detail ditolak: dialog tidak memuat judul maupun isi (rahasia=${rahasia})`, async () => {
      env.jawab = () => { throw galat(403); };
      const layar = env.pasang(m.dialog.default, props(catatan({ rahasia })));
      layar.render();
      const pohon = await layar.tunggu();
      assert.doesNotMatch(teks(pohon), /ISI-|Judul catatan uji|Murid Uji Akses/);
      assert.match(teks(pohon), /tidak lagi dapat dibuka/);
      await jeda(60);
      layar.render();
      assert.equal(detail().length, 1);
      assert.doesNotMatch(cacheDetail(), /ISI-/);
      layar.bongkar();
    });
  }
});

describe('isi privat: salinan cache tidak tampil tanpa jawaban sukses pada pembukaan ini', () => {
  const isiLama = () => env.qc.setQueryData(['bk-jurnal-detail', ID_JURNAL, 0], catatan({ uraian: 'ISI-LAMA' }));

  for (const [nama, ganggu] of Object.entries(GANGGUAN)) {
    it(`rincian linimasa, ${nama}: isi kosong dan pesan gagal tampil`, async () => {
      isiLama();
      ganggu(env);
      const layar = env.pasang(m.linimasa.RincianRahasia, { id: ID_JURNAL, hariIni: '2026-12-02' });
      assert.doesNotMatch(teks(layar.render()), /ISI-/);
      await jeda(60);
      const pohon = layar.render();
      assert.doesNotMatch(teks(pohon), /ISI-/);
      assert.equal(cariNama(pohon, 'IsiCatatan'), null);
      assert.match(teks(pohon), /Isi catatan gagal dimuat/);
      layar.bongkar();
    });

    it(`dialog detail, ${nama}: isi salinan tidak tampil`, async () => {
      isiLama();
      ganggu(env);
      const layar = env.pasang(m.dialog.default, { entri: catatan(), timezone: 'Asia/Jakarta', onClose: () => {} });
      layar.render();
      await jeda(60);
      const pohon = layar.render();
      assert.doesNotMatch(teks(pohon), /ISI-/);
      assert.match(teks(pohon), /Isi catatan gagal dimuat/);
      layar.bongkar();
    });
  }
});
