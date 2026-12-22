import test from 'node:test';
import assert from 'node:assert/strict';
import { tanganiTulis } from './index.js';
import { buatToko } from './tokoUji.js';

const WAKA = '/api/v1/waka-kurikulum/perangkat-ajar';
const GURU = '/api/v1/guru/perangkat-ajar';
const SEM = 'semester_ajaran_id=s1';

const ringkas = (menunggu) => ({ total: 2, disetujui: 0, menunggu_validasi: menunggu, perlu_revisi: 0, belum_unggah: 2 - menunggu, terlambat: 0 });
const dok = (id, kode, status) => ({ id, jenis: { kode, label: kode.toUpperCase() }, status, versi_terakhir: 2, feedback_terakhir: null });
const penugasan = () => [{ id: 1, dokumen: [dok('d1', 'atp', 'menunggu_validasi'), dok('d2', 'kktp', 'belum_unggah')] }];
const guru = { guru_id: 7, ringkasan_jenis: { atp: { total: 1, disetujui: 0, menunggu_validasi: 1 } }, kelengkapan_persen: 50 };
const ringkasan = () => ({ data: {
  ringkasan: ringkas(1),
  per_jenis: [{ jenis: { kode: 'atp' }, ringkasan: ringkas(1) }],
  antrean_terbaru: [{ dokumen_id: 'd1' }, { dokumen_id: 'd9' }],
} });

const toko = () => buatToko([
  [`${WAKA}/guru/7`, { data: { guru: { id: 7 }, ringkasan: ringkas(1), penugasan: penugasan() } }, SEM],
  [`${WAKA}/guru`, { data: [guru], meta: { total: 1 } }, SEM],
  [`${WAKA}/guru`, { data: [guru], meta: { total: 1 } }, `${SEM}&status=menunggu_validasi`],
  [`${WAKA}/guru`, { data: [guru], meta: { total: 1 } }, 'semester_ajaran_id=lama'],
  [`${WAKA}/ringkasan`, ringkasan(), SEM],
  ['/api/v1/kepala-sekolah/perangkat-ajar/ringkasan', ringkasan()],
  [`${WAKA}/dokumen/d1/riwayat`, { data: [{ versi: 1, keputusan: { status: 'perlu_revisi' } }, { versi: 2, keputusan: null }] }],
  [GURU, { data: { penugasan: penugasan() } }, SEM],
]);

const validasi = (t, badan, id = 'd1', peran = 'waka-kurikulum') => tanganiTulis({
  metode: 'POST', jalur: `${WAKA}/dokumen/${id}/validasi`, badan, peran, toko: t,
});
const status = (isi, id = 'd1') => isi.data.penugasan[0].dokumen.find((d) => d.id === id);

test('setuju: rincian, daftar guru, ringkasan, riwayat, dan portal guru ikut berubah', () => {
  const t = toko();
  const r = validasi(t, { keputusan: 'disetujui', catatan: null });
  assert.deepEqual([r.status, r.data.msg], [200, 'ATP berhasil disetujui']);
  const detail = t.ambil(`${WAKA}/guru/7`, SEM);
  assert.equal(status(detail).status, 'disetujui');
  assert.equal(status(detail, 'd2').status, 'belum_unggah');
  assert.deepEqual([detail.data.ringkasan.menunggu_validasi, detail.data.ringkasan.disetujui], [0, 1]);
  assert.equal(t.ambil(`${WAKA}/guru`, SEM).data[0].ringkasan_jenis.atp.disetujui, 1);
  assert.deepEqual(t.ambil(`${WAKA}/guru`, `${SEM}&status=menunggu_validasi`), { data: [], meta: { total: 0 } });
  assert.equal(t.ambil(`${WAKA}/guru`, 'semester_ajaran_id=lama').data[0].ringkasan_jenis.atp.menunggu_validasi, 1);
  for (const isi of [t.ambil(`${WAKA}/ringkasan`, SEM), t.ambil('/api/v1/kepala-sekolah/perangkat-ajar/ringkasan')]) {
    assert.equal(isi.data.ringkasan.disetujui, 1);
    assert.equal(isi.data.per_jenis[0].ringkasan.menunggu_validasi, 0);
    assert.deepEqual(isi.data.antrean_terbaru, [{ dokumen_id: 'd9' }]);
  }
  const riwayat = t.ambil(`${WAKA}/dokumen/d1/riwayat`).data;
  assert.deepEqual(riwayat.map((v) => v.keputusan.status), ['perlu_revisi', 'disetujui']);
  assert.equal(status(t.ambil(GURU, SEM)).status, 'disetujui');
});

test('minta revisi membawa catatan ke guru; catatan pendek ditolak tanpa mengubah apa pun', () => {
  const t = toko();
  assert.equal(validasi(t, { keputusan: 'perlu_revisi', catatan: 'pendek' }).status, 422);
  assert.equal(status(t.ambil(GURU, SEM)).status, 'menunggu_validasi');
  const r = validasi(t, { keputusan: 'perlu_revisi', catatan: 'Tujuan belum diturunkan dari capaian.' });
  assert.equal(r.status, 200);
  assert.equal(status(t.ambil(GURU, SEM)).feedback_terakhir.catatan, 'Tujuan belum diturunkan dari capaian.');
  assert.equal(status(t.ambil(`${WAKA}/guru/7`, SEM)).status, 'perlu_revisi');
});

test('dokumen yang sudah diputuskan 409; tak terekam atau peran lain tidak disimulasikan', () => {
  const t = toko();
  validasi(t, { keputusan: 'disetujui' });
  assert.equal(validasi(t, { keputusan: 'disetujui' }).status, 409);
  assert.equal(t.ambil(`${WAKA}/guru/7`, SEM).data.ringkasan.disetujui, 1);
  assert.equal(validasi(t, { keputusan: 'disetujui' }, 'tidak-ada'), null);
  assert.equal(validasi(toko(), { keputusan: 'disetujui' }, 'd1', 'guru'), null);
});
