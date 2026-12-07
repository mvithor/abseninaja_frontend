// Persona `guru_arsip` (operasional.MD 28.11.1): portal yang hanya berisi Arsip, dibaca HANYA dari `daftarPersona`.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PERSONA, PORTALS, canAccessPortal, getDefaultPortal, getUserPortals, hanyaPortalArsip, hasPersona,
  normalisasiDaftarPersona, tujuanSaatDitolak,
} from './registry.js';

const daftar = (...kode) => kode.map((k) => ({ kode: k, label: k, portal: null, tahun_ajaran_id: null }));
const pegawai = (...kode) => ({ role: 'pegawai', daftarPersona: daftar(...kode) });
const kunci = (user) => getUserPortals(user).map((p) => p.key);

describe('cermin katalog persona backend', () => {
  it('kode, label, dan awalan rute sama dengan katalog', () => {
    assert.equal(PERSONA.GURU_ARSIP, 'guru_arsip');
    const portal = PORTALS.find((p) => p.key === 'guru-arsip');
    assert.equal(portal?.label, 'Guru Arsip');
    assert.equal(portal?.path, '/dashboard/guru-arsip');
  });

  it('jawaban login contoh kontrak (personas kosong) menghasilkan portal Arsip', () => {
    const user = {
      role: 'pegawai', personas: [], isKepalaJurusan: false, isGuruMapel: false,
      daftarPersona: normalisasiDaftarPersona([
        { kode: 'guru_arsip', label: 'Guru Arsip', portal: '/dashboard/guru-arsip', tahun_ajaran_id: null },
      ]),
    };
    assert.deepEqual(kunci(user), ['guru-arsip']);
    assert.equal(getDefaultPortal(user).path, '/dashboard/guru-arsip');
  });

  it('prioritas di bawah semua portal pegawai lain', () => {
    const arsip = PORTALS.find((p) => p.key === 'guru-arsip');
    for (const key of ['kepala-sekolah', 'kepala-jurusan', 'waka-kurikulum', 'guru-bk', 'guru', 'guru-lad']) {
      assert.ok(PORTALS.find((p) => p.key === key).priority > arsip.priority, key);
    }
  });
});

// Matriks akses: akun -> daftar portal (urut prioritas). Portal awal = anggota pertama.
const MATRIKS = [
  ['pegawai hanya guru_arsip', pegawai('guru_arsip'), ['guru-arsip']],
  ['pegawai tanpa persona', pegawai(), []],
  ['kepala sekolah + arsip', pegawai('guru_arsip', 'kepala_sekolah'), ['kepala-sekolah', 'guru-arsip']],
  ['kepala jurusan + arsip', pegawai('guru_arsip', 'kepala_jurusan'), ['kepala-jurusan', 'guru-arsip']],
  ['waka + arsip', pegawai('guru_arsip', 'waka_kurikulum'), ['waka-kurikulum', 'guru-arsip']],
  ['guru BK + arsip', pegawai('guru_arsip', 'guru_bk'), ['guru-bk', 'guru-arsip']],
  ['koordinator BK + arsip', pegawai('guru_arsip', 'koordinator_bk'), ['guru-bk', 'guru-arsip']],
  ['guru mapel + arsip', pegawai('guru_arsip', 'guru_mapel'), ['guru', 'guru-arsip']],
  ['guru LAD + arsip', pegawai('guru_arsip', 'guru_lad'), ['guru-lad', 'guru-arsip']],
  ['guru mapel saja', pegawai('guru_mapel'), ['guru']],
  ['guru mandiri + LAD', { role: 'guru mandiri', daftarPersona: daftar('guru_lad') }, ['guru-lad']],
  ['guru mandiri diberi arsip', { role: 'guru mandiri', daftarPersona: daftar('guru_arsip') }, []],
  ['guru mandiri LAD + arsip', { role: 'guru mandiri', daftarPersona: daftar('guru_lad', 'guru_arsip') }, ['guru-lad']],
  ['admin sekolah diberi arsip', { role: 'admin sekolah', daftarPersona: daftar('guru_arsip') }, ['admin-sekolah']],
  ['super admin diberi arsip', { role: 'super admin', daftarPersona: daftar('guru_arsip') }, ['super-admin']],
  ['siswa diberi arsip', { role: 'siswa', daftarPersona: daftar('guru_arsip') }, []],
  ['sesi lama: klaim personas memuat guru_arsip', { role: 'pegawai', personas: ['guru_arsip'] }, []],
  ['sesi lama: daftarPersona null', { role: 'pegawai', daftarPersona: null, personas: ['guru_arsip'] }, []],
  ['sesi lama guru mapel', { role: 'pegawai', personas: ['guru_mapel'], isGuruMapel: true }, ['guru']],
  ['sesi lama boolean saja', { role: 'pegawai', isGuruMapel: true, isGuruArsip: true }, ['guru']],
  ['tanpa akun', null, []],
];

describe('matriks persona: portal awal, daftar portal, dan penjaga', () => {
  for (const [nama, user, harapan] of MATRIKS) {
    it(nama, () => {
      assert.deepEqual(kunci(user), harapan);
      assert.equal(getDefaultPortal(user)?.key ?? null, harapan[0] ?? null);
      for (const portal of PORTALS) {
        assert.equal(canAccessPortal(user, portal.key), harapan.includes(portal.key), portal.key);
      }
      assert.equal(hanyaPortalArsip(user), harapan.length === 1 && harapan[0] === 'guru-arsip');
    });
  }
});

describe('sumber persona guru_arsip', () => {
  it('tidak pernah dari klaim token atau boolean lama', () => {
    assert.equal(hasPersona({ role: 'pegawai', personas: ['guru_arsip'] }, 'guru_arsip'), false);
    assert.equal(hasPersona({ role: 'pegawai', isGuruArsip: true }, 'guru_arsip'), false);
    assert.equal(hasPersona(pegawai('guru_arsip'), 'guru_arsip'), true);
  });
});

describe('pindah antara guru_mapel dan guru_arsip', () => {
  it('mengarah ke portal yang benar dan tujuan itu tidak dialihkan lagi', () => {
    const kasus = [
      [pegawai('guru_arsip'), '/dashboard/guru-sekolah/arsip', '/dashboard/guru-arsip', 'guru-arsip'],
      [pegawai('guru_mapel'), '/dashboard/guru-arsip', '/dashboard/guru-sekolah', 'guru'],
    ];
    for (const [user, asal, tujuan, key] of kasus) {
      assert.equal(tujuanSaatDitolak(user, asal), tujuan);
      assert.equal(canAccessPortal(user, key), true);
    }
  });

  it('akses dicabut seluruhnya berakhir di /forbidden', () => {
    assert.equal(tujuanSaatDitolak(pegawai(), '/dashboard/guru-arsip'), '/forbidden');
  });
});

describe('daftarPersona hasil pemulihan yang rusak', () => {
  it('entri null atau undefined tidak melempar dan tidak membuka portal', () => {
    for (const daftarPersona of [[null], [undefined], [null, undefined]]) {
      const user = { role: 'pegawai', daftarPersona, personas: ['guru_mapel'] };
      assert.deepEqual(kunci(user), []);
      assert.equal(hanyaPortalArsip(user), false);
      assert.equal(tujuanSaatDitolak(user, '/dashboard/guru-lad'), '/forbidden');
    }
  });

  it('entri utuh di sampingnya tetap terbaca, tanpa menambah akses', () => {
    assert.deepEqual(kunci({ role: 'pegawai', daftarPersona: [null, ...daftar('guru_mapel'), undefined] }), ['guru']);
    assert.deepEqual(kunci({ role: 'guru mandiri', daftarPersona: [null, ...daftar('guru_arsip')] }), []);
    assert.deepEqual(kunci({ role: 'admin sekolah', daftarPersona: [null] }), ['admin-sekolah']);
  });
});
