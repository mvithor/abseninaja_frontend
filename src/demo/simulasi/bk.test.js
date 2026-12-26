// Simpanan tiruan Guru BK. Data karangan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tanganiTulis } from './index.js';
import { PILIHAN_BK } from './bk.js';
import { buatToko } from './tokoUji.js';
import { STATUS_JADWAL } from '../../components/jadwal-bk/jadwalConfig.js';
import { JENIS_LAYANAN, KATEGORI_MASALAH, STATUS_PENANGANAN_OPTIONS } from '../../components/jurnal-bk/jurnalConfig.js';

const BK = '/api/v1/guru-bk';
const BULAN = 'limit=10&lingkup=saya&page=1&tanggal_mulai=2026-12-01&tanggal_selesai=2026-12-16';
const TERBUKA = 'limit=5&lingkup=saya&sort=tindak_lanjut&status=tindak_lanjut';
const RIWAYAT_DAFTAR = 'ada_riwayat=1&limit=10&lingkup=saya&page=1';
const PEKAN = 'lingkup=saya&tanggal_mulai=2026-12-14&tanggal_selesai=2026-12-20';
const M1 = '11111111-1111-4111-8111-111111111111';
const M2 = '22222222-2222-4222-8222-222222222222';
const SESI = '33333333-3333-4333-8333-333333333333';

const kelas = { id: 1, nama: 'VII A' };
const murid1 = { id: M1, nama: 'Murid Satu', nis: '001', kelas };
const murid2 = { id: M2, nama: 'Murid Dua', nis: '002', kelas };
const catatanLama = {
  id: 'lama', tanggal: '2026-12-10', jam_mulai: '09:00', siswa: [murid1], judul: 'Catatan lama',
  status: { kode: 'selesai', label: 'Selesai' }, kategori: { kode: 'belajar', label: 'Belajar' },
};
const sesiLama = {
  id: SESI, tanggal: '2026-12-16', jam_mulai: '09:00', jam_selesai: '09:30', siswa: [murid1], bisa_ubah: true,
  status: { kode: 'terjadwal', label: 'Terjadwal' },
};

const toko = () => buatToko([
  [`${BK}/konteks`, { data: { id: 'bk1', is_koordinator: true, pegawai: { nama: 'Guru BK Contoh' } } }],
  [`${BK}/pemetaan/siswa/${M2}`, { data: { ...murid2, jenis_kelamin: 'P' } }],
  [`${BK}/jurnal`, { data: [catatanLama], meta: {
    total: 1, page: 1, limit: 10, ringkasan: { jumlah_penanganan: 1, jumlah_siswa: 1, tindak_lanjut: 0 },
  } }, BULAN],
  [`${BK}/jurnal`, { data: [], meta: { total: 0, page: 1, limit: 5 } }, TERBUKA],
  [`${BK}/riwayat`, { data: [{
    siswa: murid1, jumlah_penanganan: 1, tindak_lanjut_terbuka: 0, terakhir: { tanggal: '2026-12-10' },
  }], meta: { total: 1, page: 1, limit: 10 } }, RIWAYAT_DAFTAR],
  [`${BK}/riwayat/${M1}`, { data: {
    siswa: murid1,
    ringkasan: { total: 1, per_kategori: [{ kode: 'belajar', label: 'Belajar', jumlah: 1 }], per_status: [] },
    penanganan: [catatanLama],
  } }],
  [`${BK}/jadwal`, { data: [sesiLama], meta: { total: 1 } }, PEKAN],
  [`${BK}/jadwal/${SESI}`, { data: sesiLama }],
]);

const isian = (lain = {}) => ({
  tanggal: '2026-12-16', jam_mulai: '10:30', jam_selesai: null, siswa_ids: [M1], jenis_layanan: 'konseling_individu',
  kategori: 'kehadiran', judul: 'Sering terlambat', uraian: 'Uraian', status: 'tindak_lanjut',
  tindak_lanjut: { rencana: 'Pantau dua pekan', tanggal: '2026-12-23' }, rahasia: false, ...lain,
});
const jadwal = (lain = {}) => ({
  tanggal: '2026-12-22', jam_mulai: '09:00', jam_selesai: '09:45', siswa_ids: [M1], jenis_layanan: 'konseling_individu',
  topik: 'Tindak lanjut kehadiran', lokasi: 'Ruang BK 1', catatan: null, ...lain,
});
const kirim = (t, jalur, badan, peran = 'guru-bk') => tanganiTulis({ metode: 'post', jalur: `${BK}/${jalur}`, badan, peran, toko: t });

test('catat penanganan: rincian, daftar jurnal, dan riwayat murid ikut berubah', () => {
  const t = toko();
  const r = kirim(t, 'jurnal', isian());
  assert.equal(r.status, 201);
  assert.equal(r.data.msg, 'Catatan penanganan berhasil disimpan');
  const entri = r.data.data;
  assert.deepEqual(entri.siswa, [murid1]);
  assert.equal(entri.bk.nama, 'Guru BK Contoh');
  assert.equal(entri.tindak_lanjut.tanggal, '2026-12-23');
  assert.equal(t.ambil(`${BK}/jurnal/${entri.id}`).data.judul, 'Sering terlambat');

  const bulan = t.ambil(`${BK}/jurnal`, BULAN);
  assert.deepEqual(bulan.data.map((e) => e.id), [entri.id, 'lama']);
  assert.deepEqual(bulan.meta.ringkasan, { jumlah_penanganan: 2, jumlah_siswa: 1, tindak_lanjut: 1 });
  assert.equal(t.ambil(`${BK}/jurnal`, TERBUKA).data[0].id, entri.id);

  const riwayat = t.ambil(`${BK}/riwayat/${M1}`).data;
  assert.equal(riwayat.ringkasan.total, 2);
  assert.deepEqual(riwayat.ringkasan.per_kategori.map((k) => [k.kode, k.jumlah]), [['belajar', 1], ['kehadiran', 1]]);
  assert.equal(riwayat.penanganan[0].id, entri.id);
  const [baris] = t.ambil(`${BK}/riwayat`, RIWAYAT_DAFTAR).data;
  assert.deepEqual([baris.jumlah_penanganan, baris.tindak_lanjut_terbuka, baris.terakhir.tanggal], [2, 1, '2026-12-16']);
});

test('catatan pertama seorang murid membuat riwayatnya; id berikutnya tidak bertabrakan', () => {
  const t = toko();
  const pertama = kirim(t, 'jurnal', isian({ siswa_ids: [M2], status: 'selesai' })).data.data;
  assert.equal(pertama.tindak_lanjut, null);
  assert.equal(t.ambil(`${BK}/riwayat/${M2}`).data.penanganan.length, 1);
  assert.equal(t.ambil(`${BK}/riwayat`, RIWAYAT_DAFTAR).meta.total, 2);
  assert.equal(t.ambil(`${BK}/jurnal`, TERBUKA).data.length, 0);
  assert.notEqual(kirim(t, 'jurnal', isian()).data.data.id, pertama.id);
});

test('catat hasil dari jadwal: sesi itu menjadi selesai', () => {
  const t = toko();
  const { id } = kirim(t, 'jurnal', isian({ jadwal_id: SESI })).data.data;
  assert.deepEqual([t.ambil(`${BK}/jadwal/${SESI}`).data.status.kode, t.ambil(`${BK}/jadwal/${SESI}`).data.jurnal_id], ['selesai', id]);
  assert.equal(t.ambil(`${BK}/jadwal`, PEKAN).data[0].status.label, 'Selesai');
});

test('jadwalkan konseling: pekan dan hari yang belum terekam tersedia sesudah disimpan', () => {
  const t = toko();
  const r = kirim(t, 'jadwal', jadwal());
  assert.equal(r.status, 201);
  assert.equal(r.data.msg, 'Jadwal konseling dibuat');
  const { id } = r.data.data;
  assert.equal(t.ambil(`${BK}/jadwal/${id}`).data.topik, 'Tindak lanjut kehadiran');
  const pekan = t.ambil(`${BK}/jadwal`, 'lingkup=saya&tanggal_mulai=2026-12-21&tanggal_selesai=2026-12-27');
  assert.deepEqual(pekan.data.map((j) => j.id), [id]);
  assert.equal(t.ambil(`${BK}/jadwal`, 'lingkup=semua&tanggal_mulai=2026-12-22&tanggal_selesai=2026-12-22').meta.total, 1);
  assert.equal(t.ambil(`${BK}/jadwal`, PEKAN).meta.total, 1);

  const kedua = kirim(t, 'jadwal', jadwal({ tanggal: '2026-12-16', jam_mulai: '11:00', jam_selesai: '11:30' })).data.data;
  assert.deepEqual(t.ambil(`${BK}/jadwal`, PEKAN).data.map((j) => j.id), [SESI, kedua.id]);
});

test('isian tidak lengkap, murid tidak dikenal, peran lain, atau ubah dan hapus: tidak disimulasikan', () => {
  const t = toko();
  assert.equal(kirim(t, 'jurnal', isian({ siswa_ids: ['44444444-4444-4444-8444-444444444444'] })), null);
  assert.equal(kirim(t, 'jurnal', isian({ kategori: 'entah' })), null);
  assert.equal(kirim(t, 'jadwal', jadwal({ topik: ' ' })), null);
  assert.equal(kirim(t, 'jurnal', isian(), 'guru'), null);
  assert.equal(tanganiTulis({ metode: 'patch', jalur: `${BK}/jadwal/${SESI}`, badan: { status: 'selesai' }, peran: 'guru-bk', toko: t }), null);
  assert.equal(t.ambil(`${BK}/jurnal`, BULAN).data.length, 1);
});

test('label pilihan sama dengan label di layar', () => {
  const peta = (daftar) => Object.fromEntries(daftar.map((d) => [d.kode, d.label]));
  assert.deepEqual(PILIHAN_BK, {
    jenis: peta(JENIS_LAYANAN), kategori: peta(KATEGORI_MASALAH),
    status: peta(STATUS_PENANGANAN_OPTIONS), jadwal: peta(STATUS_JADWAL),
  });
});
