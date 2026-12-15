// Terlambat 14 hari dan tren 7 hari kehadiran pegawai (K3-D): jalur kepala sekolah, pembaca yang menerima jawaban dengan atau
// tanpa pembungkus `data`, kunci kueri, dan opsi kueri. Data contoh hanya di berkas uji ini.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  JALUR, PESAN_BENTUK_ASING, ambilTerlambat, ambilTrenPegawai, kunciRekap, kunciTerlambat, kunciTrenPegawai,
} from './apiPresensiPegawai.js';
import { opsiTerlambat, opsiTrenPegawai } from './kueriPresensi.js';
import { penyimpanTenggatPresensi } from './tenggatPresensi.js';

const TERLAMBAT = {
  dari: '2027-01-12', sampai: '2027-01-25', hari: 14, zona: 'Asia/Jakarta', hari_wajib: 10, jumlah_pegawai_terlambat: 1,
  ringkasan: { total_pegawai: 2, jumlah_pegawai_terlambat: 1, kali_terlambat: 4 },
  daftar: [{ pegawai_id: 1, nama: 'Mira', jabatan: 'Guru', peran: 'guru', kali_terlambat: 4, hari_wajib: 10, terlambat_terakhir: '2027-01-25' }],
  catatan: 'c',
};
const TREN = {
  dari: '2027-01-19', sampai: '2027-01-25', hari: 7, zona: 'Asia/Jakarta', catatan: 'c',
  titik: [{ tanggal: '2027-01-25', libur: false, guru: { wajib: 3, hadir: 2, terlambat: 1, izin: 0, sakit: 0, belum_tercatat: 0 }, staf: { wajib: 1, hadir: 1, terlambat: 0, izin: 0, sakit: 0, belum_tercatat: 0 } }],
};

const klien = (badan) => {
  const panggilan = [];
  return { panggilan, get: async (jalur, opsi) => { panggilan.push({ jalur, opsi }); return { data: badan }; } };
};

describe('ambilTerlambat', () => {
  it('GET rute kepala sekolah dengan hari=14; menerima jawaban tanpa pembungkus data', async () => {
    const k = klien(TERLAMBAT);
    const hasil = await ambilTerlambat(k, 14);
    assert.deepEqual(k.panggilan, [{ jalur: `${JALUR.kepala}/terlambat`, opsi: { params: { hari: 14 } } }]);
    assert.equal(hasil.daftar[0].kali_terlambat, 4);
    assert.ok(!k.panggilan[0].jalur.includes('admin-sekolah'));
  });

  it('menerima jawaban berpembungkus data', async () => {
    const hasil = await ambilTerlambat(klien({ data: TERLAMBAT, meta: {} }), 14);
    assert.equal(hasil.jumlah_pegawai_terlambat, 1);
  });

  it('bentuk asing ditolak', async () => {
    await assert.rejects(ambilTerlambat(klien({ data: { x: 1 } }), 14), (e) => e.pesanPengguna === PESAN_BENTUK_ASING);
    await assert.rejects(ambilTerlambat(klien({ daftar: 'x' }), 14), (e) => e.pesanPengguna === PESAN_BENTUK_ASING);
  });
});

describe('ambilTrenPegawai', () => {
  it('GET tren hari=7 dengan kedua bentuk jawaban', async () => {
    const k = klien(TREN);
    assert.equal((await ambilTrenPegawai(k, 7)).titik.length, 1);
    assert.deepEqual(k.panggilan[0], { jalur: `${JALUR.kepala}/tren`, opsi: { params: { hari: 7 } } });
    assert.equal((await ambilTrenPegawai(klien({ data: TREN }), 7)).titik[0].tanggal, '2027-01-25');
  });

  it('bentuk asing ditolak', async () => {
    await assert.rejects(ambilTrenPegawai(klien({ titik: {} }), 7), (e) => e.pesanPengguna === PESAN_BENTUK_ASING);
  });

  it('403 fitur presensi mati terbaca sebagai fiturMati', async () => {
    const k = { get: async () => { throw Object.assign(new Error('403'), { response: { status: 403, data: { kode: 'FITUR_TIDAK_AKTIF', fitur: 'presensi_pegawai' } } }); } };
    await assert.rejects(ambilTrenPegawai(k, 7), (e) => e.fiturMati === true);
  });
});

describe('kunci dan opsi', () => {
  it('kunci memuat id pengguna dan hari, satu keluarga dengan rekap (dibuang bersama saat layar ditinggalkan)', () => {
    assert.deepEqual(kunciTerlambat(7, 14), ['kehadiran-pegawai', 7, 'terlambat', 14]);
    assert.deepEqual(kunciTrenPegawai(7, 7), ['kehadiran-pegawai', 7, 'tren', 7]);
    assert.deepEqual(kunciTerlambat(7, 14).slice(0, 2), kunciRekap(7, 'x').slice(0, 2));
    assert.notDeepEqual(kunciTerlambat(7, 14), kunciTerlambat(8, 14));
  });

  it('opsi: satu GET, tanpa polling, di bawah tenggat baca presensi yang sama', async () => {
    const k = klien(TERLAMBAT);
    const opsi = opsiTerlambat(k, 7);
    assert.deepEqual(opsi.queryKey, kunciTerlambat(7, 14));
    assert.equal(Object.hasOwn(opsi, 'refetchInterval'), false);
    await opsi.queryFn();
    assert.equal(k.panggilan.length, 1);
    penyimpanTenggatPresensi.catat('presensi-baca:7', 30);
    await assert.rejects(opsi.queryFn(), (e) => e.status === 429);
    assert.equal(k.panggilan.length, 1);
    penyimpanTenggatPresensi.bersihkan();
    assert.deepEqual(opsiTrenPegawai(k, 7).queryKey, kunciTrenPegawai(7, 7));
  });
});
