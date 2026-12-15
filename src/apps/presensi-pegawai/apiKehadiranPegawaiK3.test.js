// Terlambat 14 hari dan tren 7 hari kehadiran pegawai (K3-D): jalur kepala sekolah, pembaca yang menerima jawaban dengan atau
// tanpa pembungkus `data`, kunci kueri, dan opsi kueri. Data contoh hanya di berkas uji ini.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  JALUR, PESAN_BENTUK_ASING, ambilTerlambat, ambilTrenPegawai, kunciRekap, kunciTerlambat, kunciTrenPegawai,
} from './apiPresensiPegawai.js';
import { opsiTerlambat, opsiTrenPegawai } from './kueriPresensi.js';
import { penyimpanTenggatPresensi as penyimpanTenggat } from './tenggatPresensi.js';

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
const penyimpanTenggatPresensi = penyimpanTenggat;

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

// ---------------------------------------------------------------------------------------------
// Tinjauan K3: 403 dicabut, Retry-After pada 429 dan 503, tanpa ulang otomatis berulang, signal, dan enabled.
// ---------------------------------------------------------------------------------------------
const galatHttp = (status, data, headers) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers } });
const klienGagal = (galat) => ({ get: async () => { throw galat; } });

describe('403 kepala dicabut pada terlambat dan tren', () => {
  it('403 akses ditolak membawa info.tanpaAkses (dipakai penjaga akses kepsek)', async () => {
    for (const ambil of [ambilTerlambat, ambilTrenPegawai]) {
      await assert.rejects(ambil(klienGagal(galatHttp(403, { kode: 'AKSES_DITOLAK', msg: 'Akses ditolak' })), 7), (e) => e.status === 403 && e.info?.tanpaAkses === true && e.fiturMati === false);
    }
  });

  it('403 fitur presensi mati tetap penanganan sakelar (bukan tanpaAkses), dan 403 sesi web tetap masuk ulang', async () => {
    await assert.rejects(ambilTerlambat(klienGagal(galatHttp(403, { kode: 'FITUR_TIDAK_AKTIF', fitur: 'presensi_pegawai' })), 14), (e) => e.fiturMati === true && !e.info?.tanpaAkses);
    await assert.rejects(ambilTrenPegawai(klienGagal(galatHttp(403, { kode: 'SESI_WEB_DIPERLUKAN' })), 7), (e) => e.perluMasukUlang === true && !e.info?.tanpaAkses);
  });

  it('galat selain 403 tidak membawa info.tanpaAkses', async () => {
    await assert.rejects(ambilTerlambat(klienGagal(galatHttp(500, {})), 14), (e) => !e.info?.tanpaAkses);
  });
});

describe('signal TanStack diteruskan dan kueri tidak berjalan tanpa pengguna', () => {
  it('signal ikut ke klien.get; tanpa signal tidak ada kunci signal', async () => {
    const k = klien(TERLAMBAT);
    const sinyal = new AbortController().signal;
    await ambilTerlambat(k, 14, sinyal);
    await ambilTrenPegawai(klien(TREN), 7, sinyal).then(() => {});
    assert.equal(k.panggilan[0].opsi.signal, sinyal);
    const polos = klien(TREN);
    await ambilTrenPegawai(polos, 7);
    assert.equal(Object.hasOwn(polos.panggilan[0].opsi, 'signal'), false);
  });

  it('queryFn meneruskan signal konteks kueri', async () => {
    const k = klien(TERLAMBAT);
    const sinyal = new AbortController().signal;
    await opsiTerlambat(k, 7).queryFn({ signal: sinyal });
    assert.equal(k.panggilan[0].opsi.signal, sinyal);
    const t = klien(TREN);
    await opsiTrenPegawai(t, 7).queryFn({ signal: sinyal });
    assert.equal(t.panggilan[0].opsi.signal, sinyal);
  });

  it('enabled hanya dengan pengguna; tidak refetch saat fokus jendela kembali', () => {
    for (const buat of [opsiTerlambat, opsiTrenPegawai]) {
      assert.equal(buat(klien({}), 7).enabled, true);
      assert.equal(buat(klien({}), null).enabled, false);
      assert.equal(buat(klien({}), undefined).enabled, false);
      assert.equal(buat(klien({}), 7).refetchOnWindowFocus, false);
    }
  });
});

describe('429 dan 503: hormati Retry-After, tanpa ulang otomatis berulang', () => {
  it('ulang otomatis: 4xx, 429, dan 503 tidak diulang; putus jaringan atau 500 hanya sekali', () => {
    for (const buat of [opsiTerlambat, opsiTrenPegawai]) {
      const { retry } = buat(klien({}), 7);
      const galat = (status, ekstra = {}) => ({ status, tanpaUlang: status !== null && status >= 400 && status < 500, ...ekstra });
      assert.equal(retry(0, galat(403)), false);
      assert.equal(retry(0, galat(429)), false);
      assert.equal(retry(0, galat(503)), false);
      assert.equal(retry(0, galat(500)), true);
      assert.equal(retry(1, galat(500)), false);
      assert.equal(retry(0, galat(null)), true);
      assert.equal(retry(1, galat(null)), false);
    }
  });

  it('503 dengan Retry-After: jeda dibaca dan tenggat dicatat; panggilan berikutnya tidak mengirim permintaan', async () => {
    penyimpanTenggatPresensi.bersihkan();
    const k = klienGagal(galatHttp(503, { kode: 'DASHBOARD_SIBUK' }, { 'retry-after': '45' }));
    let hitung = 0;
    const kHitung = { get: async (...a) => { hitung += 1; return k.get(...a); } };
    const opsi = opsiTerlambat(kHitung, 7);
    await assert.rejects(opsi.queryFn({}), (e) => e.status === 503 && e.jedaMs === 45000);
    await assert.rejects(opsi.queryFn({}), (e) => e.status === 429 && e.jedaMs > 0);
    assert.equal(hitung, 1);
    // Tenggat baca dipakai bersama rute presensi lain di akun yang sama.
    await assert.rejects(opsiTrenPegawai(kHitung, 7).queryFn({}), (e) => e.status === 429);
    assert.equal(hitung, 1);
    penyimpanTenggatPresensi.bersihkan();
  });

  it('503 tanpa Retry-After: tanpa jeda dan tanpa tenggat (perilaku rute lain tidak berubah)', async () => {
    penyimpanTenggatPresensi.bersihkan();
    let hitung = 0;
    const k = { get: async () => { hitung += 1; throw galatHttp(503, {}); } };
    const opsi = opsiTerlambat(k, 7);
    await assert.rejects(opsi.queryFn({}), (e) => e.status === 503 && e.jedaMs === null);
    await assert.rejects(opsi.queryFn({}), (e) => e.status === 503);
    assert.equal(hitung, 2);
  });

  it('429 dari server mencatat tenggat seperti sebelumnya', async () => {
    penyimpanTenggatPresensi.bersihkan();
    const k = klienGagal(galatHttp(429, { kode: 'BATAS_LAJU_PRESENSI' }, { 'retry-after': '30' }));
    await assert.rejects(opsiTrenPegawai(k, 7).queryFn({}), (e) => e.status === 429 && e.jedaMs === 30000);
    assert.ok(penyimpanTenggatPresensi.sisaMs('presensi-baca:7') > 0);
    penyimpanTenggatPresensi.bersihkan();
  });
});
