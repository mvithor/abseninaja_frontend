// Jawaban tiruan diuji lewat aturan layar web sendiri (kirim, daftar per jam, jadwal hari ini), bukan hanya bentuknya.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tanganiTulis } from './index.js';
import { buatToko } from './tokoUji.js';
import { buatApiIsi } from '../../apps/guru-sekolah/isi-absensi/apiIsi.js';
import { kirimBaru, muatBlok, simpanUbah } from '../../apps/guru-sekolah/isi-absensi/kirimAbsensi.js';
import { entriKirim, muridRoster, petaStatus } from '../../apps/guru-sekolah/isi-absensi/aturanAbsensi.js';
import { badanKirim, badanUbah, isianAwal, uraiPilihan } from '../../apps/guru-sekolah/isi-absensi/aturanJurnal.js';
import { jamBlok } from '../../apps/guru-sekolah/isi-absensi/aturanJam.js';

const A = '/api/v1/guru/absensi-mapel';
const J = '/api/v1/guru/jurnal-harian';
const JADWAL = '/api/v1/guru/jadwal-hari-ini';
const TGL = '2027-01-04';
const peta = petaStatus([
  { id: 1, nama_status: 'Hadir' }, { id: 2, nama_status: 'Izin' }, { id: 3, nama_status: 'Sakit' },
  { id: 4, nama_status: 'Tanpa Keterangan' },
]);

const jam = (id, lebih = {}) => ({
  jadwal_id: id, jam_mulai: '07:00', jam_selesai: '07:45', absensi_sudah_diisi: false, jurnal_id: null,
  bisa_diisi: true, bisa_diisi_absensi: true, bisa_diisi_jurnal: true, ...lebih,
});

const toko = () => buatToko([
  [JADWAL, {
    meta: { tanggal: TGL },
    data: [{
      id: 'j1', jadwal_ids: ['j1', 'j2'], kelas: 'X A', mapel: 'Fisika', jam_mulai: '07:00', jam_selesai: '08:30',
      keadaan: 'dapat_diisi', absensi_sudah_diisi: false, jurnal_sudah_diisi: false, jurnal_id: null, jam: [jam('j1'), jam('j2')],
    }],
  }],
  [`${A}/roster`, {
    meta: { tanggal: TGL, kelas: 'X A', block_ids: ['j1', 'j2'] },
    data: [
      { siswa_id: 's1', nama: 'Murid Satu', status_kehadiran_id: null, catatan: null, is_locked: false },
      { siswa_id: 's2', nama: 'Murid Dua', status_kehadiran_id: 3, catatan: 'Surat', is_locked: true },
    ],
  }, `jadwal_pelajaran_id=j1&tanggal=${TGL}`],
  [`${J}/pilihan`, {
    meta: { maks_tp: 3 },
    data: { bab: [{ id: 'b1', nama: 'Gerak', tp: [{ id: 'tp1', kode: '1.1', rumusan: 'Menjelaskan gerak' }] }], kegiatan: [{ kode: 'diskusi', label: 'Diskusi' }] },
  }, `jadwal_pelajaran_id=j1&tanggal=${TGL}`],
  [`${J}/history`, { data: [], meta: { has_more: false } }],
  [`${J}/history`, { data: [], meta: {} }, 'semester=2'],
]);

/** Klien seperti axios: GET dari toko, tulis lewat simulasi, status 4xx dilempar. */
const klien = (t) => {
  const tulis = (metode) => async (jalur, badan) => {
    const r = tanganiTulis({ metode, jalur, query: '', badan, peran: 'guru', toko: t });
    assert.ok(r, `${metode} ${jalur} tidak disimulasikan`);
    if (r.status >= 400) throw Object.assign(new Error(r.data.message), { response: r });
    return r;
  };
  return {
    get: async (jalur, konfig) => ({ data: t.ambil(jalur, konfig?.params ? String(new URLSearchParams(konfig.params)) : '') }),
    post: tulis('POST'),
    put: tulis('PUT'),
  };
};

const isiPertama = async (t) => {
  const api = buatApiIsi(klien(t));
  const roster = await api.roster('j1', TGL);
  const murid = muridRoster(roster.data);
  const entri = entriKirim(murid, { s1: { label: 'H' } }, peta);
  const hasil = await kirimBaru({ api, jadwalId: 'j1', tanggal: TGL, entri, jamIds: ['j1', 'j2'], jadwalIds: ['j1', 'j2'] });
  return { api, hasil };
};

test('kirim absensi satu blok: daftar per jam dan jadwal hari ini mencerminkan isian', async () => {
  const t = toko();
  const { api, hasil } = await isiPertama(t);
  assert.deepEqual(hasil.jam, ['j1', 'j2']);
  const murid = await muatBlok({ api, jamIds: ['j1', 'j2'], tanggal: TGL });
  assert.deepEqual(murid.map((m) => [m.id, m.statusId, m.baris.length, m.terkunci]), [['s1', 1, 2, false], ['s2', 3, 2, true]]);
  const blok = t.ambil(JADWAL).data[0];
  assert.equal(blok.absensi_sudah_diisi, true);
  assert.equal(blok.keadaan, 'dapat_diisi');
  assert.deepEqual(jamBlok(blok).map((j) => [j.absensi, j.bisaAbsensi, j.bisaJurnal]), [[true, false, true], [true, false, true]]);
  assert.equal((await api.roster('j1', TGL)).data[0].status_kehadiran_id, 1);
});

test('ubah absensi tersimpan: nilai baru terbaca, baris terkunci tidak ditulis', async () => {
  const t = toko();
  const { api } = await isiPertama(t);
  const murid = await muatBlok({ api, jamIds: ['j1', 'j2'], tanggal: TGL });
  const r = await simpanUbah({ api, jamIds: ['j1', 'j2'], tanggal: TGL, murid, draf: { s1: { label: 'S', catatan: 'Pulang' } }, peta });
  assert.equal(r.jenis, 'tersimpan');
  const kini = await muatBlok({ api, jamIds: ['j1', 'j2'], tanggal: TGL });
  assert.deepEqual([kini[0].statusId, kini[0].catatan, kini[0].berbedaAntarJam], [3, 'Pulang', false]);
  const terkunci = tanganiTulis({
    metode: 'PUT', jalur: `${A}/update`, badan: { entries: [{ absensi_mapel_id: kini[1].baris[0].id, status_kehadiran_id: 1 }] },
    peran: 'guru', toko: t,
  });
  assert.equal(terkunci.data.results[0].status, 'locked');
});

test('kirim dan ubah jurnal: jadwal selesai, rincian dan riwayat mencerminkan isian', async () => {
  const t = toko();
  const { api } = await isiPertama(t);
  const pilihan = uraiPilihan(await api.pilihan({ jadwal_pelajaran_id: 'j1', tanggal: TGL }));
  const draf = { materi: 'Gerak lurus', catatan: '', tp: ['tp1'], kegiatan: ['diskusi'], lainnya: '' };
  const r = await api.kirimJurnal({
    jadwal_pelajaran_id: 'j1', apply_block: true, tanggal: TGL, ...badanKirim(pilihan, draf), jadwal_ids: ['j1', 'j2'],
  });
  assert.equal(r.data.length, 2);
  const blok = t.ambil(JADWAL).data[0];
  assert.deepEqual([blok.keadaan, blok.jurnal_sudah_diisi, blok.jurnal_id], ['selesai', true, r.data[0].id]);
  assert.ok(jamBlok(blok).every((j) => j.jurnalId && !j.bisaJurnal));

  const rinci = await api.jurnal(r.data[0].id);
  assert.deepEqual(isianAwal(rinci), { materi: 'Gerak lurus', catatan: '', tp: ['tp1'], kegiatan: ['diskusi'], lainnya: '' });
  assert.equal(uraiPilihan(await api.pilihan({ jurnal_id: rinci.id })).bab.length, 1);
  assert.equal((await api.riwayat({})).data[0].materi, 'Gerak lurus');
  assert.equal((await api.riwayat({ semester: '2' })).data.length, 0);

  await api.ubahJurnal(rinci.id, badanUbah(pilihan, isianAwal(rinci), { ...isianAwal(rinci), materi: 'Gerak jatuh bebas', tp: [] }));
  const sesudah = await api.jurnal(r.data[1].id);
  assert.deepEqual([sesudah.materi, sesudah.pilihan.tp, sesudah.pilihan.kegiatan], ['Gerak jatuh bebas', [], ['diskusi']]);
  assert.equal((await api.riwayat({})).data[0].materi, 'Gerak jatuh bebas');

  await assert.rejects(api.kirimJurnal({ jadwal_pelajaran_id: 'j1', apply_block: true, tanggal: TGL, materi: 'x' }), /sudah diisi/);
});

test('satu jam saja: jam lain tetap kosong dan daftar muridnya tersedia', async () => {
  const t = toko();
  const r = tanganiTulis({
    metode: 'POST', jalur: `${A}/submit`, peran: 'guru-piket', toko: t,
    badan: { jadwal_pelajaran_id: 'j1', tanggal: TGL, apply_block: false, entries: [{ siswa_id: 's1', status_kehadiran_id: 4 }] },
  });
  assert.deepEqual(r.data.applied_to, ['j1']);
  assert.deepEqual(t.ambil(JADWAL).data[0].jam.map((j) => j.absensi_sudah_diisi), [true, false]);
  assert.equal(t.ambil(`${A}/roster`, `jadwal_pelajaran_id=j2&tanggal=${TGL}`).data[0].status_kehadiran_id, null);
  const murid = await muatBlok({ api: buatApiIsi(klien(t)), jamIds: ['j1', 'j2'], tanggal: TGL });
  assert.deepEqual(murid[0].baris.map((b) => b.jam), ['j1']);
});

test('data tak terekam atau peran lain tidak disimulasikan', () => {
  const t = toko();
  const kirim = (jalur, badan, peran = 'guru', metode = 'POST') => tanganiTulis({ metode, jalur, badan, peran, toko: t });
  const badan = { jadwal_pelajaran_id: 'jx', tanggal: TGL, apply_block: true, entries: [{ siswa_id: 's1', status_kehadiran_id: 1 }] };
  assert.equal(kirim(`${A}/submit`, badan), null);
  assert.equal(kirim(`${A}/submit`, { ...badan, jadwal_pelajaran_id: 'j1' }, 'wali'), null);
  assert.equal(kirim(`${J}/submit`, { jadwal_pelajaran_id: 'jx', tanggal: TGL, materi: 'x' }), null);
  assert.equal(kirim(`${J}/tidak-ada`, { materi: 'x' }, 'guru', 'PUT'), null);
  assert.equal(kirim(`${A}/update`, { entries: [{ absensi_mapel_id: 'x' }] }, 'guru', 'PUT'), null);
  assert.equal(t.ambil(JADWAL).data[0].absensi_sudah_diisi, false);
});

test('blok baru selesai bila semua jam yang diisi sudah lengkap', () => {
  const isiJam = (t, id) => {
    const badan = { jadwal_pelajaran_id: id, tanggal: TGL, apply_block: false };
    tanganiTulis({ metode: 'POST', jalur: `${A}/submit`, peran: 'guru', toko: t, badan: { ...badan, entries: [{ siswa_id: 's1', status_kehadiran_id: 1 }] } });
    tanganiTulis({ metode: 'POST', jalur: `${J}/submit`, peran: 'guru', toko: t, badan: { ...badan, materi: 'Gerak' } });
    return t.ambil(JADWAL).data[0].keadaan;
  };
  const t = toko();
  assert.equal(isiJam(t, 'j1'), 'dapat_diisi');
  assert.equal(isiJam(t, 'j2'), 'selesai');

  // Jam bukan KBM tidak pernah diisi, jadi tidak menahan bloknya.
  const u = toko();
  const jadwal = u.ambil(JADWAL);
  jadwal.data[0].jam[1] = jam('j2', { bisa_diisi: false, bisa_diisi_absensi: false, bisa_diisi_jurnal: false });
  u.ganti(JADWAL, '', jadwal);
  assert.equal(isiJam(u, 'j1'), 'selesai');
});

test('daftar murid tanggal lain tidak dianggap milik jam yang masih kosong', () => {
  const t = toko();
  const lama = { meta: { tanggal: '2027-01-03' }, data: [] };
  t.ganti(`${A}/roster`, 'jadwal_pelajaran_id=j2&tanggal=2027-01-03', lama);
  tanganiTulis({
    metode: 'POST', jalur: `${A}/submit`, peran: 'guru', toko: t,
    badan: { jadwal_pelajaran_id: 'j1', tanggal: TGL, apply_block: false, entries: [{ siswa_id: 's1', status_kehadiran_id: 4 }] },
  });
  assert.equal(t.ambil(`${A}/roster`, `jadwal_pelajaran_id=j2&tanggal=${TGL}`).data.length, 2);
});
