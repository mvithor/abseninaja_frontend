// Pagar sesi pada `kirimUnggah`: unggahan yang dimulai satu sesi tidak boleh dikirim lagi oleh sesi lain.
// Yang dipakai sungguhan: penyimpan sesi, instance axios, dan interceptor keluar paksa.
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { kirimUnggah } from './unggah.js';
import { ekstrakInfoGalatUnggah } from './galatUnggah.js';
import { penyimpanKunciHasilTidakPasti } from './hasilTidakPasti.js';
import { buatRequestInterceptor, buatResponseErrorInterceptor } from './axiosInterceptors.js';

const JALUR = '/api/v1/admin-sekolah/identitas-sekolah/logo';
const galatHttp = (status, data, headers = {}) => Object.assign(new Error(`HTTP ${status}`), {
  response: { status, data, headers },
});
const sibuk = () => galatHttp(503, { kode: 'UNGGAHAN_SIBUK', msg: 'Pesan milik sesi lama' }, { 'retry-after': '5' });
const gantiSesi = () => penyimpanKunciHasilTidakPasti.bersihkan();

/** Aplikasi tiruan: token aktif, axios sungguhan, interceptor sungguhan, server lewat adapter. */
function aplikasi(jawab) {
  const keadaan = { token: 'A', kiriman: [], keluarPaksa: 0 };
  const forceLogout = () => { keadaan.keluarPaksa += 1; keadaan.token = null; gantiSesi(); };
  const klien = axios.create({
    adapter: async (config) => {
      keadaan.kiriman.push({ url: config.url, metode: config.method, auth: config.headers.Authorization ?? null });
      const hasil = await jawab(config, keadaan);
      if (hasil instanceof Error) {
        hasil.config = config;
        throw hasil;
      }
      return { status: 200, statusText: 'OK', headers: {}, config, data: {}, ...hasil };
    },
  });
  const getAccessToken = () => keadaan.token;
  klien.interceptors.request.use(buatRequestInterceptor({ getAccessToken, isTokenExpired: () => false, forceLogout }));
  klien.interceptors.response.use((r) => r, buatResponseErrorInterceptor({ forceLogout, getAccessToken, logError: () => {} }));
  return { keadaan, klien };
}

const unggah = (klien, opsi = {}) => {
  const status = [];
  const janji = kirimUnggah({ url: JALUR, data: new FormData(), klien, onStatus: (s) => status.push(s), ...opsi });
  return { status, janji };
};

const harusDibatalkanDiam = async ({ janji, status }) => {
  await assert.rejects(janji, (err) => {
    const info = ekstrakInfoGalatUnggah(err);
    assert.equal(info.dibatalkan, true);
    assert.equal(err.response, undefined, 'jawaban server milik sesi lama tidak diteruskan');
    assert.ok(!JSON.stringify([err.message, info]).includes('sesi lama'));
    return true;
  });
  assert.equal(status.filter((s) => s.tahap === 'gagal').length, 0);
  assert.equal(status.at(-1).tahap, 'dibatalkan');
  assert.equal(status.at(-1).pesan, '');
};

beforeEach(gantiSesi);

describe('kirimUnggah: pagar sesi', () => {
  it('ganti akun selama jeda: tidak ada kiriman kedua dan tidak ada keluar paksa', async () => {
    const app = aplikasi(async () => sibuk());
    const u = unggah(app.klien, { tunda: async () => { gantiSesi(); app.keadaan.token = 'B'; } });
    await harusDibatalkanDiam(u);
    assert.deepEqual(app.keadaan.kiriman.map((k) => k.auth), ['Bearer A']);
    assert.equal(app.keadaan.keluarPaksa, 0);
  });

  it('keluar tanpa akun pengganti: tidak ada permintaan tanpa token', async () => {
    const app = aplikasi(async (config) => (config.headers.Authorization ? sibuk() : galatHttp(401, {})));
    const u = unggah(app.klien, { tunda: async () => { gantiSesi(); app.keadaan.token = null; } });
    await harusDibatalkanDiam(u);
    assert.equal(app.keadaan.kiriman.length, 1);
    assert.equal(app.keadaan.keluarPaksa, 0);
  });

  it('diperiksa sesaat sebelum kirim: sesi berganti sesudah jeda selesai tetap tidak mengirim', async () => {
    const app = aplikasi(async () => sibuk());
    const status = [];
    const janji = kirimUnggah({
      url: JALUR, data: new FormData(), klien: app.klien, tunda: async () => {},
      onStatus: (s) => {
        status.push(s);
        if (s.tahap === 'mengirim' && s.percobaan === 2) { gantiSesi(); app.keadaan.token = 'B'; }
      },
    });
    await harusDibatalkanDiam({ janji, status });
    assert.equal(app.keadaan.kiriman.length, 1);
  });

  it('sesi berganti selagi kiriman pertama berjalan: galatnya tidak ditampilkan dan tidak ada jeda', async () => {
    for (const galat of [sibuk(), galatHttp(422, { msg: 'Pesan milik sesi lama' }), new Error('sesi lama putus')]) {
      const app = aplikasi(async (_c, keadaan) => { gantiSesi(); keadaan.token = 'B'; return galat; });
      let jeda = 0;
      const u = unggah(app.klien, { tunda: async () => { jeda += 1; } });
      await harusDibatalkanDiam(u);
      assert.equal(jeda, 0);
      assert.equal(app.keadaan.kiriman.length, 1);
    }
  });

  it('selama permintaan keluar masih berjalan (token belum dikosongkan) unggahan tidak dikirim ulang', async () => {
    const app = aplikasi(async (config) => (config.url === '/api/v1/logout' ? {} : sibuk()));
    const u = unggah(app.klien, { tunda: async () => { await app.klien.delete('/api/v1/logout'); } });
    await harusDibatalkanDiam(u);
    assert.deepEqual(app.keadaan.kiriman.map((k) => k.url), [JALUR, '/api/v1/logout']);
  });

  it('unggahan baru sesudah keluar lalu masuk tetap berjalan dan diulang seperti biasa', async () => {
    let ke = 0;
    const app = aplikasi(async (config) => {
      if (config.url === '/api/v1/logout') return {};
      ke += 1;
      return ke === 1 || ke === 3 ? sibuk() : { status: 201 };
    });
    await unggah(app.klien, { tunda: async () => {} }).janji;
    await app.klien.delete('/api/v1/logout');
    gantiSesi();
    app.keadaan.token = 'B';
    const res = await unggah(app.klien, { tunda: async () => {} }).janji;
    assert.equal(res.status, 201);
    assert.deepEqual(app.keadaan.kiriman.filter((k) => k.url === JALUR).map((k) => k.auth),
      ['Bearer A', 'Bearer A', 'Bearer B', 'Bearer B']);
  });

  it('jawaban sukses kiriman yang sudah sampai tetap diteruskan apa adanya', async () => {
    const app = aplikasi(async () => { gantiSesi(); return { status: 201, data: { msg: 'tersimpan' } }; });
    const res = await unggah(app.klien).janji;
    assert.equal(res.data.msg, 'tersimpan');
  });
});
