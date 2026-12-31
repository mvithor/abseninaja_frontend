// FIT-W butir 6 (A SEDANG 4): pratinjau Perangkat Ajar hanya menerima PDF sungguhan, nama berkas dari Content-Disposition
// disanitasi, dan Object URL unduhan dicabut tertunda. Yang dipakai sungguhan: pembantu murni, perangkatAjarApi, hook
// usePdfObjectUrl (renderDangkal) dan PdfViewer; hanya klien HTTP, URL.createObjectURL, dan dokumen yang ditiru.
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import {
  JEDA_CABUT_UNDUH_MS, KODE_BUKAN_PDF, PESAN_BUKAN_PDF, namaDariContentDisposition, pastikanPdf,
} from './berkasPdf.js';

const PDF_ASLI = '%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF';
const blobPdf = (isi = PDF_ASLI, type = 'application/pdf') => new Blob([isi], { type });
const tunggu = async () => { for (let i = 0; i < 12; i += 1) await new Promise((r) => { setTimeout(r, 0); }); };

describe('pastikanPdf', () => {
  it('menerima tipe application/pdf (juga dengan parameter dan huruf besar) dengan tanda %PDF- dan mengunci tipe', async () => {
    const hasil = await pastikanPdf(blobPdf(PDF_ASLI, 'Application/PDF; charset=binary'));
    assert.equal(hasil.type, 'application/pdf');
    assert.equal(await hasil.text(), PDF_ASLI);
  });

  it('menolak HTML berlabel PDF, PDF berlabel HTML, octet-stream, tanpa tipe, kosong, dan %PDF tanpa tanda hubung', async () => {
    const kasus = [
      blobPdf('<!DOCTYPE html><html>Bad Gateway</html>', 'application/pdf'),
      blobPdf(PDF_ASLI, 'text/html'),
      blobPdf(PDF_ASLI, 'application/octet-stream'),
      blobPdf(PDF_ASLI, ''),
      blobPdf('', 'application/pdf'),
      blobPdf('%PDF', 'application/pdf'),
      blobPdf('%PDF1.7', 'application/pdf'),
      blobPdf(' %PDF-1.7', 'application/pdf'),
      blobPdf('{"msg":"galat"}', 'application/json'),
    ];
    for (const blob of kasus) {
      await assert.rejects(() => pastikanPdf(blob), (galat) => galat.kode === KODE_BUKAN_PDF && galat.message === PESAN_BUKAN_PDF);
    }
  });

  it('menolak masukan yang bukan Blob', async () => {
    for (const nilai of [null, undefined, 'teks', { type: 'application/pdf' }, new ArrayBuffer(8)]) {
      await assert.rejects(() => pastikanPdf(nilai), (galat) => galat.kode === KODE_BUKAN_PDF);
    }
  });
});

describe('namaDariContentDisposition: nama disanitasi', () => {
  it('nama biasa dan bentuk UTF-8 tetap dipakai', () => {
    assert.equal(namaDariContentDisposition('attachment; filename="RPP Kelas 7.pdf"'), 'RPP Kelas 7.pdf');
    assert.equal(namaDariContentDisposition("attachment; filename*=UTF-8''Silabus%20Bahasa.pdf"), 'Silabus Bahasa.pdf');
  });

  it('jalur, titik ganda, karakter kendali, dan bidi dibuang', () => {
    assert.equal(namaDariContentDisposition('attachment; filename="../../etc/passwd"'), 'etc_passwd');
    assert.equal(namaDariContentDisposition("attachment; filename*=UTF-8''..%2F..%2Fevil.html"), 'evil.html');
    assert.equal(namaDariContentDisposition("attachment; filename*=UTF-8''a%0Ab%00c.pdf"), 'abc.pdf');
    assert.equal(namaDariContentDisposition("attachment; filename*=UTF-8''doc%E2%80%AEfdp.exe"), 'docfdp.exe');
    assert.equal(namaDariContentDisposition('attachment; filename="C:\\\\Windows\\\\x.pdf"'), 'C_Windows_x.pdf');
  });

  it('parameter berpetik dibaca utuh: titik koma di dalam tanda kutip tetap bagian nama, untuk filename dan filename*', () => {
    assert.equal(namaDariContentDisposition('attachment; filename="Rencana; semester 1.pdf"'), 'Rencana; semester 1.pdf');
    assert.equal(namaDariContentDisposition("attachment; filename*=UTF-8''Rencana%3B%20semester%201.pdf"), 'Rencana; semester 1.pdf');
    assert.equal(namaDariContentDisposition('attachment; filename="a;b.pdf"; size=10'), 'a;b.pdf');
    assert.equal(namaDariContentDisposition('attachment; size=10; FILENAME="Silabus.pdf"'), 'Silabus.pdf');
    assert.equal(namaDariContentDisposition('attachment; filename="x\\"y.pdf"'), 'x_y.pdf', 'tanda kutip lolos dibuka lalu disanitasi');
  });

  it('filename* diutamakan atas filename dan disanitasi dengan aturan yang sama (jalur, kendali, titik ganda)', () => {
    assert.equal(namaDariContentDisposition("attachment; filename=\"lama.pdf\"; filename*=UTF-8''baru.pdf"), 'baru.pdf');
    assert.equal(namaDariContentDisposition("attachment; filename*=UTF-8''..%2F..%2Fa%3Bb.pdf; filename=\"x.pdf\""), 'a;b.pdf');
    assert.equal(namaDariContentDisposition('attachment; filename="../../a;b.pdf"'), 'a;b.pdf');
    // filename* kosong jatuh ke filename.
    assert.equal(namaDariContentDisposition("attachment; filename*=UTF-8''; filename=\"cadangan.pdf\""), 'cadangan.pdf');
  });

  it('pengodean persen rusak tidak melempar; tanpa nama atau nama kosong menjadi null (pemanggil memakai cadangan)', () => {
    assert.doesNotThrow(() => namaDariContentDisposition("attachment; filename*=UTF-8''%E0%A4%A"));
    assert.equal(typeof namaDariContentDisposition("attachment; filename*=UTF-8''%E0%A4%A"), 'string');
    assert.equal(namaDariContentDisposition('inline'), null);
    assert.equal(namaDariContentDisposition(undefined), null);
    assert.equal(namaDariContentDisposition(''), null);
    assert.equal(namaDariContentDisposition('attachment; filename="..."'), null);
    assert.equal(namaDariContentDisposition('attachment; filename="  "'), null);
  });
});

describe('penampil PDF dan unduhan (modul nyata, klien HTTP ditiru)', () => {
  let m;
  const dibuat = [];
  const dicabut = [];
  const URL_ASLI = { buat: URL.createObjectURL, cabut: URL.revokeObjectURL };
  let jawaban;
  const permintaan = [];

  before(async () => {
    m = await muatModulUji({
      api: 'src/components/perangkat-ajar/perangkatAjarApi.js',
      kait: 'src/components/perangkat-ajar/usePdfObjectUrl.js',
      penampil: 'src/components/perangkat-ajar/PdfViewer.jsx',
    }, {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `export default { get: async (url, opsi) => globalThis.__jawab(url, opsi) };`,
      },
    });
    URL.createObjectURL = (blob) => { dibuat.push(blob); return `blob:uji/${dibuat.length}`; };
    URL.revokeObjectURL = (u) => { dicabut.push(u); };
  });
  after(() => { URL.createObjectURL = URL_ASLI.buat; URL.revokeObjectURL = URL_ASLI.cabut; });
  beforeEach(() => {
    dibuat.length = 0; dicabut.length = 0; permintaan.length = 0;
    jawaban = { data: blobPdf(), headers: {} };
    globalThis.__jawab = async (url, opsi) => { permintaan.push({ url, opsi }); return typeof jawaban === 'function' ? jawaban() : jawaban; };
  });

  const pasangHook = (url = '/api/v1/guru/perangkat-ajar/dokumen/1/file') => {
    const layar = renderDangkal(() => m.kait.usePdfObjectUrl(url, true));
    return layar;
  };

  it('PDF sungguhan: Object URL dibuat dari Blob bertipe application/pdf dan dipasang', async () => {
    const layar = pasangHook();
    await tunggu();
    const hasil = layar.render();
    assert.equal(hasil.objectUrl, 'blob:uji/1');
    assert.equal(hasil.error, '');
    assert.equal(dibuat[0].type, 'application/pdf');
    assert.equal(permintaan[0].opsi.responseType, 'blob');
    layar.bongkar();
    assert.deepEqual(dicabut, ['blob:uji/1'], 'dicabut saat penampil dilepas');
  });

  it('HTML dari proksi berlabel PDF, tipe text/html, atau JSON: tidak ada Object URL, galat BUKAN_PDF', async () => {
    for (const blob of [blobPdf('<html>Bad Gateway</html>'), blobPdf(PDF_ASLI, 'text/html'), blobPdf('{"msg":"x"}', 'application/json')]) {
      jawaban = { data: blob, headers: {} };
      dibuat.length = 0;
      const layar = pasangHook();
      await tunggu();
      const hasil = layar.render();
      assert.equal(hasil.objectUrl, null);
      assert.equal(hasil.kodeGalat, KODE_BUKAN_PDF);
      assert.equal(hasil.error, PESAN_BUKAN_PDF);
      assert.equal(dibuat.length, 0, 'tidak ada Object URL yang dibuat dari berkas bukan PDF');
      layar.bongkar();
    }
  });

  it('galat jaringan atau server memakai pesan server dan tanpa kode BUKAN_PDF', async () => {
    jawaban = () => { throw Object.assign(new Error('x'), { response: { status: 404, data: { msg: 'Berkas tidak ada.' } } }); };
    const layar = pasangHook();
    await tunggu();
    const hasil = layar.render();
    assert.equal(hasil.objectUrl, null);
    assert.equal(hasil.kodeGalat, '');
    assert.equal(hasil.error, 'Berkas tidak ada.');
    layar.bongkar();
  });

  it('PdfViewer: iframe hanya untuk PDF valid; berkas bukan PDF menampilkan galat dan tombol Unduh berkas, tanpa iframe', async () => {
    const pasangPenampil = () => {
      const layar = renderDangkal(m.penampil.default, { fileUrl: '/api/v1/guru/perangkat-ajar/dokumen/1/file', judul: 'RPP' });
      return layar;
    };
    // Kontrol positif: PDF valid.
    let layar = pasangPenampil();
    await tunggu();
    let pohon = layar.render();
    assert.equal(cariSemua(pohon, (el) => el.props?.component === 'iframe').length, 1);
    layar.bongkar();
    // Bukan PDF.
    jawaban = { data: blobPdf('<html>x</html>', 'text/html'), headers: {} };
    layar = pasangPenampil();
    await tunggu();
    pohon = layar.render();
    assert.equal(cariSemua(pohon, (el) => el.props?.component === 'iframe').length, 0);
    assert.ok(teksPohon(pohon).includes(PESAN_BUKAN_PDF));
    assert.deepEqual(cariSemua(pohon, (_el, n) => n === 'Button').map((b) => teksPohon(b)), ['Unduh berkas']);
    layar.bongkar();
  });

  it('unduhFile: nama disanitasi, tipe asing dipaksa octet-stream, dan pencabutan Object URL tertunda 30 detik', async () => {
    jawaban = {
      data: blobPdf('<script>alert(1)</script>', 'text/html'),
      headers: { 'content-disposition': 'attachment; filename="../../evil.html"' },
    };
    const tautan = { style: {}, click() { tautan.diklik = true; }, remove() { tautan.dilepas = true; } };
    const doc = { createElement: () => tautan, body: { appendChild() {} } };
    const urlApi = { createObjectURL: (b) => { urlApi.blob = b; return 'blob:unduh/1'; }, revokeObjectURL: (u) => dicabut.push(u) };
    const jadwal = [];
    await m.api.unduhFile('/api/v1/waka-kurikulum/perangkat-ajar/dokumen/1/file', 'cadangan.pdf', {
      doc, urlApi, jadwalkan: (fn, ms) => jadwal.push({ fn, ms }),
    });
    assert.equal(tautan.download, 'evil.html');
    assert.equal(tautan.diklik, true);
    assert.equal(urlApi.blob.type, 'application/octet-stream');
    assert.deepEqual(dicabut, [], 'tidak dicabut seketika');
    assert.equal(jadwal.length, 1);
    assert.equal(jadwal[0].ms, JEDA_CABUT_UNDUH_MS);
    assert.ok(JEDA_CABUT_UNDUH_MS >= 10_000);
    jadwal[0].fn();
    assert.deepEqual(dicabut, ['blob:unduh/1']);
  });

  it('unduhFile tanpa nama di header memakai nama cadangan; PDF tetap bertipe application/pdf', async () => {
    jawaban = { data: blobPdf(), headers: {} };
    const tautan = { style: {}, click() {}, remove() {} };
    const urlApi = { createObjectURL: (b) => { urlApi.blob = b; return 'blob:unduh/2'; }, revokeObjectURL() {} };
    await m.api.unduhFile('/api/v1/guru/perangkat-ajar/dokumen/2/file', 'kktp.pdf', {
      doc: { createElement: () => tautan, body: { appendChild() {} } }, urlApi, jadwalkan: () => {},
    });
    assert.equal(tautan.download, 'kktp.pdf');
    assert.equal(urlApi.blob.type, 'application/pdf');
  });
});
