import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { penyimpanKunciHasilTidakPasti } from '../../utils/hasilTidakPasti.js';
import { kirimPerangkatAjar } from './kirimPerangkatAjar.js';

const pdf = new File(['%PDF-1.7'], 'kktp.pdf', { type: 'application/pdf' });
const word = new File(['PK'], 'kktp.docx');
const DOKUMEN = { id: 'd-1', versi_terakhir: 3, status: 'menunggu_validasi' };

/** Server tiruan: mencatat kiriman, menjawab berurutan; galat dilempar. */
const server = (...jawaban) => {
  const kiriman = [];
  const kirim = async ({ url, data, headers }) => {
    kiriman.push({ url, headers, isi: Object.fromEntries(data.entries()) });
    const hasil = jawaban[kiriman.length - 1];
    if (hasil instanceof Error) throw hasil;
    return { data: hasil };
  };
  return { kiriman, kirim };
};

const dasar = { penugasanId: 7, jenis: 'kktp', pdf, word };

beforeEach(() => penyimpanKunciHasilTidakPasti.bersihkan());

describe('kirimPerangkatAjar: satu langkah', () => {
  it('PDF dan Word dalam satu permintaan', async () => {
    const s = server({ msg: 'ok', data: DOKUMEN });
    const hasil = await kirimPerangkatAjar({ ...dasar, kirim: s.kirim });
    assert.deepEqual(s.kiriman.map((k) => k.url), ['/api/v1/guru/perangkat-ajar/unggah']);
    assert.deepEqual(Object.keys(s.kiriman[0].isi), ['penugasan_id', 'jenis', 'file', 'sumber']);
    assert.equal(s.kiriman[0].isi.sumber.name, 'kktp.docx');
    assert.deepEqual(hasil, { badan: { msg: 'ok', data: DOKUMEN } });
  });

  it('tanpa Word, field sumber tidak dikirim', async () => {
    const s = server({ msg: 'ok', data: DOKUMEN });
    await kirimPerangkatAjar({ ...dasar, word: null, kirim: s.kirim });
    assert.deepEqual(Object.keys(s.kiriman[0].isi), ['penugasan_id', 'jenis', 'file']);
  });
});

describe('kirimPerangkatAjar: draf dan penanda klien', () => {
  it('draf=1 hanya dikirim bila diminta, dan penanda klien selalu menyertai', async () => {
    const s = server({ msg: 'ok', data: DOKUMEN }, { msg: 'ok', data: DOKUMEN });
    await kirimPerangkatAjar({ ...dasar, word: null, draf: true, kirim: s.kirim });
    await kirimPerangkatAjar({ ...dasar, word: null, kirim: s.kirim });
    assert.deepEqual(Object.keys(s.kiriman[0].isi), ['penugasan_id', 'jenis', 'file', 'draf']);
    assert.equal(s.kiriman[0].isi.draf, '1');
    assert.deepEqual(Object.keys(s.kiriman[1].isi), ['penugasan_id', 'jenis', 'file']);
    assert.equal(s.kiriman[0].headers['x-client-features'], 'perangkat-ajar-finalisasi-v1');
    assert.equal(s.kiriman[1].headers['x-client-features'], 'perangkat-ajar-finalisasi-v1');
  });
});

describe('kirimPerangkatAjar: dua langkah pada draf', () => {
  it('Word dilampirkan ke versi draf, bukan ke versi terkirim', async () => {
    const besar = { name: 'besar.pdf', size: 9_000_000, type: 'application/pdf' };
    const wordBesar = new File(['PK'], 'besar.docx');
    Object.defineProperty(wordBesar, 'size', { value: 9_000_000 });
    const s = server({ msg: 'ok', data: { id: 'd-1', status: 'perlu_revisi', versi_terakhir: 1, draf: { versi: 2 } } }, { data: {} });
    const pdfBesar = new File(['%PDF-1.7'], besar.name, { type: besar.type });
    Object.defineProperty(pdfBesar, 'size', { value: besar.size });
    const hasil = await kirimPerangkatAjar({
      ...dasar, pdf: pdfBesar, word: wordBesar, draf: true, duaLangkah: true, kirim: s.kirim,
    });
    assert.equal(s.kiriman[1].isi.versi, '2');
    assert.deepEqual(hasil, { lampiranVersi: 2 });
  });
});

describe('kirimPerangkatAjar: lampiran hanya dengan Word sah', () => {
  const sasaran = { dokumenId: 'd-1', versi: 3 };
  for (const [nama, berkas] of [
    ['kosong', null], ['bukan .docx', new File(['x'], 'lama.doc')], ['0 byte', new File([], 'kosong.docx')],
  ]) {
    it(`Word ${nama}: ditolak tanpa permintaan, bukan sebagai hasil belum pasti`, async () => {
      const s = server({ data: {} });
      await assert.rejects(
        kirimPerangkatAjar({ word: berkas, tersimpan: sasaran, kirim: s.kirim }),
        (err) => err.response?.status === 422 && Boolean(err.response.data.msg),
      );
      assert.equal(s.kiriman.length, 0);
    });
  }

  it('lampiran tidak lagi tersedia sesudah PDF: Word tidak dikirim', async () => {
    const s = server({ data: DOKUMEN }, { data: {} });
    const hasil = await kirimPerangkatAjar({
      ...dasar, duaLangkah: true, wordMasihTersedia: () => false, kirim: s.kirim,
    });
    assert.equal(s.kiriman.length, 1);
    assert.deepEqual(hasil, { lampiranTidakTersedia: true });
  });
});

describe('kirimPerangkatAjar: dua langkah', () => {
  it('PDF dulu, lalu Word pada versi hasil unggah', async () => {
    const s = server({ msg: 'ok', data: DOKUMEN }, { data: { sumber_word: { versi: 3 } } });
    const tersimpan = [];
    const hasil = await kirimPerangkatAjar({
      ...dasar, duaLangkah: true, onTersimpan: (t) => tersimpan.push(t), kirim: s.kirim,
    });
    assert.deepEqual(s.kiriman.map((k) => [k.url, Object.keys(k.isi)]), [
      ['/api/v1/guru/perangkat-ajar/unggah', ['penugasan_id', 'jenis', 'file']],
      ['/api/v1/guru/perangkat-ajar/dokumen/d-1/sumber', ['file', 'versi']],
    ]);
    assert.equal(s.kiriman[1].isi.versi, '3');
    assert.equal(s.kiriman[1].isi.file.name, 'kktp.docx');
    assert.deepEqual(tersimpan, [{ dokumenId: 'd-1', versi: 3 }]);
    assert.deepEqual(hasil, { lampiranVersi: 3 });
  });

  it('Word gagal: PDF sudah dilaporkan tersimpan; kiriman berikutnya hanya Word', async () => {
    const gagal = Object.assign(new Error('502'), { response: { status: 502, data: { kode: 'PENYIMPANAN_GAGAL' } } });
    const s = server({ data: DOKUMEN }, gagal, { data: {} });
    let tersimpan = null;
    const onTersimpan = (t) => { tersimpan = t; };
    await assert.rejects(
      kirimPerangkatAjar({ ...dasar, duaLangkah: true, onTersimpan, kirim: s.kirim }),
      (err) => err === gagal,
    );
    assert.deepEqual(tersimpan, { dokumenId: 'd-1', versi: 3 });
    await kirimPerangkatAjar({ ...dasar, duaLangkah: true, tersimpan, onTersimpan, kirim: s.kirim });
    assert.equal(s.kiriman.length, 3);
    assert.match(s.kiriman[2].url, /dokumen\/d-1\/sumber$/);
  });

  it('PDF gagal: Word tidak dikirim dan tidak ada yang disebut tersimpan', async () => {
    const s = server(new Error('Network Error'));
    const tersimpan = [];
    await assert.rejects(kirimPerangkatAjar({
      ...dasar, duaLangkah: true, onTersimpan: (t) => tersimpan.push(t), kirim: s.kirim,
    }));
    assert.equal(s.kiriman.length, 1);
    assert.deepEqual(tersimpan, []);
  });

  it('jawaban unggah tanpa dokumen: tidak menebak sasaran lampiran', async () => {
    const s = server({ msg: 'ok' });
    const hasil = await kirimPerangkatAjar({ ...dasar, duaLangkah: true, kirim: s.kirim });
    assert.equal(s.kiriman.length, 1);
    assert.deepEqual(hasil, { badan: { msg: 'ok' }, wordTertunda: true });
  });

  it('sesi berganti selagi PDF terkirim: tidak dilaporkan tersimpan dan Word tidak dikirim', async () => {
    const s = server({ data: DOKUMEN }, { data: {} });
    // Jawaban sukses tetap diteruskan `kirimUnggah` walau sesi sudah berganti.
    const kirim = async (opsi) => {
      const jawaban = await s.kirim(opsi);
      penyimpanKunciHasilTidakPasti.bersihkan();
      return jawaban;
    };
    const tersimpan = [];
    await assert.rejects(
      kirimPerangkatAjar({ ...dasar, duaLangkah: true, onTersimpan: (t) => tersimpan.push(t), kirim }),
      { name: 'AbortError' },
    );
    assert.equal(s.kiriman.length, 1);
    assert.deepEqual(tersimpan, []);
  });
});
