// Adapter demo: cocok dengan rekaman, gagal tertutup, token tiruan, dan sambungan simulasi tulisan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { jwtDecode } from 'jwt-decode';
import {
  PESAN_TIDAK_ADA, PESAN_TIDAK_DISIMPAN, buatAdapter, buatToko,
} from './adapter.js';
import { buatKunci } from './kunci.js';
import { peranTersedia } from './peran.js';
import { CONTOH, sumberContoh } from './uji/contoh.js';

const buatKlien = (opsi = {}, baseURL = 'https://api.tiruan.test') => {
  const sumber = sumberContoh();
  const toko = buatToko(sumber);
  const klien = axios.create({ baseURL });
  klien.defaults.adapter = buatAdapter({ sumber, toko, jeda: 0, ...opsi });
  return { klien, toko };
};

const masuk = async (klien, email = 'guru@demo.example.com') => {
  const { data } = await klien.post('/api/v1/login', { email, password: 'demo' });
  klien.defaults.headers.common.Authorization = `Bearer ${data.accessToken}`;
  return data;
};

const galat = (janji) => janji.then(() => assert.fail('seharusnya ditolak'), (e) => e);

describe('kunci permintaan', () => {
  it('query diurutkan; parameter kosong, penghindar cache, dan awalan API dibuang', () => {
    const sama = 'GET /api/v1/daftar?a=1&b=2';
    assert.equal(buatKunci('get', 'https://x.test/be/api/v1/daftar/?b=2&a=1&c=&_=123', 'b=2&a=1&c=&_=123'), sama);
    assert.equal(buatKunci('GET', '/api/v1/daftar', 'a=1&b=2'), sama);
    assert.equal(buatKunci('GET', '/api/v1/x', 'id%5B%5D=2&id%5B%5D=1'), buatKunci('GET', '/api/v1/x', 'id[]=1&id[]=2'));
  });
});

describe('masuk dan token tiruan', () => {
  it('login rekaman mengisi setiap TOKEN-DIHAPUS dengan JWT dari klaim, exp jauh sesudah jam demo', async () => {
    const { klien } = buatKlien();
    const data = await masuk(klien);
    assert.equal(data.refreshToken, data.accessToken);
    assert.equal(data.sekolahNama, 'SMP Demo');
    const klaim = jwtDecode(data.accessToken);
    assert.equal(klaim.name, 'Guru Contoh');
    assert.equal(klaim.demo_peran, 'guru');
    assert.ok(klaim.exp > Date.parse('2030-01-01') / 1000);
  });

  it('login mobile menjawab token dan zona sekolah', async () => {
    const { klien } = buatKlien();
    const { data } = await klien.post('/api/v1/mobile/auth/login', { email: 'guru@demo.example.com', password: 'demo' });
    assert.equal(data.sekolahTimezone, 'Asia/Jakarta');
    assert.equal(jwtDecode(data.accessToken).demo_peran, 'guru');
  });

  it('dua peran dengan email sama: peran dari tombol yang dipakai', async () => {
    const { klien, toko } = buatKlien();
    toko.pilih('admin-ppdb');
    const data = await masuk(klien, 'admin@demo.example.com');
    assert.equal(jwtDecode(data.accessToken).demo_peran, 'admin-ppdb');
  });

  it('email yang tidak terekam ditolak 401 tanpa token', async () => {
    const { klien } = buatKlien();
    const e = await galat(klien.post('/api/v1/login', { email: 'lain@demo.example.com', password: 'x' }));
    assert.equal(e.response.status, 401);
    assert.equal(e.response.data.accessToken, undefined);
  });
});

describe('GET dari rekaman', () => {
  it('cocok walau urutan parameter beda dan ada parameter kosong; token di data ikut diisi', async () => {
    const { klien } = buatKlien();
    const { accessToken } = await masuk(klien);
    const { data } = await klien.get('/api/v1/daftar', { params: { a: 1, c: '', b: 2 } });
    assert.deepEqual(data.data, [1, 2]);
    assert.equal(data.token, accessToken);
  });

  it('peran mengikuti token; data admin tidak tercampur data guru', async () => {
    const { klien } = buatKlien();
    await masuk(klien, 'admin@demo.example.com');
    assert.equal((await klien.get('/api/v1/daftar?b=2&a=1')).data.data, 'admin');
  });

  it('saringan lain atau jalur tidak terekam: 404, bukan data pengganti', async () => {
    const { klien } = buatKlien();
    await masuk(klien);
    for (const url of ['/api/v1/daftar?a=1&b=3', '/api/v1/daftar', '/api/v1/tidak-ada']) {
      const e = await galat(klien.get(url));
      assert.equal(e.response.status, 404, url);
      assert.equal(e.response.data.msg, PESAN_TIDAK_ADA);
    }
  });

  it('tanpa sesi sama sekali: 404, tetap tanpa jaringan', async () => {
    const { klien } = buatKlien({}, '');
    assert.equal((await galat(klien.get('/api/v1/konteks'))).response.status, 404);
  });

  it('jawaban yang diubah pemanggil tidak mengubah rekaman', async () => {
    const { klien } = buatKlien();
    await masuk(klien);
    (await klien.get('/api/v1/daftar?a=1&b=2')).data.data.push(3);
    assert.deepEqual((await klien.get('/api/v1/daftar?a=1&b=2')).data.data, [1, 2]);
  });

  it('berkas biner: Blob bertipe rekaman dengan nama unduhan', async () => {
    const { klien } = buatKlien();
    await masuk(klien);
    const r = await klien.get('/api/v1/berkas/1', { responseType: 'blob' });
    assert.equal(r.data.type, 'application/pdf');
    assert.equal(await r.data.text(), '%PDF-contoh');
    assert.equal(r.headers['content-disposition'], 'attachment; filename="Contoh.pdf"');
  });

  it('galat pada permintaan blob berbentuk Blob, seperti dari server', async () => {
    const { klien } = buatKlien();
    await masuk(klien);
    const e = await galat(klien.get('/api/v1/berkas/9', { responseType: 'blob' }));
    assert.equal(JSON.parse(await e.response.data.text()).msg, PESAN_TIDAK_ADA);
  });

  it('validateStatus dipatuhi (klien verifikasi menerima 404 sebagai jawaban)', async () => {
    const { klien } = buatKlien();
    const r = await klien.get('/api/v1/public/verifikasi-dokumen/X', { validateStatus: (s) => s === 404 });
    assert.equal(r.status, 404);
  });

  it('permintaan yang dibatalkan tidak dijawab', async () => {
    const { klien } = buatKlien();
    const c = new AbortController();
    c.abort();
    assert.ok(axios.isCancel(await galat(klien.get('/api/v1/konteks', { signal: c.signal }))));
  });
});

describe('tulisan', () => {
  it('tanpa simulasi: semua tulisan ditolak 422 "Mode demo: tidak disimpan"', async () => {
    const { klien } = buatKlien();
    await masuk(klien);
    for (const kirim of [() => klien.post('/api/v1/x', {}), () => klien.put('/api/v1/x', {}), () => klien.patch('/api/v1/x', {}), () => klien.delete('/api/v1/x')]) {
      const e = await galat(kirim());
      assert.equal(e.response.status, 422);
      assert.equal(e.response.data.msg, PESAN_TIDAK_DISIMPAN);
    }
  });

  it('keluar dijawab 200', async () => {
    const { klien } = buatKlien();
    await masuk(klien);
    assert.equal((await klien.post('/api/v1/logout')).status, 200);
  });

  it('simulasi menerima jalur, query, badan, peran, dan toko; GET sesudahnya mencerminkan perubahan', async () => {
    let diterima;
    const tanganiTulis = ({ toko, ...sisa }) => {
      diterima = sisa;
      const lama = toko.ambil('/api/v1/daftar', { b: 2, a: 1 });
      toko.ganti('/api/v1/daftar', 'a=1&b=2', { ...lama, data: [...lama.data, sisa.badan.nilai] });
      return { status: 201, data: { msg: 'Tersimpan.' } };
    };
    const { klien } = buatKlien({ tanganiTulis });
    await masuk(klien);
    const r = await klien.post('/api/v1/daftar?z=9', { nilai: 3 });
    assert.equal(r.status, 201);
    assert.deepEqual(diterima, { metode: 'POST', jalur: '/api/v1/daftar', query: 'z=9', badan: { nilai: 3 }, peran: 'guru' });
    assert.deepEqual((await klien.get('/api/v1/daftar?a=1&b=2')).data.data, [1, 2, 3]);
  });

  it('toko.semua mengembalikan jawaban GET berawalan jalur, tanpa berkas; ganti membuat entri baru', async () => {
    let hasil;
    const tanganiTulis = ({ toko }) => {
      toko.ganti('/api/v1/daftar/baru', '', { ok: true });
      hasil = toko.semua('/api/v1/');
      return { status: 200, data: {} };
    };
    const { klien } = buatKlien({ tanganiTulis });
    await masuk(klien);
    await klien.post('/api/v1/x', {});
    assert.deepEqual(hasil.map((h) => h.jalur), ['/api/v1/konteks', '/api/v1/daftar', '/api/v1/daftar/baru']);
    assert.deepEqual((await klien.get('/api/v1/daftar/baru')).data, { ok: true });
  });

  it('simulasi yang menjawab null atau melempar jatuh ke "tidak disimpan"', async (t) => {
    t.mock.method(console, 'error', () => {});
    for (const tanganiTulis of [() => null, () => { throw new Error('rusak'); }]) {
      const { klien } = buatKlien({ tanganiTulis });
      await masuk(klien);
      assert.equal((await galat(klien.post('/api/v1/x', {}))).response.data.msg, PESAN_TIDAK_DISIMPAN);
    }
  });
});

describe('tombol peran', () => {
  it('hanya peran yang rekamannya ada, mengikuti urutan peran.json', () => {
    const daftar = [{ peran: 'kepala-sekolah' }, { peran: 'guru' }, { peran: 'kantin' }];
    assert.deepEqual(peranTersedia(daftar, ['guru', 'kepala-sekolah']).map((b) => b.peran), ['kepala-sekolah', 'guru']);
    assert.deepEqual(peranTersedia(daftar, []), []);
    assert.ok(CONTOH.guru);
  });
});
