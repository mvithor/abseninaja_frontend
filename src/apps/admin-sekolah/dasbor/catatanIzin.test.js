// Batas catatan izin di jalur dasbor, pesan tiap penolakan, dan token urungkan di tingkat atas jawaban.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PESAN_KODE_IZIN, analisisGalatKeputusan } from '../../../hooks/useKeputusanIzin.js';
import { CATATAN_MAKS, PESAN_CATATAN_PANJANG, catatanTerlaluPanjang } from '../catatanIzin.js';
import { kirimKeputusan, pesanGalatUrungkan, validasiTolak } from './sumber/izin.js';

const butir = { jenis: 'murid', id: 'i1' };
const klien = (jawab) => {
  const catat = [];
  return {
    catat,
    get: async () => { catat.push('get'); return { data: { data: { status: 'Menunggu' } } }; },
    put: async (_url, badan) => { catat.push(badan); return jawab(badan); },
  };
};
const galatHttp = (status, data) => Object.assign(new Error('x'), { response: { status, data } });

describe('batas catatan 500 di dasbor', () => {
  it('keputusan dengan catatan lebih panjang tidak pernah dikirim, juga saat diulang', async () => {
    const k = klien(() => ({ data: {} }));
    for (let i = 0; i < 2; i += 1) {
      await assert.rejects(
        kirimKeputusan(k, butir, 'Ditolak', 'a'.repeat(CATATAN_MAKS + 1)),
        (galat) => galat.pesanAntrean === PESAN_CATATAN_PANJANG && galat.tanpaKirim === true,
      );
    }
    assert.deepEqual(k.catat, []);
    assert.equal(validasiTolak({ alasan: 'Lainnya', tulisan: 'a'.repeat(CATATAN_MAKS + 1) }).sah, false);
    assert.equal(validasiTolak({ alasan: 'Lainnya', tulisan: ` ${'a'.repeat(CATATAN_MAKS)} ` }).catatan.length, CATATAN_MAKS);
  });

  it('panjang dihitung per unit UTF-16 tanpa dipangkas, sama dengan server', async () => {
    for (const [catatan, lewat] of [
      [` ${'a'.repeat(499)}`, false], [` ${'a'.repeat(500)}`, true], ['a\n'.repeat(250), false], [`${'a\n'.repeat(250)}a`, true],
      ['\u{1F600}'.repeat(250), false], ['\u{1F600}'.repeat(251), true],
    ]) {
      assert.equal(catatanTerlaluPanjang(catatan), lewat, `${catatan.length}`);
      const k = klien(() => ({ data: { data: { id: 'i1', status: 'Ditolak' } } }));
      const hasil = await kirimKeputusan(k, butir, 'Ditolak', catatan).then(() => 'terkirim', () => 'ditolak');
      assert.equal(hasil, lewat ? 'ditolak' : 'terkirim', `${catatan.length}`);
    }
  });

  it('tiap penolakan server punya kalimat yang bisa dipahami', () => {
    for (const kode of ['CATATAN_TERLALU_PANJANG', 'CATATAN_TIDAK_VALID']) {
      const hasil = analisisGalatKeputusan(galatHttp(400, { kode, msg: 'mentah' }));
      assert.deepEqual([hasil.jenis, hasil.teks], ['ditolak', PESAN_KODE_IZIN[kode]], kode);
    }
    assert.equal(PESAN_KODE_IZIN.CATATAN_TERLALU_PANJANG, PESAN_CATATAN_PANJANG);
    assert.equal(pesanGalatUrungkan(galatHttp(409, { kode: 'WAKTU_URUNGKAN_HABIS', msg: 'mentah' })), 'Waktu untuk mengurungkan sudah habis.');
  });

  it('urungkan di tingkat atas jawaban PUT terbaca dan tidak ikut ke data', async () => {
    const urungkan = { token: 'abc', sampai: '2027-01-25T04:30:30Z' };
    const k = klien(() => ({ data: { msg: 'ok', data: { id: 'i1', status: 'Disetujui', updatedAt: '2027-01-25T04:30:00Z' }, urungkan } }));
    const hasil = await kirimKeputusan(k, butir, 'Disetujui');
    assert.deepEqual(hasil.urungkan, urungkan);
    assert.ok(hasil.batas > Date.now());
    assert.equal('urungkan' in hasil.data, false);
  });
});
