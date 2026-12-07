import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  adalahGalatDibatalkan,
  ambilBlobBerkas,
  BATAS_WAKTU_UNDUH_MS,
  bukaUrlWarisan,
  ekstrakGalatUnduh,
  pesanGalatUnduh,
  picuUnduhBlob,
  unduhBerkas,
} from './unduhBerkas.js';

const buatBerkas = (tambahan = {}) => ({
  id: 'berkas-1',
  tipe: 'application/pdf',
  ukuran: 4096,
  nama: 'Lampiran Izin.pdf',
  unduh: '/api/v1/admin-sekolah/berkas/izin-siswa/uuid-1',
  ...tambahan,
});

describe('ambilBlobBerkas', () => {
  it('menggunakan GET dengan responseType blob, menyalurkan signal, dan tidak bergantung pada Content-Disposition', async () => {
    const panggilan = [];
    const klien = {
      async get(url, config) {
        panggilan.push({ url, config });
        return {
          data: new Blob(['isi-pdf'], { type: 'text/html' }),
          headers: { 'content-disposition': 'attachment; filename="dari-header.pdf"' },
        };
      },
    };
    const pengontrol = new AbortController();

    const hasil = await ambilBlobBerkas(
      buatBerkas({ nama: 'folder/../Surat Izin.pdf' }),
      { klien, signal: pengontrol.signal, untukPratinjau: true }
    );

    assert.equal(panggilan.length, 1);
    assert.equal(panggilan[0].url, '/api/v1/admin-sekolah/berkas/izin-siswa/uuid-1');
    assert.equal(panggilan[0].config.responseType, 'blob');
    assert.equal(panggilan[0].config.timeout, BATAS_WAKTU_UNDUH_MS);
    assert.equal(BATAS_WAKTU_UNDUH_MS, 120_000);
    assert.equal(panggilan[0].config.signal, pengontrol.signal);
    assert.equal(hasil.blob.type, 'application/pdf');
    assert.equal(hasil.nama, 'folder_Surat Izin.pdf');
  });

  it('membolehkan pemanggil mengatur timeout unduhan dan jatuh ke 120 detik bila tidak valid', async () => {
    const timeouts = [];
    const klien = {
      async get(_url, config) {
        timeouts.push(config.timeout);
        return { data: new Blob(['isi'], { type: 'application/pdf' }) };
      },
    };

    await ambilBlobBerkas(buatBerkas(), { klien, timeout: 45_000 });
    await ambilBlobBerkas(buatBerkas(), { klien, timeout: -10 });
    await ambilBlobBerkas(buatBerkas(), { klien, timeout: Number.NaN });
    assert.deepEqual(timeouts, [45_000, 120_000, 120_000]);
  });

  it('menolak jalur unduh tidak aman sebelum memanggil klien HTTP', async () => {
    let dipanggil = 0;
    const klien = {
      async get() {
        dipanggil += 1;
        return { data: new Blob(['x']) };
      },
    };

    const jalurBerbahaya = [
      'https://jahat.example/api/v1/berkas/1',
      '//jahat.example/api/v1/berkas/1',
      '/api/v1/berkas/%2e%2e/rahasia',
      '/api/v1/berkas/1\\2',
    ];

    for (const unduh of jalurBerbahaya) {
      await assert.rejects(
        () => ambilBlobBerkas(buatBerkas({ unduh }), { klien }),
        (err) => err.kode === 'JALUR_UNDUH_TIDAK_AMAN'
      );
    }
    assert.equal(dipanggil, 0);
  });

  it('menolak pratinjau HTML, SVG, HEIC, dan DOCX sebelum memanggil klien HTTP', async () => {
    let dipanggil = 0;
    const klien = {
      async get() {
        dipanggil += 1;
        return { data: new Blob(['x']) };
      },
    };

    for (const tipe of [
      'text/html',
      'image/svg+xml',
      'image/heic',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]) {
      await assert.rejects(
        () => ambilBlobBerkas(buatBerkas({ tipe }), { klien, untukPratinjau: true }),
        (err) => err.kode === 'TIPE_TIDAK_DAPAT_DIPRATINJAU'
      );
    }
    assert.equal(dipanggil, 0);
  });

  it('memaksa octet-stream saat mengunduh HEIC atau DOCX', async () => {
    const klien = {
      async get() {
        return { data: new Blob(['data-heic'], { type: 'image/heic' }) };
      },
    };
    const hasil = await ambilBlobBerkas(
      buatBerkas({ tipe: 'image/heic', nama: 'foto.heic' }),
      { klien, untukPratinjau: false }
    );
    assert.equal(hasil.blob.type, 'application/octet-stream');
    assert.equal(hasil.nama, 'foto.heic');
  });

  it('namaDariHeader: nama dari header tetap dibersihkan; nilai kosong jatuh ke nama berkas', async () => {
    const headers = { 'content-disposition': 'x' };
    const klien = { async get() { return { data: new Blob(['%PDF']), headers }; } };
    const terima = [];
    const ambil = (nama) => ambilBlobBerkas(buatBerkas(), {
      klien,
      namaDariHeader: (h) => { terima.push(h); return nama; },
    });

    assert.equal((await ambil('../../etc/Rekap\u202E\u0007 A.pdf')).nama, 'etc_Rekap A.pdf');
    assert.equal((await ambil('..\\x\\b.pdf')).nama, 'x_b.pdf');
    assert.equal((await ambil('')).nama, 'Lampiran Izin.pdf');
    assert.equal((await ambil(null)).nama, 'Lampiran Izin.pdf');
    assert.ok(terima.every((h) => h === headers), 'header respons diteruskan apa adanya');
  });

  it('langsung menolak tanpa panggilan HTTP bila AbortSignal sudah dibatalkan', async () => {
    let dipanggil = 0;
    const klien = {
      async get() {
        dipanggil += 1;
        return { data: new Blob(['x']) };
      },
    };
    const pengontrol = new AbortController();
    pengontrol.abort();

    await assert.rejects(
      () => ambilBlobBerkas(buatBerkas(), { klien, signal: pengontrol.signal }),
      (err) => adalahGalatDibatalkan(err)
    );
    assert.equal(dipanggil, 0);
  });
});

describe('ekstrakGalatUnduh dan pesanGalatUnduh', () => {
  it('membaca msg lalu message dari badan galat berbentuk Blob JSON', async () => {
    const errMsg = {
      response: {
        status: 404,
        data: new Blob([JSON.stringify({ kode: 'BERKAS_TIDAK_DITEMUKAN', msg: 'Berkas tidak tersedia.', message: 'Cadangan' })], {
          type: 'application/json',
        }),
      },
    };
    const infoMsg = await ekstrakGalatUnduh(errMsg);
    assert.equal(infoMsg.status, 404);
    assert.equal(infoMsg.kode, 'BERKAS_TIDAK_DITEMUKAN');
    assert.equal(infoMsg.pesan, 'Berkas tidak tersedia.');

    const errMessage = {
      response: {
        status: 502,
        data: new Blob([JSON.stringify({ message: 'Penyedia berkas bermasalah.' })], {
          type: 'application/json',
        }),
      },
    };
    const infoMessage = await ekstrakGalatUnduh(errMessage);
    assert.equal(infoMessage.status, 502);
    assert.equal(infoMessage.pesan, 'Penyedia berkas bermasalah.');
  });

  it('tidak membocorkan HTML proksi pada 404, 502, dan 503', async () => {
    for (const status of [404, 502, 503]) {
      const err = {
        response: {
          status,
          data: new Blob(['<html><body><h1>502 Bad Gateway</h1></body></html>'], {
            type: 'text/html',
          }),
        },
      };
      const pesan = await pesanGalatUnduh(err);
      assert.ok(!pesan.includes('<html'), `HTML bocor pada status ${status}`);
      assert.ok(!/\banda\b/i.test(pesan), `kata Anda ditemukan pada status ${status}: ${pesan}`);
    }
  });

  it('membedakan pembatalan, jaringan, dan batas waktu', async () => {
    const infoBatal = await ekstrakGalatUnduh({ code: 'ERR_CANCELED', name: 'CanceledError' });
    assert.equal(infoBatal.dibatalkan, true);

    const infoTimeout = await ekstrakGalatUnduh({ code: 'ECONNABORTED' });
    assert.equal(infoTimeout.dibatalkan, false);
    assert.equal(infoTimeout.kode, 'WAKTU_HABIS');

    const infoJaringan = await ekstrakGalatUnduh(new Error('Network Error'));
    assert.equal(infoJaringan.kode, 'GALAT_JARINGAN');
    assert.ok(!/\banda\b/i.test(infoJaringan.pesan));
  });
});

describe('picuUnduhBlob, unduhBerkas, dan bukaUrlWarisan', () => {
  it('memicu unduhan lewat tautan <a download> dan mencabut Object URL tanpa window.open', async () => {
    const dicabut = [];
    const diklik = [];
    let dihapus = false;
    const elemen = {
      href: '',
      download: '',
      rel: '',
      style: {},
      click() {
        diklik.push({ href: this.href, download: this.download, rel: this.rel });
      },
      remove() {
        dihapus = true;
      },
    };
    const doc = {
      createElement: (tag) => {
        assert.equal(tag, 'a');
        return elemen;
      },
      body: {
        appendChild() {},
      },
    };
    const urlApi = {
      createObjectURL: () => 'blob:mock-1',
      revokeObjectURL: (u) => dicabut.push(u),
    };
    const tundaCallbacks = [];
    const jadwalkan = (fn) => tundaCallbacks.push(fn);

    const klien = {
      async get() {
        return { data: new Blob(['dokumen'], { type: 'application/pdf' }) };
      },
    };

    const hasil = await unduhBerkas(buatBerkas({ nama: 'rapor/2026.pdf' }), {
      klien,
      doc,
      urlApi,
      jadwalkan,
    });

    assert.equal(hasil.nama, 'rapor_2026.pdf');
    assert.equal(diklik.length, 1);
    assert.equal(diklik[0].href, 'blob:mock-1');
    assert.equal(diklik[0].download, 'rapor_2026.pdf');
    assert.equal(diklik[0].rel, 'noopener noreferrer');
    assert.equal(dihapus, true);
    assert.equal(dicabut.length, 0);
    tundaCallbacks.forEach((fn) => fn());
    assert.deepEqual(dicabut, ['blob:mock-1']);
  });

  it('picuUnduhBlob tetap mencabut Object URL bila click melempar galat', () => {
    const dicabut = [];
    const elemen = {
      style: {},
      click() {
        throw new Error('gagal klik');
      },
      remove() {},
    };
    const doc = { createElement: () => elemen, body: { appendChild() {} } };
    const urlApi = {
      createObjectURL: () => 'blob:mock-err',
      revokeObjectURL: (u) => dicabut.push(u),
    };

    assert.throws(() =>
      picuUnduhBlob(new Blob(['x']), 'uji.pdf', {
        doc,
        urlApi,
        jadwalkan: (fn) => fn(),
      })
    );
    assert.deepEqual(dicabut, ['blob:mock-err']);
  });

  it('bukaUrlWarisan hanya membuka http/https dengan noopener,noreferrer', () => {
    const dibuka = [];
    const tabTiruan = { opener: { fake: true } };
    const win = {
      open(url, target, fitur) {
        dibuka.push({ url, target, fitur });
        return tabTiruan;
      },
    };

    bukaUrlWarisan('https://res.cloudinary.com/demo/a.jpg', { win });
    assert.deepEqual(dibuka, [
      {
        url: 'https://res.cloudinary.com/demo/a.jpg',
        target: '_blank',
        fitur: 'noopener,noreferrer',
      },
    ]);
    assert.equal(tabTiruan.opener, null);

    assert.throws(
      () => bukaUrlWarisan('javascript:alert(1)', { win }),
      (err) => err.kode === 'URL_WARISAN_TIDAK_AMAN'
    );
    assert.equal(dibuka.length, 1);
  });
});
