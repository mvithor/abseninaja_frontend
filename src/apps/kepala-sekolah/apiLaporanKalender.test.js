// API Laporan Kalender kepala sekolah: rute, parameter, galat, batas laju, dan jumlah permintaan.
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  PERAN_KEPSEK, ambilDaftarSemesterKepsek, ambilDaftarTingkatKepsek, ambilKalenderHarian, ambilKehadiranKepsek, ambilPekanKepsek,
  ambilRealisasiKepsek, kunciKalenderHarian, kunciSemesterKepsek,
} from './apiLaporanKalender.js';
import { CAKUPAN, penyimpanTenggat } from './tenggat.js';
import { penyimpanKunciHasilTidakPasti } from '../../utils/hasilTidakPasti.js';

const BADAN = { semester: { id: 's' }, hari: [], peringatan: [] };
const galat = (status, data = {}, headers = {}) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers } });
const klienTiruan = (jawab) => {
  const panggilan = [];
  return { panggilan, get: async (jalur, opsi) => { panggilan.push({ jalur, params: opsi?.params, signal: opsi?.signal }); const r = await jawab(jalur, opsi); if (r instanceof Error) throw r; return r; } };
};
beforeEach(() => { penyimpanTenggat.bersihkan(); penyimpanKunciHasilTidakPasti.bersihkan(); });

describe('kalender-harian', () => {
  it('memanggil rute kepala sekolah dengan semester dan tingkat; parameter kosong tidak dikirim', async () => {
    const k = klienTiruan(() => ({ data: BADAN }));
    await ambilKalenderHarian(k, { semesterId: 'abc', tingkatId: 2 });
    await ambilKalenderHarian(k, { semesterId: null, tingkatId: null });
    assert.equal(k.panggilan[0].jalur, '/api/v1/kepala-sekolah/laporan/kalender-harian');
    assert.deepEqual(k.panggilan[0].params, { semester_id: 'abc', tingkat_id: 2 });
    assert.deepEqual(k.panggilan[1].params, {});
    assert.equal(PERAN_KEPSEK, 'kepala-sekolah');
  });

  it('bentuk asing menjadi galat bentuk_asing; pembatalan dilempar apa adanya', async () => {
    const asing = klienTiruan(() => ({ data: { hari: 'x' } }));
    await assert.rejects(ambilKalenderHarian(asing, {}), (e) => e.info.jenis === 'bentuk_asing');
    const batal = klienTiruan(() => Object.assign(new Error('x'), { code: 'ERR_CANCELED' }));
    await assert.rejects(ambilKalenderHarian(batal, {}), (e) => e.code === 'ERR_CANCELED');
  });

  it('409 SEMESTER_BELUM_DIATUR menjadi kalender_belum_diatur tanpa coba lagi; galat lain tetap seperti laporan lain', async () => {
    const k409 = klienTiruan(() => galat(409, { kode: 'SEMESTER_BELUM_DIATUR' }));
    await assert.rejects(ambilKalenderHarian(k409, {}), (e) => e.info.jenis === 'kalender_belum_diatur' && e.info.bisaCobaLagi === false);
    await assert.rejects(ambilKalenderHarian(klienTiruan(() => galat(403, {})), {}), (e) => e.info.jenis === 'akses_ditolak');
    await assert.rejects(ambilKalenderHarian(klienTiruan(() => new Error('putus')), {}), (e) => e.info.jenis === 'jaringan');
    await assert.rejects(ambilKalenderHarian(klienTiruan(() => galat(404, { kode: 'DATA_TIDAK_DITEMUKAN' })), {}), (e) => e.info.jenis === 'tidak_ditemukan');
  });

  it('429 mencatat tenggat bersama laporan kalender; permintaan berikutnya (juga laporan lain) ditahan tanpa menyentuh server', async () => {
    const k = klienTiruan(() => galat(429, { kode: 'BATAS_LAJU_DASHBOARD' }, { 'retry-after': '30' }));
    await assert.rejects(ambilKalenderHarian(k, {}), (e) => e.info.jenis === 'batas_laju' && e.info.tunggu === 30);
    assert.ok(penyimpanTenggat.sisaDetik(CAKUPAN.laporanKalender) > 0);
    await assert.rejects(ambilKalenderHarian(k, {}), (e) => e.info.jenis === 'batas_laju');
    await assert.rejects(ambilPekanKepsek(k, { semesterId: 's' }), (e) => e.info.jenis === 'batas_laju');
    assert.equal(k.panggilan.length, 1, 'tidak ada permintaan selama tenggat');
  });
});

describe('daftar dan laporan pendamping', () => {
  it('daftar semester memuat tanggal mulai dan selesai; daftar tingkat dari server; tanpa tenggat laporan', async () => {
    const k = klienTiruan((jalur) => (jalur.endsWith('/semester')
      ? { data: { data: [{ id: 'a', label: 'Ganjil 2026/2027', tahun_ajaran: { nama: '2026/2027' }, is_aktif: true, tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19' }] } }
      : { data: { data: [{ id: 1, nama: 'X' }] } }));
    const s = await ambilDaftarSemesterKepsek(k);
    assert.equal(s[0].semester[0].mulai, '2026-07-13');
    assert.deepEqual(await ambilDaftarTingkatKepsek(k), [{ id: 1, nama: 'X' }]);
    assert.deepEqual(k.panggilan.map((p) => p.jalur), ['/api/v1/kepala-sekolah/referensi/semester', '/api/v1/kepala-sekolah/referensi/tingkat']);
    penyimpanTenggat.catat(CAKUPAN.laporanKalender, 40, penyimpanKunciHasilTidakPasti.sesi());
    assert.equal((await ambilDaftarSemesterKepsek(k)).length, 1, 'daftar pemilih tidak ikut ditahan');
  });

  it('pekan efektif, realisasi, dan kehadiran memakai rute kepala sekolah dan membawa tingkat; kehadiran murid hanya dengan rincian murid', async () => {
    const k = klienTiruan((jalur) => ({
      data: jalur.endsWith('/pekan-efektif') ? { peringatan: [], total: null, pekan: [], bulan: [] }
        : jalur.endsWith('/realisasi-mengajar') ? { peringatan: [], total: null, data: [] }
          : { peringatan: [], total: null, kelas: [], murid: { data: [], total_data: 0, halaman: 1, per_halaman: 25 } },
    }));
    await ambilPekanKepsek(k, { semesterId: 's', tingkatId: 1 });
    await ambilRealisasiKepsek(k, { semesterId: 's', tingkatId: 1 });
    await ambilKehadiranKepsek(k, { semesterId: 's', tingkatId: 1, rincian: 'kelas' });
    await ambilKehadiranKepsek(k, { semesterId: 's', tingkatId: 1, rincian: 'murid', kelasId: 4, halaman: 2 });
    assert.deepEqual(k.panggilan.map((p) => p.jalur), [
      '/api/v1/kepala-sekolah/laporan/pekan-efektif', '/api/v1/kepala-sekolah/laporan/realisasi-mengajar',
      '/api/v1/kepala-sekolah/laporan/kehadiran-semester', '/api/v1/kepala-sekolah/laporan/kehadiran-semester',
    ]);
    assert.deepEqual(k.panggilan[2].params, { semester_id: 's', tingkat_id: 1, rincian: 'kelas' });
    // Server menolak tingkat_id bersama kelas_id: kelas terpilih hanya membawa kelas_id.
    assert.deepEqual(k.panggilan[3].params, {
      semester_id: 's', rincian: 'murid', kelas_id: 4, halaman: 2, per_halaman: 25,
    });
  });
});

describe('kunci kueri dan batas rute', () => {
  it('kunci kalender-harian berbeda per semester dan tingkat, dan tidak bertabrakan dengan kunci laporan lain', () => {
    assert.notDeepEqual(kunciKalenderHarian(7, { semesterId: 'a', tingkatId: null }), kunciKalenderHarian(7, { semesterId: 'a', tingkatId: 1 }));
    assert.notDeepEqual(kunciKalenderHarian(7, { semesterId: 'a', tingkatId: null }), kunciKalenderHarian(7, { semesterId: null, tingkatId: null }));
    assert.deepEqual(kunciSemesterKepsek(7).slice(0, 3), ['laporan-kalender', 7, 'kepala-sekolah']);
  });

  it('berkas tidak memanggil rute admin, waka, atau guru dan tidak mengirim sekolah_id', () => {
    const isi = readFileSync(fileURLToPath(new URL('./apiLaporanKalender.js', import.meta.url)), 'utf8');
    assert.doesNotMatch(isi, /admin-sekolah|waka-kurikulum|\/guru\/|sekolah_id/);
  });
});
