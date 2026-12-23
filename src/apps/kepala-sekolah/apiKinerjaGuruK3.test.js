// Kinerja Guru K3 pada lapisan API: hari_berjalan sejajar data, 503 SEDANG_DIPROSES / DASHBOARD_SIBUK, dan tenggat.
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CAKUPAN_KINERJA, adalahKunciKinerja, ambilKepatuhan, ambilPeringkat, ambilSemester, klasifikasiGalatKinerja, kunciSemester, opsiSemester,
} from './apiKinerjaGuru.js';
import { penyimpanTenggat } from './tenggat.js';

const galatHttp = (status, data, headers) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers } });
beforeEach(() => { penyimpanTenggat.bersihkan(); });
afterEach(() => { penyimpanTenggat.bersihkan(); });

describe('hari_berjalan', () => {
  it('kepatuhan meneruskan hari_berjalan (kunci tingkat atas, sejajar data)', async () => {
    const hb = { tanggal: '2026-12-15', status: 'sementara', data: [] };
    const klien = { get: async () => ({ data: { data: [], meta: { status: 'belum_dicatat' }, hari_berjalan: hb } }) };
    const r = await ambilKepatuhan(klien, undefined);
    assert.deepEqual(r.hari_berjalan, hb);
    assert.deepEqual(r.data, []);
  });

  it('tanpa hari_berjalan (server lama): kunci tidak ada, bentuk lama utuh', async () => {
    const klien = { get: async () => ({ data: { data: [], meta: {} } }) };
    const r = await ambilKepatuhan(klien, undefined);
    assert.equal('hari_berjalan' in r, false);
  });

  it('hari_berjalan yang bukan objek diabaikan', async () => {
    const klien = { get: async () => ({ data: { data: [], meta: {}, hari_berjalan: 'x' } }) };
    assert.equal('hari_berjalan' in await ambilKepatuhan(klien, undefined), false);
  });
});

describe('503 pada bacaan berat', () => {
  it('SEDANG_DIPROSES: layanan sementara, bisa coba lagi, membawa Retry-After', () => {
    const info = klasifikasiGalatKinerja(galatHttp(503, { kode: 'SEDANG_DIPROSES' }, { 'retry-after': '7' }));
    assert.equal(info.jenis, 'layanan_sementara');
    assert.equal(info.bisaCobaLagi, true);
    assert.equal(info.dataLamaAman, true);
    assert.equal(info.tunggu, 7);
  });

  it('DASHBOARD_SIBUK: sama, dan Retry-After mengunci Coba lagi pada endpoint itu saja', async () => {
    const klien = { get: async () => { throw galatHttp(503, { kode: 'DASHBOARD_SIBUK' }, { 'retry-after': '9' }); } };
    await assert.rejects(() => ambilPeringkat(klien, { dari: '2026-12-01', sampai: '2026-12-10' }), (g) => g.info.jenis === 'layanan_sementara' && g.info.tunggu === 9);
    assert.ok(penyimpanTenggat.sisaDetik(CAKUPAN_KINERJA.peringkat) > 0);
    assert.equal(penyimpanTenggat.sisaDetik(CAKUPAN_KINERJA.tugasPenilaian), 0);
  });

  it('503 tanpa Retry-After: tidak mengunci apa pun', async () => {
    const klien = { get: async () => { throw galatHttp(503, { kode: 'SEDANG_DIPROSES' }); } };
    await assert.rejects(() => ambilPeringkat(klien, { dari: '2026-12-01', sampai: '2026-12-10' }));
    assert.equal(penyimpanTenggat.sisaDetik(CAKUPAN_KINERJA.peringkat), 0);
  });
});

describe('semester aktif untuk pilihan periode', () => {
  it('kunci di keluarga Kinerja Guru (dibuang saat halaman lepas) memuat id pengguna', () => {
    const kunci = kunciSemester(7);
    assert.deepEqual(kunci, ['kepala-sekolah', 7, 'kinerja-guru', 'semester']);
    assert.equal(adalahKunciKinerja(kunci), true);
  });

  it('satu GET /ringkasan tanpa parameter; 403 dikenali sebagai akses ditolak', async () => {
    const panggilan = [];
    const klien = { get: async (jalur, opsi) => { panggilan.push([jalur, opsi]); return { data: { data: { semester: { tanggal_mulai: '2026-07-13' } }, meta: {} } }; } };
    const r = await ambilSemester(klien);
    assert.deepEqual(panggilan, [['/api/v1/kepala-sekolah/ringkasan', undefined]]);
    assert.equal(r.data.semester.tanggal_mulai, '2026-07-13');
    const ditolak = { get: async () => { throw galatHttp(403, {}); } };
    await assert.rejects(() => ambilSemester(ditolak), (g) => g.info.jenis === 'akses_ditolak' && g.info.tanpaAkses === true);
  });

  it('opsi: tidak aktif tanpa pengguna', () => {
    assert.equal(opsiSemester({ klien: {}, userId: null }).enabled, false);
    assert.equal(opsiSemester({ klien: {}, userId: 7 }).enabled, true);
  });
});
