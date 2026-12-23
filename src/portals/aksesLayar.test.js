// Akses layar bersama: apa yang tampil di portal Admin Sekolah dan di portal Waka, serta rute yang dibuka.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AKSES_WAKA, LAYAR_WAKA_SIAP, PORTAL_ADMIN, PORTAL_WAKA, aksesLayar } from './aksesLayar.js';
import { ruteLayarWaka } from '../routes/ruteLayarWaka.js';

describe('aksesLayar', () => {
  it('portal admin selalu penuh, tanpa bidang tersembunyi', () => {
    for (const layar of Object.keys(AKSES_WAKA)) {
      const a = aksesLayar(PORTAL_ADMIN, layar);
      assert.equal(a.waka, false);
      assert.equal(a.bacaSaja, false, layar);
      assert.equal(a.boleh('hapus'), true, layar);
      assert.equal(a.disembunyikan('alasan'), false, layar);
      assert.equal(a.ada(layar), true, layar);
      assert.equal(a.alamat(layar), `/dashboard/admin-sekolah/${layar}`);
    }
    assert.equal(aksesLayar('portal-aneh', 'waktu').waka, false);
  });

  it('portal Waka: aksi yang dilarang kontrak tertutup, sisanya terbuka', () => {
    const waka = (layar) => aksesLayar(PORTAL_WAKA, layar);
    assert.equal(waka('waktu').boleh('hapus'), false);
    assert.equal(waka('waktu').boleh('tambah'), true);
    assert.equal(waka('mata-pelajaran').boleh('hapus-pengampu'), false);
    assert.equal(waka('mata-pelajaran').boleh('ubah'), true);
    assert.equal(waka('agenda-akademik').boleh('ubah-lampau'), false);
    assert.equal(waka('jadwal-mapel').boleh('hapus'), true);
    assert.equal(waka('sesi').bacaSaja, true);
    assert.equal(waka('sesi').boleh('ingatkan'), true);
    assert.equal(waka('sesi').boleh('ubah'), false);
    assert.equal(waka('sesi').disembunyikan('tidak-hadir'), true);
    assert.equal(waka('guru-pengganti').disembunyikan('alasan'), true);
    assert.equal(waka('perizinan-pegawai').disembunyikan('lampiran'), true);
    assert.equal(waka('semester-ajaran').boleh('salin'), false);
    assert.equal(waka('semester-ajaran').boleh('pratinjau-salin'), true);
    assert.equal(waka('waktu').alamat('waktu/edit/3'), '/dashboard/waka-kurikulum/waktu/edit/3');
  });

  it('layar yang tidak terdaftar ditutup untuk Waka', () => {
    const a = aksesLayar(PORTAL_WAKA, 'data-siswa');
    assert.equal(a.bacaSaja, true);
    assert.equal(a.boleh('hapus'), false);
  });

  it('ada(): di portal Waka hanya layar yang sudah dibuka', () => {
    const a = aksesLayar(PORTAL_WAKA, 'jadwal-mapel');
    for (const layar of Object.keys(AKSES_WAKA)) assert.equal(a.ada(layar), LAYAR_WAKA_SIAP.includes(layar), layar);
    assert.equal(a.ada('data-siswa'), false);
  });

  it('objek yang sama untuk portal dan layar yang sama', () => {
    assert.equal(aksesLayar(PORTAL_WAKA, 'waktu'), aksesLayar(PORTAL_WAKA, 'waktu'));
  });

  it('layar yang dibuka harus terdaftar aturannya', () => {
    assert.deepEqual(LAYAR_WAKA_SIAP.filter((layar) => !AKSES_WAKA[layar]), []);
  });
});

describe('ruteLayarWaka', () => {
  const rute = [{ path: 'waktu' }, { path: 'waktu/edit/:id' }, { path: 'waktu-lain' }, { path: 'kelas' }];
  it('hanya rute layar yang sudah dibuka, beserta anak alamatnya', () => {
    assert.deepEqual(ruteLayarWaka(rute, ['waktu']).map((r) => r.path), ['waktu', 'waktu/edit/:id']);
    assert.deepEqual(ruteLayarWaka(rute, []), []);
  });
});
