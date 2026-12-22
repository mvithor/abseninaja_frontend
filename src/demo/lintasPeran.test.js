// Satu peramban berganti peran: perubahan simpanan tiruan terbaca di peran lain, walau rekaman tiap peran terpisah.
// Data karangan.
import test from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { buatAdapter } from './adapter.js';
import { tanganiTulis } from './simulasi/index.js';

const WAKA = '/api/v1/waka-kurikulum/perangkat-ajar';
const GURU = '/api/v1/guru/perangkat-ajar';
const KEPSEK = '/api/v1/kepala-sekolah/perangkat-ajar/ringkasan';
const IZIN = '/api/v1/admin-sekolah/perizinan-siswa';
const WALI = '/api/v1/wali/anak/a1/perizinan';
const SEM = 'semester_ajaran_id=s1';

const get = (jalur, data, query = '') => ({ metode: 'GET', jalur, query, status: 200, data });
const penugasan = () => [{ dokumen: [{ id: 'd1', status: 'menunggu_validasi', jenis: { kode: 'atp', label: 'ATP' } }] }];
const ringkasan = () => ({ data: { ringkasan: { menunggu_validasi: 1, disetujui: 0 } } });

const REKAMAN = {
  'admin-sekolah': [
    get(IZIN, { data: [{ id: 'm1', status: 'Menunggu', disetujui_oleh: '-' }] }),
    get(`${IZIN}/m1`, { data: { id: 'm1', status: 'Menunggu', catatan_admin: '-' } }),
  ],
  wali: [get(WALI, { data: [{ id: 'm1', status: 'Menunggu' }] }), get(`${WALI}/m1`, { data: { id: 'm1', status: 'Menunggu' } })],
  'waka-kurikulum': [get(`${WAKA}/guru/7`, { data: { penugasan: penugasan() } }, SEM)],
  guru: [get(GURU, { data: { penugasan: penugasan() } }, SEM)],
  'kepala-sekolah': [get(KEPSEK, ringkasan(), SEM)],
};

const sumber = {
  daftarPeran: () => Object.keys(REKAMAN),
  muat: async (peran) => ({
    login: { email: `${peran}@contoh.sch.id`, badan: { accessToken: 'TOKEN-DIHAPUS' }, klaim: { role: peran } },
    jawaban: structuredClone(REKAMAN[peran]),
  }),
  muatBerkas: async () => null,
};

/** Satu muat halaman; `sebagai(peran)` masuk dan memberi klien bertoken peran itu. */
function muatHalaman() {
  const adapter = buatAdapter({ sumber, tanganiTulis, jeda: 0 });
  return async (peran) => {
    const klien = axios.create({ adapter });
    const { data } = await klien.post('/api/v1/login', { email: `${peran}@contoh.sch.id`, password: 'demo' });
    klien.defaults.headers.common.Authorization = `Bearer ${data.accessToken}`;
    return klien;
  };
}

const ambil = async (klien, jalur) => (await klien.get(jalur)).data.data;
const setujuiIzin = (admin) => admin.put(`${IZIN}/m1`, { status: 'Disetujui', catatan_admin: 'Lekas sembuh' });
const validasi = (waka) => waka.post(`${WAKA}/dokumen/d1/validasi`, { keputusan: 'disetujui' });

test('admin menyetujui izin, wali yang dibuka sesudahnya melihatnya; muat ulang mengembalikan', async () => {
  const sebagai = muatHalaman();
  await setujuiIzin(await sebagai('admin-sekolah'));
  const wali = await sebagai('wali');
  assert.equal((await ambil(wali, WALI))[0].status, 'Disetujui');
  assert.equal((await ambil(wali, `${WALI}/m1`)).catatan_admin, 'Lekas sembuh');
  const lagi = muatHalaman();
  assert.equal((await ambil(await lagi('wali'), WALI))[0].status, 'Menunggu');
});

test('peran yang sudah dimuat sebelum keputusan juga berubah', async () => {
  const sebagai = muatHalaman();
  const wali = await sebagai('wali');
  assert.equal((await ambil(wali, WALI))[0].status, 'Menunggu');
  await setujuiIzin(await sebagai('admin-sekolah'));
  assert.equal((await ambil(wali, WALI))[0].status, 'Disetujui');
});

test('waka memvalidasi, guru dan kepala sekolah melihatnya', async () => {
  const sebagai = muatHalaman();
  const kepsek = await sebagai('kepala-sekolah');
  await validasi(await sebagai('waka-kurikulum'));
  const guru = await sebagai('guru');
  assert.equal((await ambil(guru, `${GURU}?${SEM}`)).penugasan[0].dokumen[0].status, 'disetujui');
  assert.deepEqual((await ambil(kepsek, `${KEPSEK}?${SEM}`)).ringkasan, { menunggu_validasi: 0, disetujui: 1 });
});

test('tulisan yang ditolak tidak diteruskan', async () => {
  const sebagai = muatHalaman();
  const waka = await sebagai('waka-kurikulum');
  await assert.rejects(waka.post(`${WAKA}/dokumen/d1/validasi`, { keputusan: 'perlu_revisi', catatan: 'x' }), (g) => g.response.status === 422);
  assert.equal((await ambil(await sebagai('guru'), `${GURU}?${SEM}`)).penugasan[0].dokumen[0].status, 'menunggu_validasi');
});

test('tandai dibaca ditolak dan diumumkan; tulisan lain yang ditolak tidak', async () => {
  const pesan = [];
  const adapter = buatAdapter({ sumber, tanganiTulis, jeda: 0, umumkan: (teks) => pesan.push(teks) });
  const klien = axios.create({ adapter });
  await klien.post('/api/v1/login', { email: 'wali@contoh.sch.id', password: 'demo' });
  const ditolak = (g) => g.response.status === 422 && g.response.data.msg === 'Mode demo: tidak disimpan';
  await assert.rejects(klien.post('/api/v1/mobile/wali-siswa/notifikasi/read-all'), ditolak);
  await assert.rejects(klien.patch('/api/v1/mobile/wali-siswa/notifikasi/n1/read'), ditolak);
  await assert.rejects(klien.put('/api/v1/mobile/wali-siswa/akun/update', {}), ditolak);
  assert.deepEqual(pesan, ['Mode demo: tidak disimpan', 'Mode demo: tidak disimpan']);
});
