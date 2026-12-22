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
  ]);
  assert.deepEqual(ruteWajib('admin-sekolah', []), [`${ADMIN}/perizinan-siswa`, `${ADMIN}/perizinan-pegawai`]);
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
