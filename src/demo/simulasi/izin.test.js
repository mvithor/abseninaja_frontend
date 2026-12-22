import test from 'node:test';
import assert from 'node:assert/strict';
import { tanganiTulis } from './index.js';
import { PENYETUJU } from './izin.js';
import { buatToko } from './tokoUji.js';
import { kirimKeputusan } from '../../apps/admin-sekolah/dasbor/sumber/izin.js';

const MURID = '/api/v1/admin-sekolah/perizinan-siswa';
const PEGAWAI = '/api/v1/admin-sekolah/perizinan-pegawai';
const WALI = '/api/v1/wali/anak/a1/perizinan';

const toko = () => buatToko([
  [MURID, { data: [
    { id: 'm1', nama_siswa: 'Murid Contoh', status: 'Menunggu', disetujui_oleh: '-', tanggal_izin: '01-01-2027 s.d 01-01-2027', jenis_izin: 'Sakit' },
    { id: 'm2', nama_siswa: 'Murid Lain', status: 'Menunggu', disetujui_oleh: '-' },
  ], meta: { semester_aktif: { id: 1 } } }],
  [`${MURID}/m1`, { data: { status: 'Menunggu', catatan_admin: '-', disetujui_oleh: '-' } }],
  [PEGAWAI, { data: [{ id: 'p1', nama_pegawai: 'Guru Contoh', status: 'Menunggu', disetujui_oleh: '-', catatan_admin: '-' }] }],
  [`${PEGAWAI}/p1`, { data: { id: 'p1', status: 'Menunggu', catatan_admin: '', disetujui_oleh: null, updatedAt: '2027-01-01T00:00:00.000Z' } }],
  [WALI, { data: [{ id: 'm1', status: 'Menunggu' }] }],
  [`${WALI}/m1`, { data: { id: 'm1', status: 'Menunggu', catatan_admin: '' } }],
]);

const putus = (t, jalur, badan, peran = 'admin-sekolah') => tanganiTulis({ metode: 'put', jalur, query: '', badan, peran, toko: t });

test('setuju izin murid: daftar, rincian, dan portal wali ikut berubah', () => {
  const t = toko();
  const r = putus(t, `${MURID}/m1`, { status: 'Disetujui', catatan_admin: 'Lekas sembuh', status_sebelumnya: 'Menunggu' });
  assert.equal(r.status, 200);
  assert.equal(r.data.data.id, 'm1');
  assert.equal(r.data.data.status, 'Disetujui');
  const [m1, m2] = t.ambil(MURID).data;
  assert.deepEqual([m1.status, m1.disetujui_oleh, 'catatan_admin' in m1], ['Disetujui', PENYETUJU, false]);
  assert.equal(m2.status, 'Menunggu');
  assert.equal(t.ambil(MURID).meta.semester_aktif.id, 1);
  assert.equal(t.ambil(`${MURID}/m1`).data.catatan_admin, 'Lekas sembuh');
  assert.equal(t.ambil(WALI).data[0].status, 'Disetujui');
  assert.equal(t.ambil(`${WALI}/m1`).data.catatan_admin, 'Lekas sembuh');
});

test('tolak izin pegawai: rincian memakai bentuk pegawai, tanpa jejak absensi', () => {
  const t = toko();
  const r = putus(t, `${PEGAWAI}/p1`, { status: 'Ditolak', catatan_admin: 'Tanggal tidak sesuai' });
  assert.equal(r.data.data.materialize_stats, null);
  assert.deepEqual(
    [t.ambil(PEGAWAI).data[0].status, t.ambil(PEGAWAI).data[0].catatan_admin, t.ambil(`${PEGAWAI}/p1`).data.disetujui_oleh],
    ['Ditolak', 'Tanggal tidak sesuai', null],
  );
});

test('keputusan kedua ditolak 409 bila status sudah berubah', () => {
  const t = toko();
  putus(t, `${MURID}/m1`, { status: 'Disetujui', status_sebelumnya: 'Menunggu' });
  const r = putus(t, `${MURID}/m1`, { status: 'Ditolak', status_sebelumnya: 'Menunggu' });
  assert.equal(r.status, 409);
  assert.equal(r.data.kode, 'SUDAH_DIPUTUSKAN');
  assert.equal(r.data.status_sekarang, 'Disetujui');
  assert.equal(t.ambil(MURID).data[0].status, 'Disetujui');
});

test('izin tak terekam, peran lain, dan jalur lain tidak disimulasikan', () => {
  const t = toko();
  assert.equal(putus(t, `${MURID}/tidak-ada`, { status: 'Disetujui' }), null);
  assert.equal(putus(t, `${MURID}/m1`, { status: 'Disetujui' }, 'guru'), null);
  assert.equal(putus(t, `${MURID}/m1/lampiran`, { status: 'Disetujui' }), null);
  assert.equal(t.ambil(MURID).data[0].status, 'Menunggu');
});

test('rangkaian keputusan dasbor web menerima jawaban tiruan', async () => {
  const t = toko();
  const klien = {
    get: async (jalur) => ({ data: t.ambil(jalur) }),
    put: async (jalur, badan) => ({ data: putus(t, jalur, badan).data }),
  };
  const hasil = await kirimKeputusan(klien, { jenis: 'pegawai', id: 'p1' }, 'Disetujui', '');
  assert.equal(hasil.data.status, 'Disetujui');
  assert.equal(hasil.urungkan, null);
});
