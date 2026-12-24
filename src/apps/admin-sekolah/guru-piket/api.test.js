import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  batalkanPenggantian, cabutPiket, gantiPengganti, opsiGuru, opsiGuruAsal, opsiJadwalGuru, opsiKandidat, opsiPenggantian,
  opsiPerlu, opsiPiket, pesanMuat, tambahPiket, tunjukPengganti,
} from './api.js';
import { bacaGalat } from '../../presensi-pegawai/apiPresensiPegawai.js';
import { naikkanGenerasiSesi } from '../../../utils/cacheSesi.js';

const klienCatat = (jawab = { data: { data: [] } }) => {
  const panggilan = [];
  const catat = (metode) => async (...argumen) => { panggilan.push([metode, ...argumen]); return jawab; };
  return {
    panggilan, get: catat('get'), post: catat('post'), put: catat('put'), delete: catat('delete'),
  };
};

describe('bacaan', () => {
  it('satu GET per sumber dengan parameter kontrak', async () => {
    const klien = klienCatat();
    await opsiPiket(klien, 1).queryFn();
    await opsiPenggantian(klien, 1, '2026-12-21', '2026-12-22').queryFn();
    await opsiKandidat(klien, 1, '2026-12-21', 'a,b').queryFn();
    await opsiGuru(klien, 1).queryFn();
    await opsiGuruAsal(klien, 1).queryFn();
    await opsiJadwalGuru(klien, 1, '7').queryFn();
    assert.deepEqual(klien.panggilan, [
      ['get', '/api/v1/admin-sekolah/guru-piket', undefined],
      ['get', '/api/v1/admin-sekolah/penggantian', { params: { dari: '2026-12-21', sampai: '2026-12-22' } }],
      ['get', '/api/v1/admin-sekolah/penggantian/kandidat', { params: { jadwal_ids: 'a,b', tanggal: '2026-12-21' } }],
      ['get', '/api/v1/admin-sekolah/guru', undefined],
      ['get', '/api/v1/admin-sekolah/dropdown/guru', undefined],
      ['get', '/api/v1/admin-sekolah/jadwal-mapel', { params: { guru_id: '7', limit: 'all' } }],
    ]);
  });

  it('kunci memuat akun dan semua parameter', () => {
    assert.notDeepEqual(opsiPiket({}, 1).queryKey, opsiPiket({}, 2).queryKey);
    assert.notDeepEqual(opsiPenggantian({}, 1, 'a', 'b').queryKey, opsiPenggantian({}, 1, 'a', 'c').queryKey);
    assert.notDeepEqual(opsiKandidat({}, 1, 't', 'a').queryKey, opsiKandidat({}, 1, 't', 'b').queryKey);
  });

  it('jawaban yang bukan daftar ditolak dan tidak diulang', async () => {
    const klien = klienCatat({ data: { data: null } });
    const opsi = opsiPiket(klien, 1);
    const galat = await opsi.queryFn().catch((e) => e);
    assert.equal(opsi.retry(0, galat), false);
    assert.equal(pesanMuat(galat), 'Jawaban server tidak dikenali.');
  });

  it('pesan server dipakai; putus jaringan memakai kalimat baku; 4xx tidak diulang', () => {
    const galat = { response: { status: 400, data: { msg: 'Semester aktif belum diatur.' } } };
    assert.equal(pesanMuat(galat), 'Semester aktif belum diatur.');
    assert.equal(opsiPiket({}, 1).retry(0, galat), false);
    assert.match(pesanMuat({}), /Periksa koneksi/);
  });
});

describe('perlu pengganti dan kandidat', () => {
  it('satu GET tanpa parameter; baris, alasan kosong, dan rentang diteruskan', async () => {
    naikkanGenerasiSesi();
    const klien = klienCatat({ data: { data: [], meta: { alasan_kosong: 'LIBUR', dari: '2026-12-21', sampai: '2027-01-04' } } });
    assert.deepEqual(await opsiPerlu(klien, 1, 's1').queryFn(), {
      baris: [], alasanKosong: 'LIBUR', dari: '2026-12-21', sampai: '2027-01-04',
    });
    assert.deepEqual(klien.panggilan, [['get', '/api/v1/admin-sekolah/penggantian/perlu', undefined]]);
    assert.notDeepEqual(opsiPerlu({}, 1, 's1').queryKey, opsiPerlu({}, 2, 's1').queryKey);
    assert.notDeepEqual(opsiPerlu({}, 1, 's1').queryKey, opsiPerlu({}, 1, 's2').queryKey);
  });

  it('404 (server lama) bukan galat; galat lain dilempar; bentuk asing ditolak', async () => {
    naikkanGenerasiSesi();
    const gagal = (status) => ({ get: async () => { throw Object.assign(new Error('x'), { response: { status, data: {} } }); } });
    assert.deepEqual(await opsiPerlu(gagal(404), 1, 's1').queryFn(), { belumTersedia: true });
    await assert.rejects(opsiPerlu(gagal(500), 1, 's1').queryFn());
    const asing = await opsiPerlu(klienCatat({ data: '<html></html>' }), 1, 's1').queryFn().catch((e) => e);
    assert.equal(asing.bentukAsing, true);
  });

  it('kandidat membawa guru_asal; tanpa itu (server lama) null', async () => {
    naikkanGenerasiSesi();
    const asal = { pegawai_id: 7, berizin: false, jenis_izin: null };
    assert.deepEqual(
      await opsiKandidat(klienCatat({ data: { data: [{ pegawai_id: 9 }], guru_asal: asal } }), 1, 't', 'a').queryFn(),
      { daftar: [{ pegawai_id: 9 }], guruAsal: asal },
    );
    assert.deepEqual(await opsiKandidat(klienCatat(), 1, 't', 'a').queryFn(), { daftar: [], guruAsal: null });
  });
});

describe('penulisan', () => {
  it('metode, alamat, dan badan sesuai kontrak', async () => {
    const klien = klienCatat({ data: { data: { id: 'x', kelompok_id: 'k1', status: 'DIBATALKAN' } } });
    await tambahPiket(klien, { pegawai_id: 7, hari_iso: 1 });
    await cabutPiket(klien, 'p/1');
    await tunjukPengganti(klien, { tanggal: '2026-12-21' });
    await gantiPengganti(klien, { kelompokId: 'k1', penggantiId: '9' });
    await batalkanPenggantian(klien, { kelompokId: 'k1', alasan: '   ' });
    await batalkanPenggantian(klien, { kelompokId: 'k1', alasan: ' Guru hadir ' });
    assert.deepEqual(klien.panggilan, [
      ['post', '/api/v1/admin-sekolah/guru-piket', { pegawai_id: 7, hari_iso: 1 }],
      ['delete', '/api/v1/admin-sekolah/guru-piket/p%2F1'],
      ['post', '/api/v1/admin-sekolah/penggantian', { tanggal: '2026-12-21' }],
      ['put', '/api/v1/admin-sekolah/penggantian/k1', { pengganti_pegawai_id: 9 }],
      ['delete', '/api/v1/admin-sekolah/penggantian/k1', { data: {} }],
      ['delete', '/api/v1/admin-sekolah/penggantian/k1', { data: { alasan: 'Guru hadir' } }],
    ]);
  });
});

describe('jawaban tulis dan jeda', () => {
  const tulisan = [
    ['tambah piket', (k) => tambahPiket(k, {}), '<html></html>'],
    ['cabut piket', (k) => cabutPiket(k, 'p1'), { data: {} }],
    ['tunjuk', (k) => tunjukPengganti(k, {}), { data: null }],
    ['ganti', (k) => gantiPengganti(k, { kelompokId: 'k1', penggantiId: '9' }), '<html></html>'],
    ['batalkan', (k) => batalkanPenggantian(k, { kelompokId: 'k1' }), { data: { kelompok_id: 'k1', status: 'DIKONFIRMASI' } }],
  ];
  for (const [nama, kirim, isi] of tulisan) {
    it(`${nama}: 2xx berbentuk asing menjadi hasil belum pasti`, async () => {
      naikkanGenerasiSesi();
      const galat = await kirim(klienCatat({ data: isi })).then(() => null, (e) => e);
      assert.equal(bacaGalat(galat).hasilTidakPasti, true);
    });
  }

  it('429 bertenggat menahan semua penulisan tanpa jaringan', async () => {
    naikkanGenerasiSesi();
    const tolak = Object.assign(new Error('x'), { response: { status: 429, data: {}, headers: { 'retry-after': '20' } } });
    let jumlah = 0;
    const gagal = async () => { jumlah += 1; throw tolak; };
    const klien = { post: gagal, put: gagal, delete: gagal };
    await assert.rejects(tunjukPengganti(klien, {}));
    await assert.rejects(cabutPiket(klien, 'p1'));
    await assert.rejects(gantiPengganti(klien, { kelompokId: 'k1', penggantiId: '9' }));
    assert.equal(jumlah, 1);
    naikkanGenerasiSesi();
  });
});
