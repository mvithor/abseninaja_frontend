// FIT-W putaran 2 (SEDANG 5): GET konteks presensi (sesi terbatas SAJA) berbagi jatah baca dengan Hari Ini dan Riwayat, jadi
// ikut tenggat 429 yang sama, dua arah. Konteks umum, pengaturan admin, dan dasbor lain tidak ikut. Pencatat HTTP, hook
// `ambilKonteks` asli, kueri presensi asli, QueryClient asli; hanya klien HTTP dan jam (Date) yang ditiru.
import { Buffer } from 'node:buffer';
import { afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { AxiosError, AxiosHeaders } from 'axios';
import { QueryClient } from '@tanstack/react-query';
import { muatModulUji } from '../../utils/ujiKomponen.js';

const jwt = (isi) => `x.${Buffer.from(JSON.stringify(isi)).toString('base64url')}.y`;
const TOKEN_SAJA = jwt({ userId: 7, exp: 4102444800, aksesPresensiWeb: 'SAJA' });
const TOKEN_TAMBAHAN = jwt({ userId: 7, exp: 4102444800, aksesPresensiWeb: 'TAMBAHAN' });
const TOKEN_BIASA = jwt({ userId: 7, exp: 4102444800 });

const galat429 = (retryAfter = '30') => Object.assign(new Error('http'), {
  isAxiosError: true,
  response: { status: 429, data: { msg: 'Terlalu banyak permintaan presensi.', kode: 'BATAS_LAJU_PRESENSI' }, headers: { 'retry-after': retryAfter } },
});

let m;
let qc;
let permintaan;
let perilaku;
let klien;
const MS = 1000;

before(async () => {
  m = await muatModulUji({
    konteks: 'src/hooks/useKonteks.js',
    tenggat: 'src/apps/presensi-pegawai/tenggatPresensi.js',
    kueri: 'src/apps/presensi-pegawai/kueriPresensi.js',
  }, { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } });
});

beforeEach(() => {
  mock.timers.enable({ apis: ['Date'], now: 1_800_000_000_000 });
  m.tenggat.penyimpanTenggatPresensi.bersihkan();
  permintaan = [];
  perilaku = () => ({ data: { data: { persona: [], keadaan: 'BISA_MASUK', daftar: [] } } });
  klien = {
    get: async (url, opsi) => {
      permintaan.push({ url, params: opsi?.params });
      const nilai = perilaku(url);
      if (nilai instanceof Error) throw nilai;
      return nilai;
    },
  };
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => { mock.timers.reset(); qc.clear(); });

const ambil = (opsi) => qc.fetchQuery({ ...opsi, staleTime: 0, retry: false }).then(() => null, (g) => g);
const konteks = (token, userId = 7) => m.konteks.ambilKonteks(klien, token, userId).then(() => null, (g) => g);
const url = (i) => permintaan[i]?.url;
const KONTEKS_SAJA = '/api/v1/presensi-pegawai/konteks';

describe('konteks presensi (SAJA) dan bacaan layar berbagi tenggat', () => {
  it('429 dari layar menahan GET konteks presensi sampai tenggat habis', async () => {
    perilaku = () => galat429('30');
    assert.equal((await ambil(m.kueri.opsiHariIni(klien, 7))).status, 429);
    assert.equal(permintaan.length, 1);
    const galat = await konteks(TOKEN_SAJA);
    assert.equal(galat.status, 429);
    assert.equal(galat.cakupanTenggat, m.tenggat.cakupanBacaPresensi(7));
    assert.equal(permintaan.length, 1, 'tidak ada GET konteks presensi selama tenggat');
    mock.timers.tick(31 * MS);
    perilaku = () => ({ data: { data: { persona: [] } } });
    assert.equal(await konteks(TOKEN_SAJA), null);
    assert.equal(url(1), KONTEKS_SAJA);
  });

  it('429 dari konteks presensi diparse dengan parser yang sama dan menahan Hari Ini dan Riwayat', async () => {
    perilaku = () => galat429('20');
    const galat = await konteks(TOKEN_SAJA);
    assert.equal(galat.response.status, 429);
    assert.equal(url(0), KONTEKS_SAJA);
    assert.equal(m.tenggat.penyimpanTenggatPresensi.sisaDetik(m.tenggat.cakupanBacaPresensi(7)), 20);
    perilaku = () => ({ data: { data: { keadaan: 'BISA_MASUK', daftar: [] } } });
    const a = await ambil(m.kueri.opsiHariIni(klien, 7));
    const b = await ambil(m.kueri.opsiRiwayatSaya(klien, 7, '2026-12'));
    assert.equal(a.status, 429);
    assert.equal(b.status, 429);
    assert.equal(permintaan.length, 1, 'layar tidak mengirim GET selama tenggat dari konteks');
    mock.timers.tick(21 * MS);
    assert.equal(await ambil(m.kueri.opsiHariIni(klien, 7)), null);
    assert.equal(permintaan.length, 2);
  });

  it('Retry-After berbentuk tanggal HTTP dan tanpa header diparse seperti bacaan layar (bawaan 10 detik)', async () => {
    const tanggal = new Date(Date.now() + 45 * MS).toUTCString();
    perilaku = () => galat429(tanggal);
    await konteks(TOKEN_SAJA);
    const sisa = m.tenggat.penyimpanTenggatPresensi.sisaDetik(m.tenggat.cakupanBacaPresensi(7));
    assert.ok(sisa >= 44 && sisa <= 46, `sisa ${sisa}`);
    m.tenggat.penyimpanTenggatPresensi.bersihkan();
    perilaku = () => galat429('');
    await konteks(TOKEN_SAJA);
    assert.equal(m.tenggat.penyimpanTenggatPresensi.sisaDetik(m.tenggat.cakupanBacaPresensi(7)), 10);
  });

  it('akun lain tidak mewarisi tenggat konteks', async () => {
    perilaku = () => galat429('30');
    await konteks(TOKEN_SAJA, 7);
    perilaku = () => ({ data: { data: { persona: [] } } });
    assert.equal(await konteks(TOKEN_SAJA, 8), null);
    assert.equal(permintaan.length, 2);
  });
});

describe('yang tidak ikut tertahan', () => {
  it('konteks umum (bukan jalur presensi) tetap terpisah, dua arah: tidak menahan dan tidak ditahan', async () => {
    perilaku = () => galat429('30');
    await ambil(m.kueri.opsiHariIni(klien, 7));
    perilaku = () => ({ data: { data: { persona: [] } } });
    permintaan.length = 0;
    assert.equal(await konteks(TOKEN_BIASA), null, 'konteks umum jalan walau bacaan presensi tertahan');
    assert.equal(await konteks(TOKEN_TAMBAHAN), null, 'sesi TAMBAHAN memakai konteks umum');
    assert.deepEqual(permintaan.map((p) => p.url), ['/api/v1/konteks', '/api/v1/konteks']);
    // Sebaliknya: 429 konteks umum tidak memasang tenggat presensi.
    m.tenggat.penyimpanTenggatPresensi.bersihkan();
    perilaku = () => galat429('30');
    await konteks(TOKEN_BIASA);
    assert.equal(m.tenggat.penyimpanTenggatPresensi.sisaDetik(m.tenggat.cakupanBacaPresensi(7)), 0);
    perilaku = () => ({ data: { data: { keadaan: 'BISA_MASUK' } } });
    assert.equal(await ambil(m.kueri.opsiHariIni(klien, 7)), null);
  });

  it('pengaturan dan jam kerja admin saling terpisah dan terpisah dari bacaan pegawai; konteks presensi tidak menahan admin', async () => {
    perilaku = () => galat429('30');
    await konteks(TOKEN_SAJA);
    perilaku = () => ({ data: { data: { daftar: [] } } });
    permintaan.length = 0;
    const p = await ambil(m.kueri.opsiPengaturan(klien, 7));
    const j = await ambil(m.kueri.opsiJamKerja(klien, 7));
    assert.notEqual(p?.status, 429);
    assert.notEqual(j?.status, 429);
    assert.equal(permintaan.length, 2);
    perilaku = () => galat429('15');
    await ambil(m.kueri.opsiPengaturan(klien, 7));
    perilaku = () => ({ data: { data: { daftar: [] } } });
    permintaan.length = 0;
    assert.notEqual((await ambil(m.kueri.opsiJamKerja(klien, 7)))?.status, 429, 'jam kerja tidak ikut tertahan pengaturan');
    assert.equal(permintaan.length, 1);
  });

  it('cakupan dasbor lain (mis. Kinerja Guru) tidak ikut tertahan oleh bacaan presensi', async () => {
    const { buatPenyimpanTenggat } = await import('../kepala-sekolah/tenggat.js');
    const lain = buatPenyimpanTenggat();
    perilaku = () => galat429('30');
    await ambil(m.kueri.opsiHariIni(klien, 7));
    assert.equal(lain.sisaDetik('kinerja-peringkat'), 0);
    assert.equal(m.tenggat.penyimpanTenggatPresensi.sisaDetik('kinerja-peringkat'), 0);
  });
});

// Axios 1.x mengisi `error.status` DAN `error.response.status`: galat ASLI (bukan objek tiruan) harus dikenali sebagai galat
// mentah dan dibaca parser Retry-After yang sama, bukan dianggap "sudah diparse" karena `status` numerik.
describe('galat Axios ASLI (AxiosError dan AxiosHeaders)', () => {
  const galatAsli = (headers) => {
    const config = { url: '/api/v1/presensi-pegawai/konteks', headers: new AxiosHeaders() };
    const response = { status: 429, statusText: 'Too Many Requests', data: { msg: 'Terlalu banyak permintaan presensi.', kode: 'BATAS_LAJU_PRESENSI' }, headers: new AxiosHeaders(headers), config };
    return new AxiosError('Request failed with status code 429', AxiosError.ERR_BAD_REQUEST, config, {}, response);
  };
  const sisa = () => m.tenggat.penyimpanTenggatPresensi.sisaDetik(m.tenggat.cakupanBacaPresensi(7));

  it('kontrol: galat asli memang membawa status di dua tempat (alasan jalur lama keliru)', () => {
    const e = galatAsli({ 'Retry-After': '20' });
    assert.equal(e.status, 429);
    assert.equal(e.response.status, 429);
    assert.equal(e.response.headers.get('retry-after'), '20');
    assert.equal(Object.hasOwn(e, 'jedaMs'), false);
  });

  for (const [nama, headers, harapan] of [
    ['Retry-After 20 detik', { 'Retry-After': '20' }, 20],
    ['Retry-After tanggal HTTP 45 detik ke depan', () => ({ 'Retry-After': new Date(Date.now() + 45 * MS).toUTCString() }), 45],
    ['tanpa header: bawaan 10 detik', {}, 10],
  ]) {
    it(`konteks SAJA, ${nama}: tenggat ${harapan} detik dan tidak ada GET Hari Ini, Riwayat, maupun konteks sampai habis`, async () => {
      const header = typeof headers === 'function' ? headers() : headers;
      perilaku = () => galatAsli(header);
      const galat = await konteks(TOKEN_SAJA);
      assert.equal(galat.status, 429);
      assert.ok(Math.abs(sisa() - harapan) <= 1, `sisa ${sisa()} detik, harapan ${harapan}`);
      assert.equal(permintaan.length, 1);
      perilaku = () => ({ data: { data: { keadaan: 'BISA_MASUK', daftar: [], persona: [] } } });
      // Detik pertama (jalur lama salah mencatat 1 detik), detik kedua, lalu sedetik sebelum habis: semua bacaan tertahan tanpa GET.
      let berlalu = 0;
      for (const sasaran of [1, 2, harapan - 1]) {
        mock.timers.tick((sasaran - berlalu) * MS);
        berlalu = sasaran;
        assert.equal((await ambil(m.kueri.opsiHariIni(klien, 7)))?.status, 429, `Hari Ini pada detik ${sasaran}`);
        assert.equal((await ambil(m.kueri.opsiRiwayatSaya(klien, 7, '2026-12')))?.status, 429);
        assert.equal((await konteks(TOKEN_SAJA))?.status, 429);
      }
      assert.equal(permintaan.length, 1, 'tidak ada GET selama tenggat');
      mock.timers.tick((harapan + 1 - berlalu) * MS);
      assert.equal(await konteks(TOKEN_SAJA), null, 'sesudah tenggat GET dikirim lagi');
      assert.equal(permintaan.length, 2);
    });
  }

  it('lintas endpoint, arah layar ke konteks: AxiosError asli dari Hari Ini menahan GET konteks presensi', async () => {
    perilaku = () => galatAsli({ 'Retry-After': '20' });
    const galat = await ambil(m.kueri.opsiHariIni(klien, 7));
    assert.equal(galat.status, 429);
    assert.equal(galat.jedaMs, 20 * MS);
    assert.equal(sisa(), 20);
    perilaku = () => ({ data: { data: { persona: [] } } });
    assert.equal((await konteks(TOKEN_SAJA))?.status, 429);
    assert.equal(permintaan.length, 1);
  });

  it('lintas endpoint, arah konteks ke layar: AxiosError asli dari konteks menahan Hari Ini, Riwayat, rekap kepala', async () => {
    perilaku = () => galatAsli({ 'Retry-After': '20' });
    await konteks(TOKEN_SAJA);
    perilaku = () => ({ data: { data: { keadaan: 'BISA_MASUK', daftar: [] } } });
    for (const opsi of [m.kueri.opsiHariIni(klien, 7), m.kueri.opsiRiwayatSaya(klien, 7, '2026-12'), m.kueri.opsiRekap(klien, 7, '2026-12-12')]) {
      assert.equal((await ambil(opsi))?.status, 429);
    }
    assert.equal(permintaan.length, 1);
  });

  it('jalur galat yang sudah dinormalisasi tetap dipertahankan (jedaMs dari parser layar dipakai apa adanya)', async () => {
    perilaku = () => galatAsli({ 'Retry-After': '33' });
    await ambil(m.kueri.opsiHariIni(klien, 7));
    assert.equal(sisa(), 33);
    await m.tenggat.jalankanBacaDenganTenggat(m.tenggat.cakupanBacaPresensi(9), async () => {
      throw Object.assign(new Error('x'), { status: 429, jedaMs: 12 * MS });
    }).catch(() => {});
    assert.equal(m.tenggat.penyimpanTenggatPresensi.sisaDetik(m.tenggat.cakupanBacaPresensi(9)), 12);
  });

  it('galat Axios non-429 (500) dan jaringan putus tanpa respons tidak memasang tenggat', async () => {
    const config = { url: '/x', headers: new AxiosHeaders() };
    perilaku = () => new AxiosError('x', AxiosError.ERR_BAD_RESPONSE, config, {}, { status: 500, data: {}, headers: new AxiosHeaders(), config });
    await konteks(TOKEN_SAJA);
    perilaku = () => new AxiosError('Network Error', AxiosError.ERR_NETWORK, config, {});
    await konteks(TOKEN_SAJA);
    assert.equal(sisa(), 0);
  });
});
