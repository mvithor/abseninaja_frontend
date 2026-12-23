// Unduhan PDF dan Word perangkat ajar pada Arsip guru (28.11): jalur dengan versi eksplisit, nama berkas, galat,
// klik ganda, dan jawaban terlambat. Rute perangkat tanpa pembatas laju di server, jadi tanpa jeda. Dijalankan pada halaman
// Arsip utuh (hook sungguhan); pesan galat tampil sebagai catatan di atas daftar.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { teksPohon } from '../../../utils/ujiKomponen.js';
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
// Urutan tombol mengikuti halaman (Genap di atas), jadi tombol dicari lewat jenis dan formatnya.
const tombol = (h, jenis, format) => h.tombolUnduh()
  .find((b) => b.props['data-unduh'] === format && b.props['aria-label'].includes(` ${jenis} `));
const sedangMengunduh = (b) => b.props['aria-label'].startsWith('Mengunduh ');
const pesan = (h) => h.catatanGalat().map((c) => teksPohon(c.props.children[1]));
const gantiTahun = (h) => h.tahun().onPilih(TA_LALU);

const word = (disposition) => ({
  data: new Blob(['PK'], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }),
  headers: disposition ? { 'content-disposition': disposition } : {},
});

describe('tombol unduh', () => {
  it('PDF: GET blob pada jalur dokumen dengan versi terakhir, nama dari server', async () => {
    const h = pasangPerangkat(m, dengan(() => pdf('attachment; filename="v2-kktp-server.pdf"')));
    await tunggu();

    tombol(h, 'KKTP', 'pdf').props.onClick();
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

    tombol(h, 'Modul ajar', 'word').props.onClick();
    await tunggu();

    assert.equal(h.permintaan[1].url, `/api/v1/guru/perangkat-ajar/arsip/${DOK_MODUL}/word?versi=3`);
    assert.deepEqual(terunduh, ['v3-modul.docx']);
  });

  it('Content-Disposition yang ekstensinya tidak sesuai format jatuh ke nama cadangan', async () => {
    const h = pasangPerangkat(m, dengan(() => word('attachment; filename="v2-kktp.exe"')));
    await tunggu();
    tombol(h, 'KKTP', 'word').props.onClick();
    await tunggu();
    assert.deepEqual(terunduh, ['v2-kktp-akidah-vii.docx']);
  });

  it('klik ganda tidak mengirim dua permintaan; tombol lain dikunci selama berjalan', async () => {
    const jawaban = tertunda();
    const h = pasangPerangkat(m, dengan(() => jawaban.janji));
    await tunggu();

    tombol(h, 'KKTP', 'pdf').props.onClick();
    tombol(h, 'KKTP', 'pdf').props.onClick();
    tombol(h, 'KKTP', 'word').props.onClick();
    await tunggu();
    assert.equal(h.permintaan.length, 2);

    const sedang = tombol(h, 'KKTP', 'pdf');
    assert.ok(sedangMengunduh(sedang));
    assert.equal(sedang.props.disabled, false, 'tombol yang berjalan tetap terfokus');
    assert.equal(sedang.props['aria-disabled'], true);
    assert.equal(tombol(h, 'KKTP', 'word').props.disabled, true);

    jawaban.selesai(pdf());
    await tunggu();
    assert.equal(terunduh.length, 1);
    assert.ok(h.tombolUnduh().every((x) => x.props.disabled === false));
    tombol(h, 'KKTP', 'word').props.onClick();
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
    it(`${nama}: pesan menetap di atas daftar, tanpa jeda, tombol aktif lagi`, async () => {
      const h = pasangPerangkat(m, dengan(() => galat));
      await tunggu();
      tombol(h, 'KKTP', 'pdf').props.onClick();
      await tunggu();

      const [teks] = pesan(h);
      assert.match(teks, /^PDF KKTP Akidah Akhlak kelas VII A semester Ganjil 2026\/2027: /);
      assert.match(teks, pola);
      assert.doesNotMatch(teks, /\bAnda\b/);
      assert.ok(h.tombolUnduh().every((b) => b.props.disabled === false));
      assert.equal(terunduh.length, 0);

      tombol(h, 'KKTP', 'pdf').props.onClick();
      assert.deepEqual(pesan(h), [], 'pesan hilang saat unduhan berikutnya dimulai');
      await tunggu();
      assert.equal(h.permintaan.length, 3, 'tidak ada jeda');
    });
  }

  it('403: persona disegarkan', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['konteks', 'u-1'], { persona: [] });
    const h = pasangPerangkat(m, dengan(() => blobJson(403, { msg: 'Akses ditolak' })), { queryClient });
    await tunggu();
    tombol(h, 'KKTP', 'pdf').props.onClick();
    await tunggu();
    assert.equal(queryClient.getQueryState(['konteks', 'u-1']).isInvalidated, true);
  });
});

describe('jawaban terlambat', () => {
  const peristiwa = {
    'pindah halaman': (h) => h.bongkar(),
    'ganti tahun': gantiTahun,
    'ganti akun': () => m.sesi.penyimpanKunciHasilTidakPasti.bersihkan(),
  };

  async function mulaiUnduh() {
    const jawaban = tertunda();
    const h = pasangPerangkat(m, dengan(() => jawaban.janji));
    await tunggu();
    tombol(h, 'KKTP', 'pdf').props.onClick();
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
      assert.deepEqual(pesan(h), []);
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
    gantiTahun(h);
    h.pohon();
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
    tombol(h, 'KKTP', 'pdf').props.onClick();
    await tunggu();
    gantiTahun(h);
    h.pohon();
    await tunggu();
    tombol(h, 'KKTP', 'pdf').props.onClick();
    await tunggu();
    assert.equal(jawaban.length, 2);

    jawaban[0].selesai(pdf());
    await tunggu();
    assert.ok(sedangMengunduh(tombol(h, 'KKTP', 'pdf')));
    assert.equal(tombol(h, 'KKTP', 'word').props.disabled, true);
    tombol(h, 'KKTP', 'word').props.onClick();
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
    'userId lain': (h) => { h.gantiAkun('u-2'); h.pohon(); },
    'sesi masuk baru dan userId lain': (h) => {
      h.gantiAkun('u-2');
      m.sesi.penyimpanKunciHasilTidakPasti.bersihkan();
      h.pohon();
    },
  };

  for (const [nama, gantiAkun] of Object.entries(cara)) {
    it(`${nama}: unduhan akun lama dibatalkan, tombol akun baru langsung aktif, satu permintaan`, async () => {
      const lama = tertunda();
      const baru = tertunda();
      const h = pasangPerangkat(m, dengan((url) => (url.includes(DOK_KKTP) ? lama.janji : baru.janji)));
      await tunggu();
      tombol(h, 'KKTP', 'pdf').props.onClick();
      await tunggu();
      const cfgLama = unduhan(h)[0].cfg;
      assert.equal(cfgLama.signal.aborted, false);

      gantiAkun(h);
      assert.equal(cfgLama.signal.aborted, true, 'permintaan akun lama dibatalkan');
      await tunggu();
      const semua = h.tombolUnduh();
      assert.equal(semua.length, 5);
      assert.ok(semua.every((b) => b.props.disabled === false && !sedangMengunduh(b)));

      tombol(h, 'Modul ajar', 'pdf').props.onClick();
      tombol(h, 'Modul ajar', 'pdf').props.onClick();
      await tunggu();
      assert.equal(unduhan(h).length, 2, 'klik akun baru mengirim tepat satu permintaan');
      assert.equal(unduhan(h)[1].url, `/api/v1/guru/perangkat-ajar/arsip/${DOK_MODUL}/pdf?versi=3`);
      assert.equal(unduhan(h)[1].cfg.signal.aborted, false);

      // Jawaban akun lama datang belakangan: tidak diunduh dan tidak melepas kunci akun baru.
      lama.selesai(pdf());
      await tunggu();
      assert.deepEqual(terunduh, []);
      assert.ok(sedangMengunduh(tombol(h, 'Modul ajar', 'pdf')));
      const lain = h.tombolUnduh().filter((b) => !sedangMengunduh(b));
      assert.equal(lain.length, 4);
      assert.ok(lain.every((b) => b.props.disabled === true));
      lain[0].props.onClick();
      await tunggu();
      assert.equal(unduhan(h).length, 2);

      baru.selesai(pdf('attachment; filename="v3-modul.pdf"'));
      await tunggu();
      assert.deepEqual(terunduh, ['v3-modul.pdf']);
      assert.ok(h.tombolUnduh().every((b) => b.props.disabled === false));
    });
  }
});
