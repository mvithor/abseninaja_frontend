// Unduhan PDF dan Word perangkat ajar pada Arsip guru (28.11): jalur dengan versi eksplisit, nama berkas, galat,
// klik ganda, dan jawaban terlambat. Kontrak ini tanpa 429 dan tanpa jeda.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { galatHttp, pasangDokumenTiruan, pdf, tertunda, tunggu } from './ujiArsip.js';
import {
  daftar, DOK_KKTP, DOK_MODUL, muatPerangkat, pasangPerangkat, TA_LALU, URL_DAFTAR,
} from './ujiArsipPerangkat.js';

let m;
let terunduh;
before(async () => { m = await muatPerangkat(); });
beforeEach(() => {
  terunduh = pasangDokumenTiruan();
  m.sesi.penyimpanKunciHasilTidakPasti.bersihkan();
});

const dengan = (jawabUnduh, opsi) => (url, cfg, ke) => (url === URL_DAFTAR ? { data: daftar(opsi) } : jawabUnduh(url, cfg, ke));
const blobJson = (status, badan, headers) => galatHttp(status, new Blob([JSON.stringify(badan)]), headers);
const word = (disposition) => ({
  data: new Blob(['PK'], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }),
  headers: disposition ? { 'content-disposition': disposition } : {},
});

describe('tombol unduh', () => {
  it('PDF: GET blob pada jalur dokumen dengan versi terakhir, nama dari server', async () => {
    const h = pasangPerangkat(m, dengan(() => pdf('attachment; filename="v2-kktp-server.pdf"')));
    await tunggu();

    h.tombolUnduh()[0].props.onClick();
    await tunggu();

    assert.equal(h.permintaan[1].url, `/api/v1/guru/perangkat-ajar/arsip/${DOK_KKTP}/pdf?versi=2`);
    assert.equal(h.permintaan[1].cfg.responseType, 'blob');
    assert.equal(h.permintaan[1].cfg.params, undefined);
    assert.deepEqual(terunduh, ['v2-kktp-server.pdf']);
    assert.equal(h.permintaan.length, 2);
  });

  it('Word: jalur word dengan versi dokumen itu; tanpa Content-Disposition memakai v<versi>-<nama>', async () => {
    const h = pasangPerangkat(m, dengan(() => word()));
    await tunggu();

    h.tombolUnduh()[4].props.onClick();
    await tunggu();

    assert.equal(h.permintaan[1].url, `/api/v1/guru/perangkat-ajar/arsip/${DOK_MODUL}/word?versi=3`);
    assert.deepEqual(terunduh, ['v3-modul.docx']);
  });

  it('Content-Disposition yang ekstensinya tidak sesuai format jatuh ke nama cadangan', async () => {
    const h = pasangPerangkat(m, dengan(() => word('attachment; filename="v2-kktp.exe"')));
    await tunggu();
    h.tombolUnduh()[1].props.onClick();
    await tunggu();
    assert.deepEqual(terunduh, ['v2-kktp-akidah-vii.docx']);
  });

  it('klik ganda tidak mengirim dua permintaan; tombol lain dikunci selama berjalan', async () => {
    const jawaban = tertunda();
    const h = pasangPerangkat(m, dengan(() => jawaban.janji));
    await tunggu();

    h.tombolUnduh()[0].props.onClick();
    h.tombolUnduh()[0].props.onClick();
    h.tombolUnduh()[1].props.onClick();
    await tunggu();
    assert.equal(h.permintaan.length, 2);

    const [sedang, lain] = h.tombolUnduh();
    assert.equal(sedang.props.children, 'Mengunduh PDF');
    assert.equal(sedang.props.disabled, false, 'tombol yang berjalan tetap terfokus');
    assert.equal(sedang.props['aria-disabled'], true);
    assert.equal(lain.props.disabled, true);

    jawaban.selesai(pdf());
    await tunggu();
    assert.equal(terunduh.length, 1);
    assert.ok(h.tombolUnduh().every((b) => b.props.disabled === false));
    h.tombolUnduh()[1].props.onClick();
    await tunggu();
    assert.equal(h.permintaan.length, 3, 'sesudah selesai boleh mengunduh lagi');
  });
});

describe('galat unduhan', () => {
  const kasus = [
    ['404 TIDAK_DITEMUKAN', blobJson(404, { msg: 'Dokumen tidak ditemukan', kode: 'TIDAK_DITEMUKAN' }),
      /: Berkas tidak ditemukan\. Muat ulang daftar arsip lalu coba lagi\.$/],
    ['502 PENYIMPANAN_GAGAL', blobJson(502, { msg: 'Penyimpanan gagal', kode: 'PENYIMPANAN_GAGAL' }), /Coba lagi nanti\.$/],
    ['500 teks bawaan', blobJson(500, { msg: 'Internal Server Error' }), /: Berkas gagal diunduh\. Coba lagi\.$/],
    ['jaringan', new Error('Network Error'), /Gagal terhubung ke server/],
  ];

  for (const [nama, galat, pola] of kasus) {
    it(`${nama}: pesan menetap di kartu dokumennya, tanpa jeda, tombol aktif lagi`, async () => {
      const h = pasangPerangkat(m, dengan(() => galat));
      await tunggu();
      h.tombolUnduh()[0].props.onClick();
      await tunggu();

      const [alert] = h.semua('AlertOtomatis');
      assert.equal(alert.props.durasi, 0);
      assert.equal(alert.props.severity, 'error');
      assert.match(alert.props.children, /^PDF KKTP Akidah Akhlak kelas VII A semester Ganjil 2026\/2027: /);
      assert.match(alert.props.children, pola);
      assert.doesNotMatch(alert.props.children, /\bAnda\b/);
      assert.ok(h.tombolUnduh().every((b) => b.props.disabled === false));
      assert.equal(terunduh.length, 0);

      h.tombolUnduh()[0].props.onClick();
      assert.deepEqual(h.semua('AlertOtomatis'), [], 'pesan hilang saat unduhan berikutnya dimulai');
      await tunggu();
      assert.equal(h.permintaan.length, 3, 'tidak ada jeda');
    });
  }

  it('403: persona disegarkan', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['konteks', 'u-1'], { persona: [] });
    const h = pasangPerangkat(m, dengan(() => blobJson(403, { msg: 'Akses ditolak' })), { queryClient });
    await tunggu();
    h.tombolUnduh()[0].props.onClick();
    await tunggu();
    assert.equal(queryClient.getQueryState(['konteks', 'u-1']).isInvalidated, true);
  });
});

describe('jawaban terlambat', () => {
  const peristiwa = {
    'pindah halaman': (h) => h.bongkar(),
    'ganti tahun': (h) => h.pilihanTahun().props.onChange({ target: { value: TA_LALU } }),
    'ganti akun': () => m.sesi.penyimpanKunciHasilTidakPasti.bersihkan(),
  };

  async function mulaiUnduh() {
    const jawaban = tertunda();
    const h = pasangPerangkat(m, dengan(() => jawaban.janji));
    await tunggu();
    h.tombolUnduh()[0].props.onClick();
    await tunggu();
    return { h, jawaban, cfg: h.permintaan[1].cfg };
  }

  for (const [nama, picu] of Object.entries(peristiwa)) {
    it(`${nama}: berkas yang datang sesudahnya tidak diunduh`, async () => {
      const { h, jawaban } = await mulaiUnduh();
      picu(h);
      jawaban.selesai(pdf());
      await tunggu();
      assert.deepEqual(terunduh, []);
    });

    it(`${nama}: galat yang datang sesudahnya tidak menampilkan pesan`, async () => {
      const { h, jawaban } = await mulaiUnduh();
      picu(h);
      jawaban.gagal(blobJson(404, { msg: 'x', kode: 'TIDAK_DITEMUKAN' }));
      await tunggu();
      assert.deepEqual(h.semua('AlertOtomatis'), []);
    });
  }

  for (const nama of ['pindah halaman', 'ganti tahun']) {
    it(`${nama}: permintaan dibatalkan`, async () => {
      const { h, cfg } = await mulaiUnduh();
      assert.equal(cfg.signal.aborted, false);
      peristiwa[nama](h);
      assert.equal(cfg.signal.aborted, true);
    });
  }

  it('ganti tahun membebaskan tombol seketika', async () => {
    const { h } = await mulaiUnduh();
    peristiwa['ganti tahun'](h);
    h.teks();
    await tunggu();
    assert.ok(h.tombolUnduh().every((b) => b.props.disabled === false));
  });

  it('unduhan lama yang selesai sesudah unduhan baru dimulai tidak melepas kunci unduhan baru', async () => {
    const jawaban = [];
    const h = pasangPerangkat(m, dengan(() => {
      const t = tertunda();
      jawaban.push(t);
      return t.janji;
    }));
    await tunggu();
    h.tombolUnduh()[0].props.onClick();
    await tunggu();
    peristiwa['ganti tahun'](h);
    h.teks();
    await tunggu();
    h.tombolUnduh()[0].props.onClick();
    await tunggu();
    assert.equal(jawaban.length, 2);

    jawaban[0].selesai(pdf());
    await tunggu();
    const [sedang, ...lain] = h.tombolUnduh();
    assert.equal(sedang.props.children, 'Mengunduh PDF');
    assert.ok(lain.every((b) => b.props.disabled === true));
    lain[0].props.onClick();
    await tunggu();
    assert.equal(jawaban.length, 2, 'unduhan baru masih memegang kunci');

    jawaban[1].selesai(pdf('attachment; filename="v2-baru.pdf"'));
    await tunggu();
    assert.deepEqual(terunduh, ['v2-baru.pdf']);
  });

  it('permintaan terikat pada sesi pembuatnya', async () => {
    const { cfg } = await mulaiUnduh();
    assert.equal(cfg.sesiMasihSama(), true);
    m.sesi.penyimpanKunciHasilTidakPasti.bersihkan();
    assert.equal(cfg.sesiMasihSama(), false);
  });
});

describe('ganti akun selagi unduhan berjalan', () => {
  const unduhan = (h) => h.permintaan.filter((p) => p.url !== URL_DAFTAR);
  const cara = {
    'sesi masuk baru': () => m.sesi.penyimpanKunciHasilTidakPasti.bersihkan(),
    'userId lain': (h) => { h.gantiAkun('u-2'); h.teks(); },
    'sesi masuk baru dan userId lain': (h) => {
      h.gantiAkun('u-2');
      m.sesi.penyimpanKunciHasilTidakPasti.bersihkan();
      h.teks();
    },
  };

  for (const [nama, gantiAkun] of Object.entries(cara)) {
    it(`${nama}: unduhan akun lama dibatalkan, tombol akun baru langsung aktif, satu permintaan`, async () => {
      const lama = tertunda();
      const baru = tertunda();
      const h = pasangPerangkat(m, dengan((url) => (url.includes(DOK_KKTP) ? lama.janji : baru.janji)));
      await tunggu();
      h.tombolUnduh()[0].props.onClick();
      await tunggu();
      const cfgLama = unduhan(h)[0].cfg;
      assert.equal(cfgLama.signal.aborted, false);

      gantiAkun(h);
      assert.equal(cfgLama.signal.aborted, true, 'permintaan akun lama dibatalkan');
      await tunggu();
      const tombol = h.tombolUnduh();
      assert.equal(tombol.length, 5);
      assert.ok(tombol.every((b) => b.props.disabled === false && b.props.children.startsWith('Unduh')));

      h.tombolUnduh()[3].props.onClick();
      h.tombolUnduh()[3].props.onClick();
      await tunggu();
      assert.equal(unduhan(h).length, 2, 'klik akun baru mengirim tepat satu permintaan');
      assert.equal(unduhan(h)[1].url, `/api/v1/guru/perangkat-ajar/arsip/${DOK_MODUL}/pdf?versi=3`);
      assert.equal(unduhan(h)[1].cfg.signal.aborted, false);

      // Jawaban akun lama datang belakangan: tidak diunduh dan tidak melepas kunci akun baru.
      lama.selesai(pdf());
      await tunggu();
      assert.deepEqual(terunduh, []);
      const sesudah = h.tombolUnduh();
      assert.equal(sesudah[3].props.children, 'Mengunduh PDF');
      assert.ok(sesudah.filter((_b, i) => i !== 3).every((b) => b.props.disabled === true));
      sesudah[0].props.onClick();
      await tunggu();
      assert.equal(unduhan(h).length, 2);

      baru.selesai(pdf('attachment; filename="v3-modul.pdf"'));
      await tunggu();
      assert.deepEqual(terunduh, ['v3-modul.pdf']);
      assert.ok(h.tombolUnduh().every((b) => b.props.disabled === false));
    });
  }
});
