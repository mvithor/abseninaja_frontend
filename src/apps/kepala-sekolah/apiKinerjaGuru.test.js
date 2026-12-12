// Klien API Kinerja Guru (DK-B): jalur, daftar putih parameter, kunci kueri, klasifikasi galat, tenggat 429, tab yang tidak
// tampil tidak meminta apa pun, satu permintaan per halaman peringkat, dan pembersihan cache sesi untuk keluarga kunci baru.
// Memakai QueryClient dan QueryObserver NYATA dengan klien HTTP tiruan.
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { pasangPembersihCacheSesi } from '../../utils/cacheSesi.js';
import { penyimpanKunciHasilTidakPasti } from '../../utils/hasilTidakPasti.js';
import {
  JALUR_KINERJA, KELUARGA_KINERJA, OPSI_KUERI_KINERJA, PESAN_AKSES_DITOLAK, PESAN_LAYANAN_SEMENTARA,
  PESAN_PERINGKAT_BELUM_TAMPIL, ambilKepatuhan, ambilPeringkat, ambilPerangkatAjar, ambilTugasPenilaian, infoGalatKinerja,
  klasifikasiGalatKinerja, kunciKepatuhan, kunciKinerjaGuru, kunciPerangkatAjar, kunciPeringkat, kunciTugasPenilaian,
  opsiKepatuhan, opsiPerangkatAjar, opsiPeringkat, opsiTugasPenilaian, ulangiMuatKinerja,
} from './apiKinerjaGuru.js';
import { CAKUPAN, penyimpanTenggat } from './tenggat.js';

const USER = 7;
// UUID sah menurut skema backend (versi 1, 4, 5) dan satu versi 3 yang ditolak.
const UUID_V1 = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';
const UUID_V3 = '3f2504e0-4f89-31d3-9a0c-0305e82c3301';
const UUID_V4 = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const UUID_V5 = '3f2504e0-4f89-51d3-9a0c-0305e82c3301';

/** Klien tiruan yang mencatat setiap panggilan. `jawab(jalur, opsi)` boleh melempar atau mengembalikan jawaban. */
function klienTiruan(jawab = () => ({ data: { data: [], meta: {} } })) {
  const panggilan = [];
  return {
    panggilan,
    get: async (jalur, opsi) => {
      panggilan.push({ jalur, params: opsi?.params });
      return jawab(jalur, opsi);
    },
  };
}

const galatHttp = (status, data, headers) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers } });
const ok = (data = [], meta = {}) => ({ data: { data, meta } });

beforeEach(() => { penyimpanTenggat.bersihkan(); });
afterEach(() => { penyimpanTenggat.bersihkan(); });

const tungguSelesai = async (klien) => {
  for (let i = 0; i < 400 && klien.isFetching() > 0; i += 1) await new Promise((r) => { setTimeout(r, 5); });
  await new Promise((r) => { setTimeout(r, 10); });
};

/** Opsi untuk uji: tanpa pencatat gc dan tanpa jeda ulang yang panjang. */
const untukUji = (opsi) => ({ ...opsi, gcTime: Infinity, retryDelay: 1 });

describe('jalur dan parameter (daftar putih)', () => {
  it('jalur sesuai kontrak bagian 40', () => {
    assert.equal(JALUR_KINERJA.kepatuhan, '/api/v1/kepala-sekolah/guru/kepatuhan');
    assert.equal(JALUR_KINERJA.peringkat, '/api/v1/kepala-sekolah/guru/peringkat');
    assert.equal(JALUR_KINERJA.perangkatAjar, '/api/v1/kepala-sekolah/perangkat-ajar/ringkasan');
    assert.equal(JALUR_KINERJA.tugasPenilaian, '/api/v1/kepala-sekolah/tugas-penilaian/ringkasan');
  });

  it('kepatuhan: hanya tanggal, tidak pernah sekolah_id', async () => {
    const klien = klienTiruan();
    await ambilKepatuhan(klien, '2026-12-10');
    assert.deepEqual(klien.panggilan, [{ jalur: JALUR_KINERJA.kepatuhan, params: { tanggal: '2026-12-10' } }]);
  });

  it('kepatuhan: tanpa tanggal server memakai hari ini; tanggal terisi yang tidak sah tidak pernah dikirim', async () => {
    const klien = klienTiruan();
    await ambilKepatuhan(klien, undefined);
    assert.equal(klien.panggilan.length, 1);
    assert.equal(klien.panggilan[0].params, undefined);
    for (const tidakSah of ['kemarin', '1999-12-31', '2101-01-01', '2026-02-30', '10/12/2026']) {
      await assert.rejects(() => ambilKepatuhan(klien, tidakSah), (g) => g.info.jenis === 'masukan_tidak_sah', tidakSah);
    }
    assert.equal(klien.panggilan.length, 1, 'tidak ada GET untuk tanggal tidak sah');
  });

  it('peringkat: tepat kunci daftar putih dan nilai yang dirapikan', async () => {
    const klien = klienTiruan();
    await ambilPeringkat(klien, {
      dari: '2026-12-01', sampai: '2026-12-10', komponen: 'keterisian', urutan: 'nama', halaman: 3, batas: 50,
      sekolah_id: 99, sekolahId: 99, tambahan: 'x',
    });
    assert.deepEqual(klien.panggilan[0].params, {
      dari: '2026-12-01', sampai: '2026-12-10', komponen: 'keterisian', urutan: 'nama', halaman: 3, batas: 50,
    });
    assert.deepEqual(Object.keys(klien.panggilan[0].params).sort(), ['batas', 'dari', 'halaman', 'komponen', 'sampai', 'urutan']);
  });

  it('peringkat: komponen dan urutan di luar daftar putih menjadi bawaan, halaman dan batas dibatasi', async () => {
    const klien = klienTiruan();
    await ambilPeringkat(klien, { komponen: 'sembarang', urutan: 'acak', halaman: -4, batas: 5000 });
    assert.deepEqual(klien.panggilan[0].params, { komponen: 'gabungan', urutan: 'terbaik', halaman: 1, batas: 100 });
    await ambilPeringkat(klien, {});
    assert.deepEqual(klien.panggilan[1].params, { komponen: 'gabungan', urutan: 'terbaik', halaman: 1, batas: 50 });
  });

  it('peringkat: rentang 100 hari boleh, 101 hari tidak pernah dikirim', async () => {
    const klien = klienTiruan();
    await ambilPeringkat(klien, { dari: '2026-09-01', sampai: '2026-12-09' });
    assert.equal(klien.panggilan.length, 1);
    await assert.rejects(
      () => ambilPeringkat(klien, { dari: '2026-09-01', sampai: '2026-12-10' }),
      (galat) => galat.info.kode === 'RENTANG_TERLALU_LEBAR' && galat.info.letak === 'kontrol',
    );
    assert.equal(klien.panggilan.length, 1);
  });

  it('peringkat: dari sesudah sampai, atau hanya separuh rentang, tidak pernah dikirim', async () => {
    const klien = klienTiruan();
    await assert.rejects(() => ambilPeringkat(klien, { dari: '2026-12-10', sampai: '2026-12-01' }), (g) => g.info.kode === 'RENTANG_TIDAK_SAH');
    await assert.rejects(() => ambilPeringkat(klien, { dari: '2026-12-10' }), (g) => g.info.kode === 'RENTANG_TIDAK_SAH');
    await assert.rejects(() => ambilPeringkat(klien, { sampai: '2026-12-10' }), (g) => g.info.kode === 'RENTANG_TIDAK_SAH');
    assert.equal(klien.panggilan.length, 0);
  });

  it('perangkat ajar: tanpa parameter bawaan, id semester hanya bila sah', async () => {
    const klien = klienTiruan(() => ({ data: { data: null, meta: { status: 'belum_diatur' } } }));
    const hasil = await ambilPerangkatAjar(klien);
    assert.equal(hasil.data, null);
    await ambilPerangkatAjar(klien, UUID_V4);
    assert.equal(klien.panggilan[0].params, undefined);
    assert.deepEqual(klien.panggilan[1].params, { semester_ajaran_id: UUID_V4 });
    // Skema backend: UUID versi 1, 4, atau 5. Angka, teks bebas, dan UUID versi lain tidak pernah dikirim.
    for (const tidakSah of [12, '12', 'tidak_valid', '../../x', UUID_V3, '3f2504e0-4f89-41d3-7a0c-0305e82c3301']) {
      await assert.rejects(() => ambilPerangkatAjar(klien, tidakSah), (g) => g.info.jenis === 'masukan_tidak_sah', String(tidakSah));
    }
    assert.equal(klien.panggilan.length, 2);
    for (const sah of [UUID_V1, UUID_V4, UUID_V5]) await ambilPerangkatAjar(klien, sah);
    assert.equal(klien.panggilan.length, 5);
  });

  it('perangkat ajar: semester UUID sah yang tidak ditemukan dijawab 404 TIDAK_DITEMUKAN', async () => {
    const klien = klienTiruan(() => { throw galatHttp(404, { kode: 'TIDAK_DITEMUKAN', msg: 'Semester tidak ditemukan.' }); });
    await assert.rejects(() => ambilPerangkatAjar(klien, UUID_V4), (g) => g.info.jenis === 'tidak_ditemukan' && /Semester/.test(g.info.pesan));
    assert.equal(klien.panggilan.length, 1);
  });

  it('peringkat: halaman sampai 10000 seperti skema backend, lebih dari itu dibatasi', async () => {
    const klien = klienTiruan();
    await ambilPeringkat(klien, { halaman: 10000 });
    await ambilPeringkat(klien, { halaman: 10001 });
    assert.equal(klien.panggilan[0].params.halaman, 10000);
    assert.equal(klien.panggilan[1].params.halaman, 10000);
  });

  it('tugas dan penilaian: hanya dari dan sampai, berpasangan', async () => {
    const klien = klienTiruan(() => ({ data: { data: { tugas: {}, penilaian: {}, per_guru: [] }, meta: {} } }));
    await ambilTugasPenilaian(klien, { dari: '2026-12-01', sampai: '2026-12-10', komponen: 'gabungan', sekolah_id: 4 });
    assert.deepEqual(klien.panggilan[0].params, { dari: '2026-12-01', sampai: '2026-12-10' });
    await assert.rejects(() => ambilTugasPenilaian(klien, { dari: '2026-01-01', sampai: '2026-12-10' }), (g) => g.info.kode === 'RENTANG_TERLALU_LEBAR');
    assert.equal(klien.panggilan.length, 1);
  });

  it('bentuk jawaban asing dilaporkan sebagai galat bentuk, bukan data', async () => {
    const klien = klienTiruan(() => ({ data: { data: { bukan: 'larik' }, meta: {} } }));
    await assert.rejects(() => ambilPeringkat(klien, {}), (g) => g.info.jenis === 'bentuk_asing');
    await assert.rejects(() => ambilKepatuhan(klien, '2026-12-10'), (g) => g.info.jenis === 'bentuk_asing');
  });

  it('tidak ada panggilan per guru: satu panggilan per pemanggilan fungsi', async () => {
    const baris = Array.from({ length: 50 }, (_, i) => ({ guru: { id: i, nama: `Guru ${i}` } }));
    const klien = klienTiruan(() => ok(baris, {}));
    await ambilPeringkat(klien, {});
    assert.equal(klien.panggilan.length, 1);
  });
});

describe('kunci kueri', () => {
  it('semua kunci diawali kepala-sekolah, id pengguna, dan keluarga kinerja-guru', () => {
    [
      kunciKinerjaGuru(USER), kunciKepatuhan(USER, '2026-12-10'), kunciPeringkat(USER, {}), kunciPerangkatAjar(USER),
      kunciTugasPenilaian(USER, { dari: '2026-12-01', sampai: '2026-12-10' }),
    ].forEach((k) => assert.deepEqual(k.slice(0, 3), ['kepala-sekolah', USER, KELUARGA_KINERJA]));
  });

  it('pengguna berbeda tidak berbagi kunci', () => {
    assert.notDeepEqual(kunciPeringkat(7, {}), kunciPeringkat(8, {}));
    assert.notDeepEqual(kunciKepatuhan(7, '2026-12-10'), kunciKepatuhan(8, '2026-12-10'));
  });

  it('setiap parameter peringkat membedakan kunci', () => {
    const dasar = { dari: '2026-12-01', sampai: '2026-12-10', komponen: 'gabungan', urutan: 'terbaik', halaman: 1, batas: 50 };
    const kunci = (ubah) => JSON.stringify(kunciPeringkat(USER, { ...dasar, ...ubah }));
    const semua = new Set([
      kunci({}), kunci({ dari: '2026-12-02' }), kunci({ sampai: '2026-12-09' }), kunci({ komponen: 'keterisian' }),
      kunci({ urutan: 'nama' }), kunci({ halaman: 2 }), kunci({ batas: 25 }),
    ]);
    assert.equal(semua.size, 7);
  });

  it('tidak ada dua fungsi pengambil berbeda yang berbagi kunci', () => {
    const rentang = { dari: '2026-12-01', sampai: '2026-12-10' };
    const kunci = [
      kunciKepatuhan(USER, '2026-12-10'), kunciKepatuhan(USER, null), kunciPeringkat(USER, rentang), kunciPerangkatAjar(USER),
      kunciPerangkatAjar(USER, UUID_V4), kunciTugasPenilaian(USER, rentang), kunciTugasPenilaian(USER, {}),
    ].map((k) => JSON.stringify(k));
    assert.equal(new Set(kunci).size, kunci.length);
  });
});

describe('opsi kueri', () => {
  it('staleTime sedang, tanpa polling, tanpa muat ulang saat fokus', () => {
    assert.equal(OPSI_KUERI_KINERJA.staleTime, 120_000);
    assert.equal(OPSI_KUERI_KINERJA.refetchInterval, false);
    assert.equal(OPSI_KUERI_KINERJA.refetchOnWindowFocus, false);
    assert.equal(OPSI_KUERI_KINERJA.refetchOnReconnect, false);
    assert.ok(OPSI_KUERI_KINERJA.gcTime <= 60_000);
  });

  it('ulangi hanya putus jaringan, sekali; 403, 400, 429, dan audit gagal tidak diulang', () => {
    const galat = (err) => ({ info: klasifikasiGalatKinerja(err) });
    assert.equal(ulangiMuatKinerja(0, galat({})), true);
    assert.equal(ulangiMuatKinerja(1, galat({})), false);
    [galatHttp(403), galatHttp(400), galatHttp(429, {}, { 'retry-after': '1' }), galatHttp(503, { kode: 'AUDIT_GAGAL' }), galatHttp(503, { kode: 'LAYANAN_SEMENTARA' }), galatHttp(404), galatHttp(500)]
      .forEach((e) => assert.equal(ulangiMuatKinerja(0, galat(e)), false, String(e.response.status)));
  });

  it('tidak aktif tanpa pengguna, saat tab tidak aktif, atau rentang tidak sah', () => {
    const klien = klienTiruan();
    const masukan = { dari: '2026-12-01', sampai: '2026-12-10', komponen: 'gabungan', urutan: 'terbaik', halaman: 1 };
    assert.equal(opsiPeringkat({ klien, userId: USER, masukan }).enabled, true);
    assert.equal(opsiPeringkat({ klien, userId: null, masukan }).enabled, false);
    assert.equal(opsiPeringkat({ klien, userId: USER, masukan, aktif: false }).enabled, false);
    assert.equal(opsiPeringkat({ klien, userId: USER, masukan: { ...masukan, dari: '2026-01-01' } }).enabled, false);
    assert.equal(opsiPeringkat({ klien, userId: USER, masukan: { ...masukan, dari: '2026-12-11' } }).enabled, false);
    assert.equal(opsiPeringkat({ klien, userId: USER, masukan: { ...masukan, sampai: '2026-12-31' }, hariIni: '2026-12-12' }).enabled, false);
    assert.equal(opsiKepatuhan({ klien, userId: USER, tanggal: '2026-12-13', hariIni: '2026-12-12' }).enabled, false);
    assert.equal(opsiKepatuhan({ klien, userId: USER, tanggal: null }).enabled, false);
    assert.equal(opsiKepatuhan({ klien, userId: USER, tanggal: '2026-12-12', hariIni: '2026-12-12' }).enabled, true);
    assert.equal(opsiTugasPenilaian({ klien, userId: USER, masukan: { dari: '2026-12-01' } }).enabled, false);
    assert.equal(opsiPerangkatAjar({ klien, userId: USER, aktif: false }).enabled, false);
  });
});

describe('klasifikasi galat (satu untuk keempat tab)', () => {
  it('429 BATAS_LAJU_DASHBOARD membawa Retry-After dan tanpa pengulangan otomatis', () => {
    const info = klasifikasiGalatKinerja(galatHttp(429, { kode: 'BATAS_LAJU_DASHBOARD' }, { 'retry-after': '90' }));
    assert.equal(info.jenis, 'batas_laju');
    assert.equal(info.tunggu, 90);
    assert.equal(info.bisaCobaLagi, true);
    assert.equal(info.bisaUlangOtomatis, false);
    assert.match(info.pesan, /90 detik/);
  });

  it('503 AUDIT_GAGAL: pesan baku, data lama tidak aman ditampilkan', () => {
    const info = klasifikasiGalatKinerja(galatHttp(503, { kode: 'AUDIT_GAGAL', msg: 'sesuatu' }));
    assert.equal(info.jenis, 'audit_gagal');
    assert.equal(info.pesan, PESAN_PERINGKAT_BELUM_TAMPIL);
    assert.equal(info.dataLamaAman, false);
    assert.equal(info.bisaCobaLagi, true);
  });

  it('503 LAYANAN_SEMENTARA dan 503 lain: pesan sementara', () => {
    assert.equal(klasifikasiGalatKinerja(galatHttp(503, { kode: 'LAYANAN_SEMENTARA' })).pesan, PESAN_LAYANAN_SEMENTARA);
    assert.equal(klasifikasiGalatKinerja(galatHttp(503)).jenis, 'layanan_sementara');
  });

  it('403: satu jalur akses ditolak, tanpa tombol coba lagi, tanpa pengulangan, data lama tidak aman', () => {
    const info = klasifikasiGalatKinerja(galatHttp(403, { kode: 'AKSES_DITOLAK' }));
    assert.equal(info.jenis, 'akses_ditolak');
    assert.equal(info.tanpaAkses, true);
    assert.equal(info.pesan, PESAN_AKSES_DITOLAK);
    assert.equal(info.bisaCobaLagi, false);
    assert.equal(info.bisaUlangOtomatis, false);
    assert.equal(info.dataLamaAman, false);
  });

  it('400: pesan menurut kode, letak di kontrol, tanpa tombol coba lagi', () => {
    const peta = {
      RENTANG_TIDAK_SAH: /Rentang tanggal tidak sah/,
      RENTANG_TERLALU_LEBAR: /100 hari/,
      TANGGAL_MASA_DEPAN: /sesudah hari ini/,
      MASUKAN_TIDAK_SAH: /tidak dikenali/,
    };
    Object.entries(peta).forEach(([kode, pola]) => {
      const info = klasifikasiGalatKinerja(galatHttp(400, { kode }));
      assert.equal(info.jenis, 'masukan_tidak_sah', kode);
      assert.equal(info.letak, 'kontrol', kode);
      assert.equal(info.bisaCobaLagi, false, kode);
      assert.match(info.pesan, pola, kode);
    });
    assert.match(klasifikasiGalatKinerja(galatHttp(400, { kode: 'ASING' })).pesan, /tidak dikenali/);
  });

  it('401 mengikuti penanganan sesi yang ada, 404 TIDAK_DITEMUKAN untuk semester, 404 tanpa kode berarti server belum memuat fitur', () => {
    assert.equal(klasifikasiGalatKinerja(galatHttp(401)).jenis, 'sesi_berakhir');
    assert.equal(klasifikasiGalatKinerja(galatHttp(401)).dataLamaAman, false);
    const semester = klasifikasiGalatKinerja(galatHttp(404, { kode: 'TIDAK_DITEMUKAN', msg: 'Semester tidak ditemukan.' }));
    assert.equal(semester.jenis, 'tidak_ditemukan');
    assert.match(semester.pesan, /Semester/);
    const belumAda = klasifikasiGalatKinerja(galatHttp(404, { error: 'Endpoint not found' }));
    assert.equal(belumAda.jenis, 'belum_tersedia');
    assert.equal(belumAda.bisaCobaLagi, false);
  });

  it('putus jaringan: boleh diulang otomatis; 500 biasa: tombol saja', () => {
    assert.equal(klasifikasiGalatKinerja(new Error('Network Error')).jenis, 'jaringan');
    assert.equal(klasifikasiGalatKinerja(new Error('Network Error')).bisaUlangOtomatis, true);
    const server = klasifikasiGalatKinerja(galatHttp(500));
    assert.equal(server.jenis, 'galat_server');
    assert.equal(server.bisaUlangOtomatis, false);
  });

  it('teks server asing tidak ikut tampil (pesan selalu baku Indonesia)', () => {
    const info = klasifikasiGalatKinerja(galatHttp(503, { kode: 'AUDIT_GAGAL', msg: 'Internal Server Error <html>' }));
    assert.doesNotMatch(info.pesan, /html|Internal/i);
  });
});

describe('galat dari server lewat pengamat nyata', () => {
  it('429 dengan Retry-After mencatat tenggat PER ENDPOINT; endpoint itu tidak menyentuh server lagi selama tenggat', async () => {
    const klien = klienTiruan(() => { throw galatHttp(429, { kode: 'BATAS_LAJU_DASHBOARD' }, { 'retry-after': '90' }); });
    await assert.rejects(() => ambilPeringkat(klien, {}), (g) => g.info.jenis === 'batas_laju' && g.info.tunggu === 90);
    const sisa = penyimpanTenggat.sisaDetik(CAKUPAN.kinerjaPeringkat);
    assert.ok(sisa > 85 && sisa <= 90, `sisa ${sisa}`);
    assert.equal(klien.panggilan.length, 1);
    await assert.rejects(() => ambilPeringkat(klien, { halaman: 2 }), (g) => g.info.jenis === 'batas_laju');
    assert.equal(klien.panggilan.length, 1, 'tidak ada permintaan Peringkat sesudah 429 selama tenggat');
  });

  it('429 Peringkat tidak menahan Kepatuhan, Perangkat Ajar, Tugas dan Penilaian, atau cakupan dashboard kepala lain', async () => {
    const klien = klienTiruan((jalur) => {
      if (jalur === JALUR_KINERJA.peringkat) throw galatHttp(429, { kode: 'BATAS_LAJU_DASHBOARD' }, { 'retry-after': '90' });
      return jalur === JALUR_KINERJA.kepatuhan ? ok([]) : { data: { data: null, meta: {} } };
    });
    await assert.rejects(() => ambilPeringkat(klien, {}));
    assert.equal(penyimpanTenggat.sisaDetik(CAKUPAN.semua), 0, 'cakupan global DK-A tidak dipasang');
    assert.equal(penyimpanTenggat.sisaDetik(CAKUPAN.kinerjaPerangkatAjar), 0);
    await ambilPerangkatAjar(klien);
    await ambilKepatuhan(klien, '2026-12-10');
    await ambilTugasPenilaian(klien, { dari: '2026-12-01', sampai: '2026-12-10' });
    assert.equal(klien.panggilan.length, 4, 'tiga endpoint lain tetap dilayani');
  });

  it('tenggat dashboard kepala lain (cakupan semua) tidak menahan Kinerja Guru, dan sebaliknya', async () => {
    penyimpanTenggat.catat(CAKUPAN.semua, 60, penyimpanKunciHasilTidakPasti.sesi());
    const klien = klienTiruan();
    await ambilKepatuhan(klien, '2026-12-10');
    assert.equal(klien.panggilan.length, 1);
  });

  it('tenggat endpoint habis (atau sesi berganti): permintaan boleh lagi', async () => {
    penyimpanTenggat.catat(CAKUPAN.kinerjaKepatuhan, 30, penyimpanKunciHasilTidakPasti.sesi());
    const klien = klienTiruan();
    await assert.rejects(() => ambilKepatuhan(klien, '2026-12-10'));
    penyimpanTenggat.bersihkan();
    await ambilKepatuhan(klien, '2026-12-10');
    assert.equal(klien.panggilan.length, 1);
  });

  it('503 AUDIT_GAGAL sesudah hasil sukses: galat tampil, tanpa pengulangan otomatis, data lama ditandai tidak aman', async () => {
    let n = 0;
    const klien = klienTiruan(() => {
      n += 1;
      if (n === 1) return ok([{ guru: { id: 1, nama: 'Aisyah Rahma' } }], { periode: { kosong: false } });
      throw galatHttp(503, { kode: 'AUDIT_GAGAL', msg: 'Audit gagal' });
    });
    const qc = new QueryClient();
    const opsi = untukUji(opsiPeringkat({ klien, userId: USER, masukan: { dari: '2026-12-01', sampai: '2026-12-10' } }));
    const pengamat = new QueryObserver(qc, opsi);
    pengamat.subscribe(() => {});
    await tungguSelesai(qc);
    assert.equal(pengamat.getCurrentResult().data.data.length, 1);
    await pengamat.refetch();
    await tungguSelesai(qc);
    const hasil = pengamat.getCurrentResult();
    assert.equal(hasil.isError, true);
    const info = infoGalatKinerja(hasil);
    assert.equal(info.jenis, 'audit_gagal');
    assert.equal(info.dataLamaAman, false);
    assert.equal(klien.panggilan.length, 2, 'audit gagal tidak diulang otomatis');
    pengamat.destroy();
    qc.clear();
  });

  it('403 hanya satu permintaan (tanpa pengulangan otomatis); putus jaringan diulang sekali', async () => {
    const k403 = klienTiruan(() => { throw galatHttp(403, { kode: 'AKSES_DITOLAK' }); });
    const qc = new QueryClient();
    const p = new QueryObserver(qc, untukUji(opsiKepatuhan({ klien: k403, userId: USER, tanggal: '2026-12-10' })));
    p.subscribe(() => {});
    await tungguSelesai(qc);
    await new Promise((r) => { setTimeout(r, 40); });
    assert.equal(k403.panggilan.length, 1);
    assert.equal(infoGalatKinerja(p.getCurrentResult()).tanpaAkses, true);
    p.destroy();

    const kJaringan = klienTiruan(() => { throw new Error('Network Error'); });
    const p2 = new QueryObserver(qc, untukUji(opsiKepatuhan({ klien: kJaringan, userId: USER, tanggal: '2026-12-11' })));
    p2.subscribe(() => {});
    for (let i = 0; i < 100 && kJaringan.panggilan.length < 2; i += 1) await new Promise((r) => { setTimeout(r, 10); });
    await tungguSelesai(qc);
    assert.equal(kJaringan.panggilan.length, 2);
    p2.destroy();
    qc.clear();
  });
});

describe('tab dan halaman: satu permintaan, hanya tab yang tampil', () => {
  const rentang = { dari: '2026-12-01', sampai: '2026-12-10' };

  /** Membuat empat pengamat NYATA seperti empat tab; hanya satu yang aktif pada satu waktu. */
  function empatPengamat(klien, qc, aktif) {
    const buat = {
      kepatuhan: () => opsiKepatuhan({ klien, userId: USER, tanggal: '2026-12-10', aktif: aktif === 'kepatuhan' }),
      peringkat: () => opsiPeringkat({ klien, userId: USER, masukan: { ...rentang, halaman: 1 }, aktif: aktif === 'peringkat' }),
      'perangkat-ajar': () => opsiPerangkatAjar({ klien, userId: USER, aktif: aktif === 'perangkat-ajar' }),
      'tugas-penilaian': () => opsiTugasPenilaian({ klien, userId: USER, masukan: rentang, aktif: aktif === 'tugas-penilaian' }),
    };
    return Object.fromEntries(Object.entries(buat).map(([nama, opsi]) => {
      const p = new QueryObserver(qc, untukUji(opsi()));
      p.subscribe(() => {});
      return [nama, p];
    }));
  }

  it('tab yang tidak tampil tidak meminta apa pun; tab yang tampil meminta satu kali', async () => {
    const klien = klienTiruan((jalur) => (jalur === JALUR_KINERJA.peringkat || jalur === JALUR_KINERJA.kepatuhan ? ok([]) : { data: { data: null, meta: {} } }));
    const qc = new QueryClient();
    const pengamat = empatPengamat(klien, qc, 'peringkat');
    await tungguSelesai(qc);
    assert.deepEqual(klien.panggilan.map((p) => p.jalur), [JALUR_KINERJA.peringkat]);
    Object.values(pengamat).forEach((p) => p.destroy());
    qc.clear();
  });

  it('setiap tab hanya meminta jalurnya sendiri', async () => {
    const jalurDari = { kepatuhan: JALUR_KINERJA.kepatuhan, peringkat: JALUR_KINERJA.peringkat, 'perangkat-ajar': JALUR_KINERJA.perangkatAjar, 'tugas-penilaian': JALUR_KINERJA.tugasPenilaian };
    for (const tab of Object.keys(jalurDari)) {
      const klien = klienTiruan((jalur) => ((jalur === JALUR_KINERJA.peringkat || jalur === JALUR_KINERJA.kepatuhan) ? ok([]) : { data: { data: null, meta: {} } }));
      const qc = new QueryClient();
      const pengamat = empatPengamat(klien, qc, tab);
      await tungguSelesai(qc);
      assert.deepEqual(klien.panggilan.map((p) => p.jalur), [jalurDari[tab]], tab);
      Object.values(pengamat).forEach((p) => p.destroy());
      qc.clear();
    }
  });

  it('satu permintaan per halaman peringkat; kembali ke halaman yang sama memakai cache', async () => {
    const klien = klienTiruan(() => ok([{ guru: { id: 1, nama: 'A' } }], { halaman: 1 }));
    const qc = new QueryClient();
    const masukan = (halaman) => ({ ...rentang, komponen: 'gabungan', urutan: 'terbaik', halaman, batas: 50 });
    const p = new QueryObserver(qc, untukUji(opsiPeringkat({ klien, userId: USER, masukan: masukan(1) })));
    p.subscribe(() => {});
    await tungguSelesai(qc);
    assert.equal(klien.panggilan.length, 1);
    p.setOptions(untukUji(opsiPeringkat({ klien, userId: USER, masukan: masukan(2) })));
    await tungguSelesai(qc);
    assert.equal(klien.panggilan.length, 2);
    assert.equal(klien.panggilan[1].params.halaman, 2);
    p.setOptions(untukUji(opsiPeringkat({ klien, userId: USER, masukan: masukan(1) })));
    await tungguSelesai(qc);
    assert.equal(klien.panggilan.length, 2, 'halaman 1 masih segar di cache');
    p.destroy();
    qc.clear();
  });

  it('mengubah komponen atau urutan adalah satu permintaan baru, bukan lebih', async () => {
    const klien = klienTiruan(() => ok([]));
    const qc = new QueryClient();
    const dasar = { ...rentang, komponen: 'gabungan', urutan: 'terbaik', halaman: 1, batas: 50 };
    const p = new QueryObserver(qc, untukUji(opsiPeringkat({ klien, userId: USER, masukan: dasar })));
    p.subscribe(() => {});
    await tungguSelesai(qc);
    p.setOptions(untukUji(opsiPeringkat({ klien, userId: USER, masukan: { ...dasar, komponen: 'keterisian' } })));
    await tungguSelesai(qc);
    p.setOptions(untukUji(opsiPeringkat({ klien, userId: USER, masukan: { ...dasar, komponen: 'keterisian', urutan: 'nama' } })));
    await tungguSelesai(qc);
    assert.equal(klien.panggilan.length, 3);
    p.destroy();
    qc.clear();
  });
});

describe('pembersih cache sesi mengosongkan keluarga kunci Kinerja Guru', () => {
  /** Penyimpan Redux tiruan dengan langganan nyata. */
  function penyimpanTiruan(pengguna) {
    let state = { user: pengguna };
    const pendengar = new Set();
    return {
      getState: () => state,
      subscribe: (fn) => { pendengar.add(fn); return () => pendengar.delete(fn); },
      ubah: (user) => { state = { user }; pendengar.forEach((fn) => fn()); },
    };
  }

  async function isiCache(qc, klien) {
    const rentang = { dari: '2026-12-01', sampai: '2026-12-10' };
    const opsi = [
      opsiKepatuhan({ klien, userId: USER, tanggal: '2026-12-10' }),
      opsiPeringkat({ klien, userId: USER, masukan: rentang }),
      opsiPerangkatAjar({ klien, userId: USER }),
      opsiTugasPenilaian({ klien, userId: USER, masukan: rentang }),
    ];
    const pengamat = opsi.map((o) => { const p = new QueryObserver(qc, untukUji(o)); p.subscribe(() => {}); return p; });
    await tungguSelesai(qc);
    return pengamat;
  }

  const klienIsi = () => klienTiruan((jalur) => (
    jalur === JALUR_KINERJA.perangkatAjar || jalur === JALUR_KINERJA.tugasPenilaian
      ? { data: { data: { per_guru: [{ guru: { id: 1, nama: 'Aisyah Rahma' } }] }, meta: {} } }
      : ok([{ guru: { id: 1, nama: 'Aisyah Rahma' }, peringkat: { gabungan: 1 } }])
  ));

  it('keluar: semua kunci Kinerja Guru dibuang dan tenggat sesi berakhir', async () => {
    const qc = new QueryClient();
    const klien = klienIsi();
    const pengamat = await isiCache(qc, klien);
    assert.equal(qc.getQueryCache().findAll({ queryKey: kunciKinerjaGuru(USER) }).length, 4);
    const toko = penyimpanTiruan({ userId: USER, accessToken: 'tkn' });
    let berakhir = 0;
    const lepas = pasangPembersihCacheSesi({ store: toko, queryClient: qc, saatBerakhir: () => { berakhir += 1; } });
    toko.ubah({ userId: null, accessToken: null });
    assert.equal(qc.getQueryCache().findAll({ queryKey: kunciKinerjaGuru(USER) }).length, 0);
    assert.equal(qc.getQueryCache().getAll().length, 0);
    assert.equal(berakhir, 1);
    lepas();
    pengamat.forEach((p) => p.destroy());
  });

  it('ganti akun atau persona (id pengguna berubah): cache akun sebelumnya dibuang', async () => {
    const qc = new QueryClient();
    const pengamat = await isiCache(qc, klienIsi());
    const toko = penyimpanTiruan({ userId: USER, accessToken: 'tkn' });
    const lepas = pasangPembersihCacheSesi({ store: toko, queryClient: qc });
    toko.ubah({ userId: 8, accessToken: 'tkn2' });
    assert.equal(qc.getQueryData(kunciPeringkat(USER, { dari: '2026-12-01', sampai: '2026-12-10' })), undefined);
    assert.equal(qc.getQueryData(kunciKepatuhan(USER, '2026-12-10')), undefined);
    assert.equal(qc.getQueryData(kunciPerangkatAjar(USER)), undefined);
    assert.equal(qc.getQueryData(kunciTugasPenilaian(USER, { dari: '2026-12-01', sampai: '2026-12-10' })), undefined);
    lepas();
    pengamat.forEach((p) => p.destroy());
  });

  it('pembaruan token pada akun yang sama tidak membuang cache', async () => {
    const qc = new QueryClient();
    const pengamat = await isiCache(qc, klienIsi());
    const toko = penyimpanTiruan({ userId: USER, accessToken: 'tkn' });
    const lepas = pasangPembersihCacheSesi({ store: toko, queryClient: qc });
    toko.ubah({ userId: USER, accessToken: 'tkn-baru' });
    assert.equal(qc.getQueryCache().findAll({ queryKey: kunciKinerjaGuru(USER) }).length, 4);
    lepas();
    pengamat.forEach((p) => p.destroy());
    qc.clear();
  });
});
