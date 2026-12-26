import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariDokumen, perluTindakan, ringkasPenugasan, susunAntrean } from './detailGuru.js';
import { peristiwaRiwayat } from './peristiwaRiwayat.js';

const dok = (id, status) => ({ id, status });
const PENUGASAN = [
  { id: 1, dokumen: [dok('a', 'disetujui'), dok('b', 'menunggu_validasi'), dok('c', 'belum_unggah')] },
  { id: 2, dokumen: [dok('d', 'perlu_revisi'), dok('e', 'disetujui')] },
];

describe('rincian guru', () => {
  it('antrean berurutan menunggu, revisi, belum, disetujui; kelompok kosong tidak ikut', () => {
    assert.deepEqual(
      susunAntrean(PENUGASAN).map((g) => [g.huruf, g.butir.map((b) => b.dok.id)]),
      [['M', ['b']], ['R', ['d']], ['B', ['c']], ['D', ['a', 'e']]],
    );
    assert.deepEqual(susunAntrean([{ id: 3, dokumen: [dok('x', 'disetujui')] }]).map((g) => g.huruf), ['D']);
  });

  it('ringkasan penugasan dan perlu tindakan', () => {
    assert.deepEqual(ringkasPenugasan(PENUGASAN[0]), { huruf: ['D', 'M', 'B'], total: 3, ada: 2 });
    assert.equal(perluTindakan(PENUGASAN), true);
    assert.equal(perluTindakan([{ id: 3, dokumen: [dok('x', 'disetujui')] }]), false);
  });

  it('mencari dokumen beserta penugasannya', () => {
    assert.equal(cariDokumen({ penugasan: PENUGASAN }, 'd').penugasan.id, 2);
    assert.equal(cariDokumen({ penugasan: PENUGASAN }, 'zz'), null);
    assert.equal(cariDokumen(undefined, 'a'), null);
  });
});

describe('peristiwa riwayat', () => {
  const versi = (n, keputusan = null) => ({ versi: n, diunggah_pada: `t${n}`, nama_file: `v${n}.pdf`, ukuran: 1, keputusan });

  it('terbaru di atas; versi terakhir tanpa keputusan = menunggu validasi', () => {
    const hasil = peristiwaRiwayat([versi(1, { status: 'perlu_revisi', catatan: 'c', oleh: 'W', pada: 'p' }), versi(2)]);
    assert.deepEqual(hasil.map((e) => [e.jenis, e.versi]), [['M', 2], ['U', 2], ['R', 1], ['U', 1]]);
    assert.equal(hasil[0].terbaru, true);
    assert.equal(hasil[2].catatan, 'c');
  });

  it('satu versi disetujui: tanpa penanda terbaru', () => {
    const hasil = peristiwaRiwayat([versi(1, { status: 'disetujui' })]);
    assert.deepEqual(hasil.map((e) => e.judul), ['Disetujui', 'Diunggah']);
    assert.equal(hasil[0].terbaru, undefined);
  });
});
