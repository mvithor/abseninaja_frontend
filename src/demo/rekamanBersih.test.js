// Penjaga rekaman yang ikut diterbitkan di situs demo: lulus PEMERIKSA dan tanpa surel di luar domain contoh.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { periksaHasil } from '../../skrip/demo/periksa.mjs';

test('rekaman dan berkas demo tanpa temuan dan tanpa surel di luar demo.example', async () => {
  const hasil = await periksaHasil(fileURLToPath(new URL('.', import.meta.url)));
  assert.deepEqual(hasil.temuan, []);
  assert.deepEqual(hasil.domain.filter((d) => !d.startsWith('demo.example')), []);
});

// Jalur cerita yang butuh `?sesi=` membuka "Sesi tidak ditemukan".
test('tidak ada cerita yang membuka halaman isi absensi tanpa sesinya', async () => {
  const { default: cerita } = await import('./cerita.json', { with: { type: 'json' } });
  assert.deepEqual(cerita.filter((c) => /\/isi-absensi(?!.*[?&]sesi=)/.test(c.jalur)).map((c) => c.id), []);
});
