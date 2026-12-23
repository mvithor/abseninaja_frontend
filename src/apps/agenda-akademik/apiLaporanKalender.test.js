import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { penyimpanKunciHasilTidakPasti } from '../../utils/hasilTidakPasti.js';
import { penyimpanTenggat } from '../kepala-sekolah/tenggat.js';
import {
  OPSI_KUERI_LAPORAN_KALENDER, PESAN_TANPA_AKSES, PESAN_TANPA_AKSES_GURU, ambilDaftarSemester, ambilDaftarTingkat, ambilKehadiran,
  ambilPekanEfektif, ambilRealisasi, klasifikasiGalatLaporan, kunciKehadiran, kunciPekan, kunciRealisasi,
} from './apiLaporanKalender.js';

beforeEach(() => {
  penyimpanKunciHasilTidakPasti.bersihkan();
  penyimpanTenggat.bersihkan();
});

const PEKAN = {
  peringatan: [], pekan: [], bulan: [], total: null,
};
const REALISASI = { peringatan: [], data: [], total: null };
const KELAS = { peringatan: [], kelas: [], total: null };

function klien(jawab) {
  const panggilan = [];
  return {
    panggilan,
    get: async (jalur, opsi) => {
      panggilan.push({ jalur, params: opsi?.params });
      const isi = await jawab(jalur);
      if (isi instanceof Error) throw isi;
      return { data: isi };
    },
  };
}
const galat = (status, data, headers = {}) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers } });

describe('permintaan', () => {
  it('memakai awalan peran, membuang pilihan kosong, dan tidak pernah mengirim sekolah_id', async () => {
    const k = klien((jalur) => (jalur.includes('pekan') ? PEKAN : REALISASI));
    await ambilPekanEfektif(k, 'guru', { semesterId: null, tingkatId: null });
    await ambilPekanEfektif(k, 'admin-sekolah', { semesterId: 's2', tingkatId: 12 });
    await ambilRealisasi(k, 'waka-kurikulum', { semesterId: 's1', dari: '2026-08-01', sampai: '2026-08-31' });
    await ambilRealisasi(k, 'kepala-sekolah', { semesterId: null, dari: null, sampai: null });
    assert.deepEqual(k.panggilan, [
      { jalur: '/api/v1/guru/laporan/pekan-efektif', params: {} },
      { jalur: '/api/v1/admin-sekolah/laporan/pekan-efektif', params: { semester_id: 's2', tingkat_id: 12 } },
      { jalur: '/api/v1/waka-kurikulum/laporan/realisasi-mengajar', params: { semester_id: 's1', dari: '2026-08-01', sampai: '2026-08-31' } },
      { jalur: '/api/v1/kepala-sekolah/laporan/realisasi-mengajar', params: {} },
    ]);
  });

  it('rincian kelas tidak mengirim kelas_id atau halaman (server menolaknya); rincian murid 25 per halaman', async () => {
    const k = klien(() => ({ ...KELAS, murid: { data: [], total_data: 0 } }));
    await ambilKehadiran(k, 'waka-kurikulum', {
      semesterId: null, rincian: 'kelas', kelasId: 4, halaman: 3,
    });
    await ambilKehadiran(k, 'waka-kurikulum', {
      semesterId: 's', rincian: 'murid', kelasId: null, halaman: 2,
    });
    await ambilKehadiran(k, 'waka-kurikulum', {
      semesterId: 's', rincian: 'murid', kelasId: 4, halaman: 1,
    });
    assert.deepEqual(k.panggilan.map((p) => p.params), [
      { rincian: 'kelas' },
      {
        semester_id: 's', rincian: 'murid', halaman: 2, per_halaman: 25,
      },
      {
        semester_id: 's', rincian: 'murid', kelas_id: 4, halaman: 1, per_halaman: 25,
      },
    ]);
  });

  it('daftar semester tiap portal memakai alamatnya sendiri dan menjadi { id, label, aktif }', async () => {
    const k = klien(() => ({ data: [{ id: 'a', label: 'Ganjil 2026/2027', is_aktif: true }] }));
    assert.deepEqual(await ambilDaftarSemester(k, 'guru'), [{ id: 'a', label: 'Ganjil 2026/2027', aktif: true }]);
    await ambilDaftarSemester(k, 'admin-sekolah');
    await ambilDaftarSemester(k, 'waka-kurikulum');
    assert.deepEqual(k.panggilan.map((p) => p.jalur), [
      '/api/v1/guru/referensi/semester', '/api/v1/admin-sekolah/semester-ajaran', '/api/v1/waka-kurikulum/referensi/semester',
    ]);
  });

  it('saringan tingkat diteruskan ke ketiga laporan; wali kelas tidak pernah mengirim tingkat_id atau kelas_id', async () => {
    const k = klien(() => ({
      ...REALISASI, ...KELAS, murid: { data: [], total_data: 0 },
    }));
    await ambilRealisasi(k, 'guru', { semesterId: null, tingkatId: 5 });
    await ambilKehadiran(k, 'kepala-sekolah', { tingkatId: 5, rincian: 'kelas' });
    await ambilKehadiran(k, 'guru', {
      tingkatId: 5, rincian: 'murid', kelasId: 9, halaman: 2,
    });
    assert.deepEqual(k.panggilan.map((p) => p.params), [
      { tingkat_id: 5 },
      { tingkat_id: 5, rincian: 'kelas' },
      { rincian: 'murid', halaman: 2, per_halaman: 25 },
    ]);
  });

  it('rincian murid dengan kelas terpilih hanya mengirim kelas_id (server menolaknya bersama tingkat_id); "Semua kelas" membawa tingkat_id', async () => {
    const k = klien(() => ({ ...KELAS, murid: { data: [], total_data: 0 } }));
    for (const peran of ['admin-sekolah', 'waka-kurikulum', 'kepala-sekolah']) {
      await ambilKehadiran(k, peran, {
        tingkatId: 5, rincian: 'murid', kelasId: 9, halaman: 2,
      });
      await ambilKehadiran(k, peran, {
        tingkatId: 5, rincian: 'murid', kelasId: null, halaman: 1,
      });
    }
    await ambilKehadiran(k, 'admin-sekolah', { tingkatId: 5, rincian: 'kelas', kelasId: 9 });
    const terpilih = { rincian: 'murid', kelas_id: 9, halaman: 2, per_halaman: 25 };
    const semua = { tingkat_id: 5, rincian: 'murid', halaman: 1, per_halaman: 25 };
    assert.deepEqual(k.panggilan.map((p) => p.params), [
      terpilih, semua, terpilih, semua, terpilih, semua, { tingkat_id: 5, rincian: 'kelas' },
    ]);
  });

  it('daftar tingkat tiap portal memakai alamatnya sendiri', async () => {
    const k = klien(() => ({ data: [{ id: 1, nama: 'X' }] }));
    assert.deepEqual(await ambilDaftarTingkat(k, 'kepala-sekolah'), [{ id: 1, nama: 'X' }]);
    await ambilDaftarTingkat(k, 'admin-sekolah');
    assert.deepEqual(k.panggilan.map((p) => p.jalur), ['/api/v1/kepala-sekolah/referensi/tingkat', '/api/v1/admin-sekolah/tingkat']);
  });

  it('jawaban berbentuk asing ditolak, bukan ditampilkan', async () => {
    await assert.rejects(ambilPekanEfektif(klien(() => '<html>'), 'guru', {}), (e) => e.info.jenis === 'bentuk_asing');
    await assert.rejects(ambilRealisasi(klien(() => ({ peringatan: [], total: null })), 'guru', {}), (e) => e.info.jenis === 'bentuk_asing');
    await assert.rejects(
      ambilKehadiran(klien(() => KELAS), 'admin-sekolah', { rincian: 'murid', halaman: 1 }),
      (e) => e.info.jenis === 'bentuk_asing',
    );
  });

  it('kunci kueri memuat akun, peran, dan setiap saringan', () => {
    assert.notDeepEqual(kunciPekan(1, 'guru', {}), kunciPekan(2, 'guru', {}));
    assert.notDeepEqual(kunciPekan(1, 'guru', {}), kunciPekan(1, 'waka-kurikulum', {}));
    assert.notDeepEqual(kunciPekan(1, 'guru', { tingkatId: 1 }), kunciPekan(1, 'guru', { tingkatId: 2 }));
    assert.notDeepEqual(kunciRealisasi(1, 'guru', { dari: 'a' }), kunciRealisasi(1, 'guru', { dari: 'b' }));
    assert.notDeepEqual(
      kunciKehadiran(1, 'admin-sekolah', { rincian: 'murid', halaman: 1 }),
      kunciKehadiran(1, 'admin-sekolah', { rincian: 'murid', halaman: 2 }),
    );
    assert.equal(OPSI_KUERI_LAPORAN_KALENDER.retry, false);
    assert.equal(OPSI_KUERI_LAPORAN_KALENDER.refetchOnWindowFocus, false);
  });
});

describe('galat', () => {
  it('membedakan 403, 404, 429, 503, 5xx, jaringan, dan backend lama', () => {
    const jenis = (e, peran = 'admin-sekolah') => klasifikasiGalatLaporan(e, peran);
    assert.equal(jenis(galat(403, {})).pesan, PESAN_TANPA_AKSES);
    assert.equal(jenis(galat(403, {}), 'guru').pesan, PESAN_TANPA_AKSES_GURU);
    assert.equal(jenis(galat(403, {})).bisaCobaLagi, false);
    assert.equal(jenis(galat(403, {})).tanpaAkses, true);
    // Bukan wali kelas: bukan pencabutan akses, jadi tidak membuang cache atau mengalihkan.
    const bukanWali = jenis(galat(403, { kode: 'BUKAN_WALI_KELAS' }), 'guru');
    assert.equal(bukanWali.jenis, 'bukan_wali');
    assert.equal(bukanWali.tanpaAkses, undefined);
    assert.equal(jenis(galat(404, { kode: 'DATA_TIDAK_DITEMUKAN' })).jenis, 'tidak_ditemukan');
    assert.equal(jenis(galat(404, { error: 'Endpoint not found' })).jenis, 'belum_tersedia');
    assert.equal(jenis(galat(503, { msg: 'Kalender sedang diproses. Silakan coba lagi.' })).pesan, 'Kalender sedang diproses. Silakan coba lagi.');
    assert.equal(jenis(galat(503, {})).bisaCobaLagi, true);
    assert.equal(jenis(galat(500, { msg: 'Internal Server Error' })).jenis, 'galat_server');
    assert.equal(jenis(new Error('putus')).jenis, 'jaringan');
    assert.equal(jenis(galat(400, { msg: 'Rentang tanggal harus di dalam semester.' })).pesan, 'Rentang tanggal harus di dalam semester.');
  });

  it('429 menahan ketiga laporan sampai Retry-After habis tanpa menyentuh server', async () => {
    const k = klien(() => galat(429, { kode: 'TERLALU_BANYAK_PERMINTAAN' }, { 'retry-after': '40' }));
    await assert.rejects(ambilPekanEfektif(k, 'guru', {}), (e) => e.info.jenis === 'batas_laju' && e.info.tunggu === 40);
    await assert.rejects(ambilRealisasi(k, 'guru', {}), (e) => e.info.jenis === 'batas_laju');
    await assert.rejects(ambilKehadiran(k, 'admin-sekolah', { rincian: 'kelas' }), (e) => e.info.jenis === 'batas_laju');
    assert.equal(k.panggilan.length, 1);
    // Daftar semester tidak termasuk jatah laporan: tetap dikirim.
    const semester = klien(() => ({ data: [] }));
    assert.deepEqual(await ambilDaftarSemester(semester, 'guru'), []);
    assert.equal(semester.panggilan.length, 1);
  });

  it('jawaban 429 yang tiba sesudah ganti akun tidak menahan akun baru', async () => {
    const k = klien(() => {
      penyimpanKunciHasilTidakPasti.bersihkan();
      return galat(429, {}, { 'retry-after': '40' });
    });
    await assert.rejects(ambilPekanEfektif(k, 'guru', {}));
    await assert.rejects(ambilPekanEfektif(k, 'guru', {}));
    assert.equal(k.panggilan.length, 2);
  });
});
