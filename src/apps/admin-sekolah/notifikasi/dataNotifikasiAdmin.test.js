import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { idSah, tanggalSah, tautanNotifikasiAdmin, teksKeadaan } from './dataNotifikasiAdmin.js';

const ADMIN = '/dashboard/admin-sekolah';
const ke = (halaman, isian = {}, keadaan = 'menunggu') => (
  tautanNotifikasiAdmin({ keadaan, tujuan: { halaman, id: null, tanggal: null, ...isian } })
);

describe('tujuan pesan admin sekolah', () => {
  it('enam halaman kontrak', () => {
    assert.equal(ke('izin_murid'), `${ADMIN}/perizinan-siswa`);
    assert.equal(ke('izin_pegawai', { id: 41 }), `${ADMIN}/perizinan-pegawai/edit/41`);
    assert.equal(ke('penggantian', { tanggal: '2027-01-05' }), `${ADMIN}/guru-pengganti?tanggal=2027-01-05`);
    assert.equal(ke('salin_sas', { id: 'p-1' }), `${ADMIN}/salin-sas`);
    assert.equal(ke('pengumuman', { id: 'ea9a-1f' }), `${ADMIN}/pengumuman?rincian=ea9a-1f`);
    assert.equal(ke('semester'), `${ADMIN}/semester-ajaran`);
  });

  it('isian kosong atau tidak sah: halaman daftarnya, tanpa isian itu di alamat', () => {
    for (const id of [null, '', '..', '1/2', '4?x=1', 'a b']) {
      assert.equal(ke('izin_pegawai', { id }), `${ADMIN}/perizinan-pegawai`, String(id));
      assert.equal(ke('pengumuman', { id }), `${ADMIN}/pengumuman`, String(id));
      assert.equal(idSah(id), null, String(id));
    }
    for (const tanggal of [null, '2027-02-30', '2027-1-5', '2027-01-05&x=1', 'besok']) {
      assert.equal(ke('penggantian', { tanggal }), `${ADMIN}/guru-pengganti`, String(tanggal));
      assert.equal(tanggalSah(tanggal), null, String(tanggal));
    }
  });

  it('pengajuan izin pegawai yang lewat membuka daftar; yang sudah ditangani tetap membuka rinciannya', () => {
    assert.equal(ke('izin_pegawai', { id: 41 }, 'lewat'), `${ADMIN}/perizinan-pegawai`);
    assert.equal(ke('izin_pegawai', { id: 41 }, 'ditangani'), `${ADMIN}/perizinan-pegawai/edit/41`);
  });

  it('tanpa tujuan atau halaman tidak dikenal: tidak berpindah', () => {
    for (const butir of [{}, { tujuan: null }, { tujuan: {} }, { tujuan: { halaman: 'lain' } }, { tujuan: { halaman: 'constructor' } }]) {
      assert.equal(tautanNotifikasiAdmin(butir), null, JSON.stringify(butir));
    }
  });

  it('teks keadaan hanya untuk yang tidak lagi menunggu', () => {
    assert.equal(teksKeadaan({ keadaan: 'ditangani' }), 'Sudah ditangani');
    assert.equal(teksKeadaan({ keadaan: 'lewat' }), 'Sudah lewat');
    for (const keadaan of ['menunggu', undefined, 'lain']) assert.equal(teksKeadaan({ keadaan }), null, String(keadaan));
  });
});
