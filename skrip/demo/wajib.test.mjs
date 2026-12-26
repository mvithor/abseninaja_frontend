// Rute yang wajib direkam untuk simpanan tiruan, diturunkan dari jawaban terekam (data karangan).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { Gudang } from './format.mjs';
import { lengkapiWajib } from './rekam.mjs';
import { ruteWajib } from './wajib.mjs';

const j = (jalur, data, query = '', status = 200) => ({ metode: 'GET', jalur, query, status, data });
const ADMIN = '/api/v1/admin-sekolah';
const WAKA = '/api/v1/waka-kurikulum/perangkat-ajar';
const G = '/api/v1/guru';

test('admin: kedua daftar izin dan rincian tiap izin Menunggu saja', () => {
  const rute = ruteWajib('admin-sekolah', [
    j(`${ADMIN}/perizinan-siswa`, { data: [{ id: 'm1', status: 'Menunggu' }, { id: 'm2', status: 'Disetujui' }] }),
    j(`${ADMIN}/perizinan-pegawai`, { data: [{ id: 'p1', status: 'Menunggu' }] }, 'page=2'),
  ]);
  assert.deepEqual(rute, [
    `${ADMIN}/perizinan-siswa`, `${ADMIN}/perizinan-siswa/m1`, `${ADMIN}/perizinan-pegawai`, `${ADMIN}/perizinan-pegawai/p1`,
    `${ADMIN}/laporan/realisasi-mengajar`,
  ]);
  assert.deepEqual(ruteWajib('admin-sekolah', []), [
    `${ADMIN}/perizinan-siswa`, `${ADMIN}/perizinan-pegawai`, `${ADMIN}/laporan/realisasi-mengajar`,
  ]);
});

test('guru dan guru piket: daftar murid, id-list, pilihan tiap jam, riwayat, dan jurnal yang sudah ada', () => {
  const jawaban = [j(`${G}/jadwal-hari-ini`, {
    meta: { tanggal: '2026-12-16' },
    data: [{ id: 'j1', jadwal_ids: ['j1', 'j2'], jam: [{ jadwal_id: 'j1', jurnal_id: 'r1' }, { jadwal_id: 'j2' }] }],
  })];
  const rute = ruteWajib('guru', jawaban);
  for (const id of ['j1', 'j2']) {
    const q = `jadwal_pelajaran_id=${id}&tanggal=2026-12-16`;
    for (const r of ['absensi-mapel/roster', 'absensi-mapel/id-list', 'jurnal-harian/pilihan']) {
      assert.ok(rute.includes(`${G}/${r}?${q}`), `${r} ${id}`);
    }
  }
  for (const r of ['jadwal-hari-ini', 'absensi-mapel/status-kehadiran', 'jurnal-harian/history', 'jurnal-harian/r1',
    'jurnal-harian/pilihan?jurnal_id=r1']) assert.ok(rute.includes(`${G}/${r}`), r);
  assert.equal(rute.length, new Set(rute).size);
  assert.deepEqual(ruteWajib('guru-piket', jawaban), rute);
});

test('waka: rincian guru yang menunggu dengan semesternya, lalu berkas dan riwayat dokumen', () => {
  const rute = ruteWajib('waka-kurikulum', [
    j(`${WAKA}/guru`, { data: [
      { guru_id: 7, ringkasan_jenis: { atp: { menunggu_validasi: 1 } } },
      { guru_id: 8, ringkasan_jenis: { atp: { menunggu_validasi: 0 } } },
    ] }, 'semester_ajaran_id=s1'),
    j(`${WAKA}/ringkasan`, { data: { antrean_terbaru: [{ guru: { id: 9 }, dokumen_id: 'd9' }] } }, 'semester_ajaran_id=s1'),
    j(`${WAKA}/guru/7`, { data: { penugasan: [{ dokumen: [
      { id: 'd1', status: 'menunggu_validasi' }, { id: 'd2', status: 'belum_unggah' },
    ] }] } }, 'semester_ajaran_id=s1'),
  ]);
  assert.deepEqual(rute, [
    `${WAKA}/guru/7?semester_ajaran_id=s1`, `${WAKA}/guru/9?semester_ajaran_id=s1`,
    `${WAKA}/dokumen/d1/file`, `${WAKA}/dokumen/d1/riwayat`,
  ]);
});

test('peran tanpa simpanan tiruan tidak punya rute wajib', () => {
  assert.deepEqual(ruteWajib('kepala-sekolah', []), []);
});

test('perekam mengambil berputaran sampai turunan terekam dan melaporkan yang gagal', async () => {
  const isi = {
    [`${WAKA}/guru/7`]: { data: { penugasan: [{ dokumen: [{ id: 'd1', status: 'menunggu_validasi' }] }] } },
    [`${WAKA}/dokumen/d1/riwayat`]: { data: [] },
  };
  const diminta = [];
  const context = {
    request: {
      get: async (alamat) => {
        const u = new URL(alamat);
        diminta.push(u.pathname);
        const badan = isi[u.pathname];
        return {
          status: () => (badan ? 200 : 404),
          headers: () => ({ 'content-type': 'application/json' }),
          body: async () => Buffer.from(JSON.stringify(badan ?? { msg: 'tidak ada' })),
        };
      },
    },
  };
  const gudang = new Gudang();
  gudang.catat({
    url: `http://localhost:5135${WAKA}/guru?semester_ajaran_id=s1`, status: 200, tipe: 'application/json',
    isi: Buffer.from(JSON.stringify({ data: [{ guru_id: 7, ringkasan_jenis: { atp: { menunggu_validasi: 1 } } }] })),
  });
  const gagal = await lengkapiWajib({ context, gudang, peran: 'waka-kurikulum', otorisasi: 'Bearer x', log: () => {} });
  assert.deepEqual(diminta, [`${WAKA}/guru/7`, `${WAKA}/dokumen/d1/file`, `${WAKA}/dokumen/d1/riwayat`]);
  assert.deepEqual(gagal, [`${WAKA}/dokumen/d1/file`]);
  assert.equal(gudang.punya('GET', `${WAKA}/guru/7`, 'semester_ajaran_id=s1'), true);
});

test('guru BK: daftar perlu perhatian, lalu alasan, profil, dan riwayat tiap muridnya', () => {
  const BK = '/api/v1/guru-bk';
  const rute = ruteWajib('guru-bk', [
    { status: 200, jalur: `${BK}/perlu-perhatian`, query: 'limit=20&lingkup=saya&page=1', data: { data: { murid: [{ siswa_id: 'm1' }] } } },
  ]);
  for (const r of [
    `${BK}/konteks`, `${BK}/jadwal?lingkup=saya&status=terjadwal&tanggal_selesai=2026-12-16`,
    `${BK}/perlu-perhatian/m1`, `${BK}/pemetaan/siswa/m1`, `${BK}/riwayat/m1`,
  ]) assert.ok(rute.includes(r), r);
});

test('guru BK: saringan kelas dan alasan per lingkup, dan rincian tiap catatan di riwayat', () => {
  const BK = '/api/v1/guru-bk';
  const rute = ruteWajib('guru-bk', [
    { status: 200, jalur: `${BK}/konteks`, query: '', data: { data: { kelas: [{ id: 1 }] } } },
    { status: 200, jalur: `${BK}/referensi/kelas`, query: '', data: { data: [{ id: 1 }, { id: 5 }] } },
    { status: 200, jalur: `${BK}/riwayat/m1`, query: '', data: { data: { penanganan: [{ id: 'c1' }, { id: 'c1' }] } } },
  ]);
  for (const r of [
    `${BK}/perlu-perhatian?lingkup=saya&kelas_id=1&page=1&limit=20`,
    `${BK}/perlu-perhatian?lingkup=semua&kelas_id=5&alasan=TUGAS&page=1&limit=20`,
    `${BK}/perlu-perhatian?lingkup=semua&alasan=NILAI&page=1&limit=20`,
    `${BK}/jurnal/c1`,
  ]) assert.ok(rute.includes(r), r);
  assert.equal(rute.includes(`${BK}/perlu-perhatian?lingkup=saya&kelas_id=5&page=1&limit=20`), false);
  assert.equal(rute.filter((r) => r === `${BK}/jurnal/c1`).length, 1);
});

test('tab notifikasi guru dan realisasi mengajar admin', () => {
  const notif = [{ status: 200, jalur: '/api/v1/guru/notifikasi', query: 'limit=1', data: { data: [] } }];
  for (const tab of ['TASK', 'INFO']) {
    assert.ok(ruteWajib('waka-kurikulum', notif).includes(`/api/v1/guru/notifikasi?tab=${tab}&page=1&limit=20`), tab);
  }
  assert.equal(ruteWajib('kantin', []).some((r) => r.includes('notifikasi')), false);
  assert.ok(ruteWajib('admin-sekolah', []).includes('/api/v1/admin-sekolah/laporan/realisasi-mengajar'));
});

test('guru BK: gabungan saringan jurnal dan unduhan profil', () => {
  const BK = '/api/v1/guru-bk';
  const rute = ruteWajib('guru-bk', [
    { status: 200, jalur: `${BK}/perlu-perhatian`, query: 'limit=20&lingkup=saya&page=1', data: { data: { murid: [{ siswa_id: 'm1' }] } } },
  ]);
  for (const r of [
    `${BK}/jurnal?tanggal_mulai=2026-11-17&tanggal_selesai=2026-12-16&lingkup=semua&penulis=saya&status=dirujuk&page=1&limit=50`,
    `${BK}/jurnal?tanggal_mulai=2026-11-17&tanggal_selesai=2026-12-16&lingkup=saya&status=selesai&page=1&limit=50`,
    `${BK}/pemetaan/siswa/m1/export?include_riwayat=true&include_rahasia=false`,
    `${BK}/pemetaan/siswa/m1/export?include_riwayat=false&include_rahasia=true`,
  ]) assert.ok(rute.includes(r), r);
});

test('kepala sekolah: rincian dan riwayat tindak lanjut tiap murid, rentang mengikuti daftar', () => {
  const dasar = '/api/v1/kepala-sekolah/murid';
  const daftar = (query) => ({ status: 200, jalur: `${dasar}/perlu-perhatian`, query, data: { data: [{ siswa_id: 7 }] } });
  assert.deepEqual(ruteWajib('kepala-sekolah', [daftar('dari=2026-12-01&jenis=tinggi&sampai=2026-12-16')]), [
    `${dasar}/perlu-perhatian/7/rincian?dari=2026-12-01&sampai=2026-12-16`,
    `${dasar}/7/tindak-lanjut?limit=10&halaman=1`,
  ]);
  assert.equal(ruteWajib('kepala-sekolah', [daftar('jenis=tinggi')])[0], `${dasar}/perlu-perhatian/7/rincian`);
});

test('wali: rincian tugas diminta beserta anaknya', () => {
  const M = '/api/v1/mobile/wali-siswa';
  const rute = ruteWajib('wali', [
    j(`${M}/tugas-mapel-anak`, { data: [{ id: 't1' }] }, 'limit=20&siswa_id=a1'),
    j(`${M}/tugas-mapel-anak`, { data: [{ id: 't2' }] }, 'siswa_id=a2'),
  ]);
  assert.deepEqual(rute, [`${M}/tugas-mapel-anak/t1?siswa_id=a1`, `${M}/tugas-mapel-anak/t2?siswa_id=a2`]);
});
