// FIT-W putaran 2 (SEDANG 5): GET konteks presensi (sesi terbatas SAJA) berbagi jatah baca dengan Hari Ini dan Riwayat, jadi
// ikut tenggat 429 yang sama, dua arah. Konteks umum, pengaturan admin, dan dasbor lain tidak ikut. Pencatat HTTP, hook
// `ambilKonteks` asli, kueri presensi asli, QueryClient asli; hanya klien HTTP dan jam (Date) yang ditiru.
import { Buffer } from 'node:buffer';
import { afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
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
