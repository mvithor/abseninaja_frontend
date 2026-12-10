import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buatLogDev, logDev } from './konsolDev.js';
import { buatResponseErrorInterceptor } from './axiosInterceptors.js';

const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

const konsolPerekam = () => {
  const catatan = [];
  return {
    catatan,
    konsol: {
      error: (...a) => catatan.push(['error', ...a]),
      info: (...a) => catatan.push(['info', ...a]),
      warn: (...a) => catatan.push(['warn', ...a]),
    },
  };
};

test('buatLogDev dengan DEV palsu meneruskan error, info, dan warn ke konsol', () => {
  const { catatan, konsol } = konsolPerekam();
  const log = buatLogDev(true, konsol);
  log.error('Response Error:', 'gagal');
  log.info('[socket] connected', 'abc');
  log.warn('[socket] reconnect_attempt', 2);
  assert.deepEqual(catatan, [
    ['error', 'Response Error:', 'gagal'],
    ['info', '[socket] connected', 'abc'],
    ['warn', '[socket] reconnect_attempt', 2],
  ]);
});

test('buatLogDev pada produksi palsu tidak mengeluarkan apa pun', () => {
  for (const dev of [false, undefined, null, 0]) {
    const { catatan, konsol } = konsolPerekam();
    const log = buatLogDev(dev, konsol);
    log.error('x');
    log.info('x');
    log.warn('x');
    assert.deepEqual(catatan, [], String(dev));
  }
});

test('logDev bawaan mengikuti import.meta.env.DEV: tanpa DEV (node uji) tidak mencetak ke konsol', (t) => {
  const galat = t.mock.method(console, 'error', () => {});
  const info = t.mock.method(console, 'info', () => {});
  const peringatan = t.mock.method(console, 'warn', () => {});
  logDev.error('a');
  logDev.info('b');
  logDev.warn('c');
  assert.equal(galat.mock.callCount() + info.mock.callCount() + peringatan.mock.callCount(), 0);
});

test('interceptor response bawaan tidak mencetak ke konsol pada produksi, tetapi tetap menolak galat dan logout paksa', async (t) => {
  const galatKonsol = t.mock.method(console, 'error', () => {});
  let keluar = 0;
  const onError = buatResponseErrorInterceptor({ forceLogout: () => { keluar += 1; }, getAccessToken: () => null });
  const galat = { config: { url: '/api/v1/admin-sekolah/siswa', headers: {} }, response: { status: 401 }, message: 'Unauthorized' };
  await assert.rejects(() => onError(galat), (e) => e === galat);
  assert.equal(keluar, 1);
  assert.equal(galatKonsol.mock.callCount(), 0);
});

test('logError yang disuntikkan tetap dipanggil dengan teks dan pesan semula', async () => {
  const dipanggil = [];
  const onError = buatResponseErrorInterceptor({
    forceLogout: () => {},
    getAccessToken: () => null,
    logError: (...a) => dipanggil.push(a),
  });
  const galat = { config: { url: '/x', headers: {} }, message: 'Network Error' };
  await assert.rejects(() => onError(galat), (e) => e === galat);
  assert.deepEqual(dipanggil, [['Response Error:', 'Network Error']]);
});

test('sambungan statis: axiosInterceptors, axiosInstance, dan socket tidak memanggil console langsung', () => {
  const interceptor = baca('./axiosInterceptors.js');
  const instans = baca('./axiosInstance.js');
  const soket = baca('./socket.js');
  for (const [nama, isi] of [['axiosInterceptors', interceptor], ['axiosInstance', instans], ['socket', soket]]) {
    assert.doesNotMatch(isi.replace(/\/\/.*$/gm, ''), /console\./, nama);
    assert.match(isi, /import \{ logDev \} from '\.\/konsolDev\.js'/, nama);
  }
  assert.match(interceptor, /logError = logDev\.error,/);
  assert.match(instans, /logDev\.error\('Request Error:', error\.message\)/);
  assert.match(soket, /logDev\.info\('\[socket\] connected'/);
  assert.match(soket, /logDev\.error\('\[socket\] connect_error'/);
  assert.match(soket, /logDev\.warn\('\[socket\] reconnect_attempt'/);
  assert.match(baca('./konsolDev.js'), /buatLogDev\(import\.meta\.env\?\.DEV\)/);
});
