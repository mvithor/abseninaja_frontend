// Adapter dan simpanan tiruan bersama-sama, lewat klien axios dan aturan kirim milik layar web. Data karangan.
import test from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { buatAdapter, PESAN_TIDAK_DISIMPAN } from './adapter.js';
import { tanganiTulis } from './simulasi/index.js';
import { buatApiIsi } from '../apps/guru-sekolah/isi-absensi/apiIsi.js';
import { kirimBaru, muatBlok } from '../apps/guru-sekolah/isi-absensi/kirimAbsensi.js';
import { entriKirim, muridRoster, petaStatus } from '../apps/guru-sekolah/isi-absensi/aturanAbsensi.js';
import { jalurIzin, kirimKeputusan } from '../apps/admin-sekolah/dasbor/sumber/izin.js';

const TGL = '2026-12-16';
const ABSENSI = '/api/v1/guru/absensi-mapel';
const JADWAL = '/api/v1/guru/jadwal-hari-ini';
const JURNAL = '/api/v1/guru/jurnal-harian';
const WAKA = '/api/v1/waka-kurikulum/perangkat-ajar';

const get = (jalur, data, query = '') => ({ metode: 'GET', jalur, query, status: 200, data });
const jam = (id) => ({
  jadwal_id: id, jam_mulai: '07:00', jam_selesai: '07:45', absensi_sudah_diisi: false, jurnal_id: null,
  bisa_diisi: true, bisa_diisi_absensi: true, bisa_diisi_jurnal: true,
});

const REKAMAN = {
  guru: [
    get(JADWAL, {
      meta: { tanggal: TGL },
      data: [{
        id: 'j1', jadwal_ids: ['j1', 'j2'], kelas: 'X A', mapel: 'Fisika', jam_mulai: '07:00', jam_selesai: '08:30',
        keadaan: 'dapat_diisi', absensi_sudah_diisi: false, jurnal_sudah_diisi: false, jurnal_id: null, jam: [jam('j1'), jam('j2')],
      }],
    }),
    get(`${ABSENSI}/roster`, {
      meta: { tanggal: TGL, kelas: 'X A', block_ids: ['j1', 'j2'] },
      data: [{ siswa_id: 's1', nama: 'Murid Satu', status_kehadiran_id: null, catatan: null, is_locked: false }],
    }, `jadwal_pelajaran_id=j1&tanggal=${TGL}`),
    get(`${JURNAL}/history`, { data: [], meta: {} }),
  ],
  'admin-sekolah': [
    get('/api/v1/admin-sekolah/perizinan-siswa', { data: [{ id: 'm1', status: 'Menunggu', disetujui_oleh: '-' }] }),
    get('/api/v1/admin-sekolah/perizinan-siswa/m1', { data: { id: 'm1', status: 'Menunggu', catatan_admin: '-' } }),
  ],
  'waka-kurikulum': [
    get(`${WAKA}/guru/7`, { data: { penugasan: [{ dokumen: [
      { id: 'd1', status: 'menunggu_validasi', jenis: { kode: 'atp', label: 'ATP' } },
    ] }] } }, 'semester_ajaran_id=s1'),
  ],
};

const sumber = {
  daftarPeran: () => Object.keys(REKAMAN),
  muat: async (peran) => ({
    login: { email: `${peran}@contoh.sch.id`, badan: { accessToken: 'TOKEN-DIHAPUS' }, klaim: { role: peran } },
    jawaban: structuredClone(REKAMAN[peran]),
  }),
  muatBerkas: async () => null,
};

/** Satu muat halaman: simpanan memori baru, klien masuk sebagai `peran`. */
async function masuk(peran, adapter = buatAdapter({ sumber, tanganiTulis, jeda: 0 })) {
  const klien = axios.create({ adapter });
  const r = await klien.post('/api/v1/login', { email: `${peran}@contoh.sch.id`, password: 'x' });
  klien.defaults.headers.common.Authorization = `Bearer ${r.data.accessToken}`;
  return { klien, adapter };
}

test('guru: isian tersimpan terbaca lagi lewat GET adapter, termasuk yang belum pernah direkam', async () => {
  const { klien } = await masuk('guru');
  const api = buatApiIsi(klien);
  const roster = await api.roster('j1', TGL);
  const entri = entriKirim(muridRoster(roster.data), { s1: { label: 'H' } }, petaStatus([{ id: 1, nama_status: 'Hadir' }]));
  await kirimBaru({ api, jadwalId: 'j1', tanggal: TGL, entri, jamIds: ['j1', 'j2'], jadwalIds: ['j1', 'j2'] });
  // `id-list` tidak ada di rekaman; dibuat simpanan tiruan.
  const murid = await muatBlok({ api, jamIds: ['j1', 'j2'], tanggal: TGL });
  assert.deepEqual([murid[0].statusId, murid[0].baris.length], [1, 2]);

  const r = await api.kirimJurnal({ jadwal_pelajaran_id: 'j1', apply_block: true, tanggal: TGL, materi: 'Gerak lurus' });
  assert.equal((await api.jurnal(r.data[0].id)).materi, 'Gerak lurus');
  assert.equal((await api.riwayat({})).data[0].materi, 'Gerak lurus');
  assert.equal((await klien.get(JADWAL)).data.data[0].keadaan, 'selesai');

  await assert.rejects(
    api.kirimJurnal({ jadwal_pelajaran_id: 'j1', apply_block: true, tanggal: TGL, materi: 'x' }),
    (galat) => galat.response.status === 409,
  );
  // Muat ulang halaman: data terekam kembali.
  const { klien: baru } = await masuk('guru');
  assert.equal((await baru.get(JADWAL)).data.data[0].absensi_sudah_diisi, false);
});

test('admin sekolah: keputusan lewat rangkaian dasbor, dan keputusan kedua sampai sebagai 409', async () => {
  const { klien } = await masuk('admin-sekolah');
  const butir = { jenis: 'murid', id: 'm1' };
  const hasil = await kirimKeputusan(klien, butir, 'Disetujui', '');
  assert.equal(hasil.data.status, 'Disetujui');
  assert.equal((await klien.get('/api/v1/admin-sekolah/perizinan-siswa')).data.data[0].status, 'Disetujui');
  await assert.rejects(
    klien.put(jalurIzin('murid', 'm1'), { status: 'Ditolak', status_sebelumnya: 'Menunggu' }),
    (galat) => galat.response.status === 409 && galat.response.data.kode === 'SUDAH_DIPUTUSKAN',
  );
  await assert.rejects(kirimKeputusan(klien, butir, 'Ditolak', 'x'), /sudah diputuskan/);
});

test('waka: validasi tercermin pada rincian guru; tulisan lain ditolak tidak disimpan', async () => {
  const { klien } = await masuk('waka-kurikulum');
  await klien.post(`${WAKA}/dokumen/d1/validasi`, { keputusan: 'disetujui', catatan: null });
  const rinci = await klien.get(`${WAKA}/guru/7`, { params: { semester_ajaran_id: 's1' } });
  assert.equal(rinci.data.data.penugasan[0].dokumen[0].status, 'disetujui');
  await assert.rejects(
    klien.post(`${WAKA}/deadline`, { jenis: 'atp' }),
    (galat) => galat.response.status === 422 && galat.response.data.msg === PESAN_TIDAK_DISIMPAN,
  );
});
