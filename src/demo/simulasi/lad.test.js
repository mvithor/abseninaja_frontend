// Halaman Kelas Saya menyegarkan diri saat dibuka (sinkron kelas dan kehadiran). Di demo itu harus tenang, diuji dengan
// adapter dan penyegar asli halamannya.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import axios from 'axios';
import { buatAdapter } from '../adapter.js';
import { tanganiTulis } from './index.js';
import { buatPenyegar } from '../../apps/guru-lad/kehadiran/segarkan.js';
import { perluMuatUlang, ringkasHasil } from '../../apps/guru-lad/sinkron/sinkron.js';

const rekaman = { peran: 'guru', login: { email: 'g@demo.example.com', klaim: {}, badan: {} }, jawaban: [] };

// Jalurnya dibaca dari halaman aslinya: jalur karangan di uji pernah meloloskan penangan yang salah alamat.
const [, DASAR] = /const DASAR = '([^']+)'/.exec(readFileSync(new URL('../../apps/guru-lad/api.js', import.meta.url), 'utf8'));

async function klienGuru() {
  const adapter = buatAdapter({ sumber: { daftarPeran: () => ['guru'], muat: async () => rekaman }, tanganiTulis, jeda: 0 });
  const klien = axios.create({ adapter });
  await klien.post('/api/v1/login', { email: 'g@demo.example.com', password: 'demo' });
  return klien;
}

test('sinkron otomatis dijawab tenang; sinkron yang diminta lewat tombol tetap "tidak disimpan"', async () => {
  const klien = await klienGuru();
  const { data } = await klien.post(`${DASAR}/absenin/sinkron`, { paksa: false });
  assert.equal(perluMuatUlang(data), false);
  assert.deepEqual(ringkasHasil(data), { belumSelesai: false, gagal: [], menunggu: [], peringatan: [] });
  await assert.rejects(
    klien.post(`${DASAR}/absenin/sinkron`, { paksa: true }),
    (e) => e.response.status === 422 && e.response.data.msg === 'Mode demo: tidak disimpan',
  );
});

test('penyegaran kehadiran tidak menampilkan catatan apa pun', async () => {
  const klien = await klienGuru();
  const penyegar = buatPenyegar({
    kirim: async () => (await klien.post(`${DASAR}/kelas/7/kehadiran/segarkan`, {})).data,
    sinkronPaksa: async () => null,
    muatUlang: () => {},
    sesi: () => 1,
  });
  await penyegar.jalankan();
  assert.equal(penyegar.keadaan().catatan, null);
  assert.equal(penyegar.keadaan().henti, false);
});
