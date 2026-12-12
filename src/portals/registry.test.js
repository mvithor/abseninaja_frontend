import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PERSONA,
  PORTALS,
  hasPersona,
  normalisasiDaftarPersona,
  getUserPortals,
  getDefaultPortal,
  canAccessPortal,
  portalLainSelain,
  tujuanSaatDitolak,
  PERAN_GURU_LAD,
  hanyaPortalPresensi,
  labelPortal,
} from './registry.js';

const daftar = (...kode) => kode.map((k) => ({ kode: k, label: k, portal: null, tahun_ajaran_id: null }));
const pegawai = (extra = {}) => ({ role: 'pegawai', ...extra });
const keys = (user) => getUserPortals(user).map((p) => p.key);

test('normalisasiDaftarPersona: bukan array berarti belum diketahui (null), bukan kosong', () => {
  assert.equal(normalisasiDaftarPersona(undefined), null);
  assert.equal(normalisasiDaftarPersona(null), null);
  assert.equal(normalisasiDaftarPersona('guru_bk'), null);
  assert.deepEqual(normalisasiDaftarPersona([]), []);
});

test('normalisasiDaftarPersona: membuang entri rusak dan melengkapi bidang', () => {
  const hasil = normalisasiDaftarPersona([
    { kode: 'guru_bk', label: 'Guru BK', portal: '/dashboard/guru-bk', tahun_ajaran_id: null },
    { label: 'tanpa kode' },
    null,
    { kode: 'waka_kurikulum', tahun_ajaran_id: 'ta-1' },
  ]);
  assert.equal(hasil.length, 2);
  assert.deepEqual(hasil[1], { kode: 'waka_kurikulum', label: 'waka_kurikulum', portal: null, tahun_ajaran_id: 'ta-1' });
});

test('hasPersona: daftarPersona dari server menjadi sumber utama', () => {
  const u = pegawai({ daftarPersona: daftar(PERSONA.GURU_BK), personas: [PERSONA.GURU_MAPEL] });
  assert.equal(hasPersona(u, PERSONA.GURU_BK), true);
  // daftar server sudah ada, jadi klaim token yang basi tidak ikut dihitung
  assert.equal(hasPersona(u, PERSONA.GURU_MAPEL), false);
});

test('hasPersona: daftar server KOSONG berarti tidak punya apa pun (bukan jatuh ke token)', () => {
  const u = pegawai({ daftarPersona: [], personas: [PERSONA.GURU_MAPEL], isGuruMapel: true });
  assert.equal(hasPersona(u, PERSONA.GURU_MAPEL), false);
});

test('hasPersona: daftarPersona null/undefined jatuh ke klaim token lalu boolean lama', () => {
  assert.equal(hasPersona(pegawai({ daftarPersona: null, personas: [PERSONA.GURU_MAPEL] }), PERSONA.GURU_MAPEL), true);
  assert.equal(hasPersona(pegawai({ personas: [PERSONA.GURU_MAPEL] }), PERSONA.GURU_MAPEL), true);
  assert.equal(hasPersona(pegawai({ isKepalaJurusan: true }), PERSONA.KEPALA_JURUSAN), true);
  assert.equal(hasPersona(pegawai({ isKepalaJurusan: true }), PERSONA.GURU_MAPEL), false);
});

test('hasPersona: persona baru tidak pernah muncul dari klaim token lama', () => {
  const u = pegawai({ personas: [PERSONA.GURU_MAPEL], isGuruMapel: true });
  assert.equal(hasPersona(u, PERSONA.KEPALA_SEKOLAH), false);
  assert.equal(hasPersona(u, PERSONA.GURU_BK), false);
  assert.equal(hasPersona(null, PERSONA.GURU_BK), false);
});

test('portal persona baru terbuka hanya untuk pegawai yang memegangnya', () => {
  assert.deepEqual(keys(pegawai({ daftarPersona: daftar(PERSONA.KEPALA_SEKOLAH) })), ['kepala-sekolah']);
  assert.deepEqual(keys(pegawai({ daftarPersona: daftar(PERSONA.WAKA_KURIKULUM) })), ['waka-kurikulum']);
  assert.deepEqual(keys(pegawai({ daftarPersona: daftar(PERSONA.GURU_BK) })), ['guru-bk']);
  // akun non pegawai tidak boleh masuk walau daftarnya (secara salah) memuat persona pegawai
  assert.deepEqual(keys({ role: 'admin sekolah', daftarPersona: daftar(PERSONA.GURU_BK) }), ['admin-sekolah']);
});

test('admin kantin berbasis tipe akun, bukan persona pegawai', () => {
  assert.deepEqual(keys({ role: 'admin kantin' }), ['admin-kantin']);
  assert.equal(getDefaultPortal({ role: 'admin kantin' }).path, '/dashboard/admin-kantin');
  assert.deepEqual(keys({ role: 'siswa' }), []);
  assert.deepEqual(keys(pegawai({ daftarPersona: daftar('admin_kantin') })), []);
});

test('urutan tujuan awal: kepala sekolah > kajur > waka > BK > guru', () => {
  const semua = pegawai({
    daftarPersona: daftar(
      PERSONA.GURU_MAPEL, PERSONA.GURU_BK, PERSONA.WAKA_KURIKULUM, PERSONA.KEPALA_JURUSAN, PERSONA.KEPALA_SEKOLAH,
    ),
  });
  assert.deepEqual(keys(semua), ['kepala-sekolah', 'kepala-jurusan', 'waka-kurikulum', 'guru-bk', 'guru']);
  assert.equal(getDefaultPortal(semua).key, 'kepala-sekolah');

  const guruBk = pegawai({ daftarPersona: daftar(PERSONA.GURU_MAPEL, PERSONA.GURU_BK) });
  assert.equal(getDefaultPortal(guruBk).key, 'guru-bk');
});

test('pegawai tanpa persona apa pun tidak punya portal', () => {
  assert.equal(getDefaultPortal(pegawai({ daftarPersona: [] })), null);
  assert.equal(getDefaultPortal(pegawai({ personas: [] })), null);
});

test('perilaku lama tidak berubah untuk sesi tanpa daftarPersona', () => {
  assert.deepEqual(keys(pegawai({ personas: [PERSONA.KEPALA_JURUSAN, PERSONA.GURU_MAPEL] })), ['kepala-jurusan', 'guru']);
  assert.deepEqual(keys({ role: 'super admin' }), ['super-admin']);
  assert.deepEqual(keys({ role: 'admin mitra industri' }), ['admin-mitra-industri']);
  assert.equal(canAccessPortal(pegawai({ isGuruMapel: true }), 'guru'), true);
  assert.equal(canAccessPortal(pegawai({ isGuruMapel: true }), 'guru-bk'), false);
});

test('katalog portal: key dan path unik, awalan rute cocok dengan dashboard/<key>', () => {
  const key = PORTALS.map((p) => p.key);
  const path = PORTALS.map((p) => p.path);
  assert.equal(new Set(key).size, key.length);
  assert.equal(new Set(path).size, path.length);
  assert.equal(new Set(PORTALS.map((p) => p.priority)).size, PORTALS.length, 'prioritas harus unik agar urutan pasti');
  // 'guru' memakai path guru-sekolah (warisan); selebihnya key sama dengan segmen path
  for (const p of PORTALS) {
    if (p.key === 'guru') continue;
    assert.equal(p.path, `/dashboard/${p.key}`);
  }
});

test('tidak ada path portal yang menjadi awalan path portal lain (ProfileMenu memakai startsWith)', () => {
  for (const a of PORTALS) {
    for (const b of PORTALS) {
      if (a !== b) assert.equal(b.path.startsWith(`${a.path}/`), false, `${b.path} berawalan ${a.path}`);
    }
  }
});

test('tujuanSaatDitolak: kehilangan satu persona, masih punya portal lain, diarahkan ke portal utama', () => {
  const guruSaja = pegawai({ daftarPersona: daftar(PERSONA.GURU_MAPEL) });
  assert.equal(tujuanSaatDitolak(guruSaja, '/dashboard/kepala-sekolah'), '/dashboard/guru-sekolah');
  const guruBk = pegawai({ daftarPersona: daftar(PERSONA.GURU_MAPEL, PERSONA.GURU_BK) });
  assert.equal(tujuanSaatDitolak(guruBk, '/dashboard/waka-kurikulum'), '/dashboard/guru-bk');
});

test('tujuanSaatDitolak: tanpa portal sama sekali tetap /forbidden', () => {
  assert.equal(tujuanSaatDitolak(pegawai({ daftarPersona: [] }), '/dashboard/guru-bk'), '/forbidden');
  assert.equal(tujuanSaatDitolak({ role: 'siswa' }, '/dashboard/guru-bk'), '/forbidden');
  assert.equal(tujuanSaatDitolak(null, '/x'), '/forbidden');
});

test('tujuanSaatDitolak: sudah berada di bawah portal utama tidak dialihkan lagi (cegah putaran)', () => {
  const guruSaja = pegawai({ daftarPersona: daftar(PERSONA.GURU_MAPEL) });
  assert.equal(tujuanSaatDitolak(guruSaja, '/dashboard/guru-sekolah'), '/forbidden');
  assert.equal(tujuanSaatDitolak(guruSaja, '/dashboard/guru-sekolah/apa-saja'), '/forbidden');
  // awalan yang mirip tetapi bukan sub-rute tidak dianggap berada di bawahnya
  assert.equal(tujuanSaatDitolak(guruSaja, '/dashboard/guru-sekolah-lain'), '/dashboard/guru-sekolah');
});

test('guru LAD: portal terbuka hanya untuk pegawai dengan persona guru_lad, dari server maupun klaim token lama', () => {
  assert.deepEqual(keys(pegawai({ daftarPersona: daftar(PERSONA.GURU_LAD) })), ['guru-lad']);
  assert.deepEqual(keys(pegawai({ personas: [PERSONA.GURU_LAD] })), ['guru-lad']);
  assert.deepEqual(keys({ role: 'admin sekolah', daftarPersona: daftar(PERSONA.GURU_LAD) }), ['admin-sekolah']);
  assert.deepEqual(keys({ role: 'siswa', daftarPersona: daftar(PERSONA.GURU_LAD) }), []);
  assert.equal(canAccessPortal(pegawai({ daftarPersona: daftar(PERSONA.GURU_LAD) }), 'guru-lad'), true);
  assert.equal(canAccessPortal(pegawai({ daftarPersona: daftar(PERSONA.GURU_MAPEL) }), 'guru-lad'), false);
});

test('guru yang HANYA memakai LAD tidak lagi ditolak: tujuan awalnya dashboard LAD', () => {
  const guruLad = pegawai({ daftarPersona: daftar(PERSONA.GURU_LAD) });
  assert.equal(getDefaultPortal(guruLad).path, '/dashboard/guru-lad');
  assert.equal(getDefaultPortal(guruLad).key, 'guru-lad');
});

test('guru yang merangkap mata pelajaran dan LAD tetap mendarat di dashboard Guru (perilaku lama tidak bergeser)', () => {
  const rangkap = pegawai({ daftarPersona: daftar(PERSONA.GURU_MAPEL, PERSONA.GURU_LAD) });
  assert.deepEqual(keys(rangkap), ['guru', 'guru-lad']);
  assert.equal(getDefaultPortal(rangkap).key, 'guru');
  const sesiLama = pegawai({ personas: [PERSONA.GURU_MAPEL, PERSONA.GURU_LAD] });
  assert.equal(getDefaultPortal(sesiLama).key, 'guru');
});

test('persona lain mengalahkan LAD sebagai tujuan awal, dan LAD mengalahkan akun pihak luar', () => {
  const kepala = pegawai({ daftarPersona: daftar(PERSONA.GURU_LAD, PERSONA.KEPALA_SEKOLAH) });
  assert.equal(getDefaultPortal(kepala).key, 'kepala-sekolah');
  const bk = pegawai({ daftarPersona: daftar(PERSONA.GURU_LAD, PERSONA.GURU_BK) });
  assert.equal(getDefaultPortal(bk).key, 'guru-bk');
});

test('guru LAD yang dinonaktifkan (persona hilang dari daftar server) tidak punya portal lagi', () => {
  assert.equal(getDefaultPortal(pegawai({ daftarPersona: [] })), null);
  assert.equal(tujuanSaatDitolak(pegawai({ daftarPersona: [] }), '/dashboard/guru-lad'), '/forbidden');
});

test('guru LAD yang masih punya portal lain diarahkan ke portal itu saat LAD ditolak', () => {
  const masihGuru = pegawai({ daftarPersona: daftar(PERSONA.GURU_MAPEL) });
  assert.equal(tujuanSaatDitolak(masihGuru, '/dashboard/guru-lad'), '/dashboard/guru-sekolah');
});

test('guru mandiri: hanya portal guru-lad, dan hanya bila persona guru_lad ada', () => {
  const mandiri = (extra = {}) => ({ role: 'guru mandiri', ...extra });
  assert.deepEqual(PERAN_GURU_LAD, ['pegawai', 'guru mandiri']);
  assert.deepEqual(keys(mandiri({ daftarPersona: daftar(PERSONA.GURU_LAD) })), ['guru-lad']);
  assert.equal(getDefaultPortal(mandiri({ daftarPersona: daftar(PERSONA.GURU_LAD) })).path, '/dashboard/guru-lad');
  assert.deepEqual(keys(mandiri({ personas: [PERSONA.GURU_LAD] })), ['guru-lad']);
  // tanpa persona (dibekukan) tidak punya portal; persona lain tidak membuka portal lain bagi peran ini
  assert.equal(getDefaultPortal(mandiri({ daftarPersona: [] })), null);
  assert.deepEqual(keys(mandiri({ daftarPersona: daftar(PERSONA.GURU_MAPEL, PERSONA.KEPALA_SEKOLAH) })), []);
  assert.equal(tujuanSaatDitolak(mandiri({ daftarPersona: [] }), '/dashboard/guru-lad'), '/forbidden');
});

test('portal guru-bk: terbuka untuk guru_bk maupun koordinator_bk', () => {
  assert.equal(canAccessPortal(pegawai({ daftarPersona: daftar(PERSONA.KOORDINATOR_BK) }), 'guru-bk'), true);
  assert.equal(canAccessPortal(pegawai({ daftarPersona: daftar(PERSONA.GURU_BK) }), 'guru-bk'), true);
  assert.equal(canAccessPortal(pegawai({ daftarPersona: daftar(PERSONA.GURU_MAPEL) }), 'guru-bk'), false);
  // satu portal saja walau memegang keduanya
  assert.deepEqual(keys(pegawai({ daftarPersona: daftar(PERSONA.GURU_BK, PERSONA.KOORDINATOR_BK) })), ['guru-bk']);
});

test('portalLainSelain: portal utama berikutnya, atau null bila tidak ada', () => {
  const guruBkDanMapel = pegawai({ daftarPersona: daftar(PERSONA.GURU_BK, PERSONA.GURU_MAPEL) });
  assert.equal(portalLainSelain(guruBkDanMapel, 'guru-bk')?.key, 'guru');
  assert.equal(portalLainSelain(pegawai({ daftarPersona: daftar(PERSONA.GURU_BK) }), 'guru-bk'), null);
});

// Presensi pegawai (operasional.MD 38)
test('presensi_pegawai: staf non-guru hanya mendapat portal Presensi Pegawai dan mendarat di sana', () => {
  const staf = pegawai({ daftarPersona: daftar(PERSONA.PRESENSI_PEGAWAI) });
  assert.deepEqual(keys(staf), ['presensi-pegawai']);
  assert.equal(getDefaultPortal(staf).path, '/dashboard/presensi-pegawai');
  assert.equal(hanyaPortalPresensi(staf), true);
  assert.equal(canAccessPortal(staf, 'presensi-pegawai'), true);
  assert.equal(canAccessPortal(staf, 'kepala-sekolah'), false);
});

test('presensi_pegawai: prioritas paling rendah, guru tetap mendarat di portal utamanya', () => {
  const guru = pegawai({ daftarPersona: daftar(PERSONA.GURU_MAPEL, PERSONA.PRESENSI_PEGAWAI) });
  assert.deepEqual(keys(guru), ['guru', 'presensi-pegawai']);
  assert.equal(getDefaultPortal(guru).key, 'guru');
  assert.equal(hanyaPortalPresensi(guru), false);
  const kepsek = pegawai({ daftarPersona: daftar(PERSONA.KEPALA_SEKOLAH, PERSONA.GURU_MAPEL, PERSONA.PRESENSI_PEGAWAI) });
  assert.equal(getUserPortals(kepsek).at(-1).key, 'presensi-pegawai');
  const terendah = Math.min(...PORTALS.map((p) => p.priority));
  assert.equal(PORTALS.find((p) => p.key === 'presensi-pegawai').priority, terendah);
  assert.equal(PORTALS.filter((p) => p.priority === terendah).length, 1);
});

test('presensi_pegawai: pemilih portal menawarkan Presensi Pegawai kepada guru berpersona jamak', () => {
  const guru = pegawai({ daftarPersona: daftar(PERSONA.GURU_MAPEL, PERSONA.PRESENSI_PEGAWAI) });
  assert.equal(portalLainSelain(guru, 'guru').key, 'presensi-pegawai');
  assert.equal(PORTALS.find((p) => p.key === 'presensi-pegawai').label, 'Presensi Pegawai');
});

test('presensi_pegawai: hanya dari server, klaim token tidak pernah memberinya', () => {
  const lama = pegawai({ personas: [PERSONA.GURU_MAPEL, PERSONA.PRESENSI_PEGAWAI] });
  assert.equal(hasPersona(lama, PERSONA.PRESENSI_PEGAWAI), false);
  assert.equal(hasPersona(pegawai({ daftarPersona: null }), PERSONA.PRESENSI_PEGAWAI), false);
  assert.equal(hasPersona(pegawai({ daftarPersona: [] }), PERSONA.PRESENSI_PEGAWAI), false);
});

test('presensi_pegawai: bukan pegawai tidak mendapat portal ini', () => {
  const admin = { role: 'admin sekolah', daftarPersona: daftar(PERSONA.PRESENSI_PEGAWAI) };
  assert.deepEqual(keys(admin), ['admin-sekolah']);
  assert.equal(hanyaPortalPresensi({ role: 'guru mandiri', daftarPersona: daftar(PERSONA.PRESENSI_PEGAWAI) }), false);
});

test('presensi_pegawai: ditolak dari portal ini mengarah ke portal lain atau /forbidden tanpa putaran', () => {
  const guru = pegawai({ daftarPersona: daftar(PERSONA.GURU_MAPEL) });
  assert.equal(tujuanSaatDitolak(guru, '/dashboard/presensi-pegawai'), '/dashboard/guru-sekolah');
  const tanpa = pegawai({ daftarPersona: [] });
  assert.equal(tujuanSaatDitolak(tanpa, '/dashboard/presensi-pegawai'), '/forbidden');
  const staf = pegawai({ daftarPersona: daftar(PERSONA.PRESENSI_PEGAWAI) });
  assert.equal(tujuanSaatDitolak(staf, '/dashboard/presensi-pegawai/riwayat'), '/forbidden');
});

test('label portal kepala sekolah mengikuti bentuk pendidikan; kunci, rute, dan label bawaan registri tidak berubah', () => {
  const portal = PORTALS.find((p) => p.key === 'kepala-sekolah');
  assert.equal(portal.label, 'Kepala Sekolah', 'label bawaan tetap sebagai cadangan');
  assert.equal(portal.path, '/dashboard/kepala-sekolah');
  ['MI', 'MTs', 'MA'].forEach((bentuk) => assert.equal(labelPortal(portal, { bentukPendidikan: bentuk }), 'Kepala Madrasah', bentuk));
  ['SD', 'SMP', 'SMA', 'SMK', 'MAK', null, undefined, '', 'mts', 'XYZ'].forEach((bentuk) => {
    assert.equal(labelPortal(portal, { bentukPendidikan: bentuk }), 'Kepala Sekolah', String(bentuk));
  });
  assert.equal(labelPortal(portal, undefined), 'Kepala Sekolah');
  assert.equal(labelPortal(portal, null), 'Kepala Sekolah');
});

test('label portal lain tidak ikut berubah oleh bentuk pendidikan', () => {
  PORTALS.filter((p) => p.key !== 'kepala-sekolah').forEach((p) => {
    assert.equal(labelPortal(p, { bentukPendidikan: 'MTs' }), p.label, p.key);
  });
  assert.equal(labelPortal(undefined, { bentukPendidikan: 'MTs' }), '');
});

test('kepala sekolah madrasah tetap memegang portal kepala-sekolah dan mendarat di rute yang sama', () => {
  const kepsek = pegawai({ daftarPersona: daftar(PERSONA.KEPALA_SEKOLAH, PERSONA.PRESENSI_PEGAWAI), bentukPendidikan: 'MTs' });
  const portals = getUserPortals(kepsek);
  assert.deepEqual(portals.map((p) => p.key), ['kepala-sekolah', 'presensi-pegawai']);
  assert.deepEqual(portals.map((p) => labelPortal(p, kepsek)), ['Kepala Madrasah', 'Presensi Pegawai']);
  assert.equal(getDefaultPortal(kepsek).path, '/dashboard/kepala-sekolah');
  assert.equal(canAccessPortal(kepsek, 'kepala-sekolah'), true);
});

test('portal wali: hanya untuk akun bertipe "wali siswa", tanpa persona', () => {
  assert.deepEqual(keys({ role: 'wali siswa', daftarPersona: [] }), ['wali']);
  assert.equal(getDefaultPortal({ role: 'wali siswa' })?.path, '/dashboard/wali');
  assert.equal(canAccessPortal({ role: 'wali siswa' }, 'guru-bk'), false);
  assert.equal(canAccessPortal(pegawai({ daftarPersona: daftar(PERSONA.GURU_BK) }), 'wali'), false);
  assert.equal(canAccessPortal({ role: 'admin sekolah' }, 'wali'), false);
});
