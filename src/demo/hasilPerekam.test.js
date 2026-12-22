// Adapter membaca hasil perekam apa adanya: rekaman di sini dibuat lewat `skrip/demo/format.mjs`. Data karangan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import axios from 'axios';
import { Gudang, fiturDari } from '../../skrip/demo/format.mjs';
import { buatAdapter, tokoSimulasi } from './adapter.js';
import { buatKunci } from './kunci.js';
import { ubahRekaman } from './simulasi/bantu.js';
import { peranDariHeader } from './token.js';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (klaim) => `${b64({ alg: 'HS256' })}.${b64({ ...klaim, iat: 1, exp: 2 })}.tandaasli`;

const PENYAJI = 'http://localhost:5136';
const FOTO = `${PENYAJI}/tampil/0f1e2d3c4b5a69788796a5b4/foto%20anak.png`;
const RAPOR = `${PENYAJI}/lama/rapor.pdf`;
const BERTANDA = 'https://berkas.contoh.example.com/surat.pdf?sig=abc123&Expires=111&versi=2';
const HILANG = `${PENYAJI}/tampil/000000000000000000000000/tidak-terekam.png`;
const LUAR = 'https://berita.contoh.example.com/a?id=1';
const API = 'http://localhost:5135/api/v1';

function rekamanWali() {
  const gudang = new Gudang();
  const catat = (url, data) => gudang.catat({ url, status: 200, tipe: 'application/json', isi: Buffer.from(JSON.stringify(data)) });
  catat(`${API}/wali/beranda`, { data: {
    foto_url: FOTO, rapor: { url: RAPOR }, lampiran: [BERTANDA], tanpa: HILANG, link_berita: LUAR,
    unduh: `${API}/wali/dokumen/1/file`,
  } });
  catat(`${API}/wali/dokumen?token=rahasia-sekali&z=2&a=1`, { data: 'dokumen' });
  catat(`${API}/wali/akses?tiket=1&token=${jwt({ a: 1 })}`, { data: 'akses' });
  for (const [url, isi, tipe] of [[FOTO, 'png', 'image/png'], [RAPOR, 'rapor', 'application/pdf'], [BERTANDA, 'surat', 'application/pdf']]) {
    gudang.catatLuar({ url, status: 200, tipe, isi: Buffer.from(isi) });
  }
  const rekaman = gudang.hasil({
    peran: 'wali',
    login: { email: 'wali@contoh.sch.id', badan: {
      accessToken: jwt({ userId: 9, role: 'wali siswa', foto: FOTO }), refreshToken: jwt({ a: 1 }), logo_url: FOTO,
    } },
    loginMobile: { email: 'wali@contoh.sch.id', badan: {
      accessToken: jwt({ userId: 9, role: 'wali siswa', aud: 'mobile', foto: FOTO }), sekolahTimezone: 'Asia/Jayapura',
      email: 'wali@contoh.sch.id', anak: [{ nama: 'Anak Contoh', foto_url: FOTO }],
    } },
  });
  return { rekaman, berkas: gudang.berkas };
}

function pasang(ubah = (r) => r) {
  const { rekaman, berkas } = rekamanWali();
  const isiRekaman = ubah(JSON.parse(JSON.stringify(rekaman)));
  const sumber = {
    daftarPeran: () => ['wali'],
    muat: async () => structuredClone(isiRekaman),
    alamatBerkas: (nama) => (berkas.has(nama) ? `https://demo.example.com/assets/${nama}` : null),
    muatBerkas: async (nama) => (berkas.has(nama) ? new Blob([berkas.get(nama)]) : null),
  };
  const klien = axios.create({ adapter: buatAdapter({ sumber, jeda: 0 }) });
  const aset = (url) => sumber.alamatBerkas(rekaman.berkasLuar.find((b) => b.url === url).berkas);
  return { klien, rekaman, aset };
}

const masuk = (klien, jalur) => klien.post(jalur, { email: 'wali@contoh.sch.id', password: 'demo' });

test('bentuk perekam: rahasia terhapus, berkasLuar dan loginMobile ada', () => {
  const { rekaman } = rekamanWali();
  assert.equal(rekaman.berkasLuar.length, 3);
  assert.ok(rekaman.berkasLuar.some((b) => b.url.includes('sig=DIHAPUS')));
  assert.equal(rekaman.loginMobile.badan.accessToken, 'TOKEN-DIHAPUS');
  assert.ok(!JSON.stringify(rekaman).includes('rahasia-sekali'));
});

test('masuk mobile wali memutar loginMobile dengan token demo', async () => {
  const { klien, aset } = pasang();
  await masuk(klien, '/api/v1/login');
  const { data } = await masuk(klien, '/api/v1/mobile/auth/login');
  assert.equal(data.sekolahTimezone, 'Asia/Jayapura');
  assert.equal(data.anak[0].nama, 'Anak Contoh');
  assert.equal(data.anak[0].foto_url, aset(FOTO));
  assert.equal(peranDariHeader(data.accessToken), 'wali');
  const klaim = JSON.parse(Buffer.from(data.accessToken.split('.')[1], 'base64url'));
  assert.equal(klaim.aud, 'mobile');
  assert.equal(klaim.foto, aset(FOTO));
});

test('tanpa loginMobile yang berhasil, masuk mobile tetap dijawab', async () => {
  const { klien } = pasang((r) => ({ ...r, loginMobile: { email: r.login.email, badan: { msg: 'ditolak' }, klaim: {} } }));
  const { data } = await masuk(klien, '/api/v1/mobile/auth/login');
  assert.equal(peranDariHeader(data.accessToken), 'wali');
  assert.equal(data.sekolahTimezone, 'Asia/Jakarta');
});

test('alamat berkas luar diganti aset situs; yang tak terekam dari komputer perekam dikosongkan', async () => {
  const { klien, aset } = pasang();
  const login = await masuk(klien, '/api/v1/login');
  assert.equal(login.data.logo_url, aset(FOTO));
  assert.equal(JSON.parse(Buffer.from(login.data.accessToken.split('.')[1], 'base64url')).foto, aset(FOTO));
  const { data } = await klien.get('/api/v1/wali/beranda');
  const sig = 'https://berkas.contoh.example.com/surat.pdf?sig=DIHAPUS&Expires=111&versi=2';
  assert.deepEqual(data.data, {
    foto_url: aset(FOTO), rapor: { url: aset(RAPOR) }, lampiran: [aset(sig)], tanpa: '', link_berita: LUAR,
    unduh: '/api/v1/wali/dokumen/1/file',
  });
  assert.ok(!JSON.stringify([login.data, data]).includes('localhost'));
});

test('unduhan lewat klien HTTP ke alamat aset atau alamat asli dijawab dari berkas, tanpa jaringan', async () => {
  const { klien, aset } = pasang();
  await masuk(klien, '/api/v1/login');
  for (const alamat of [aset(RAPOR), RAPOR]) {
    const r = await klien.get(alamat, { responseType: 'blob' });
    assert.equal(await r.data.text(), 'rapor');
    assert.equal(r.data.type, 'application/pdf');
  }
  // Tanda tangan dan masa berlaku lain tetap berkas yang sama; `versi` lain bukan.
  const lain = await klien.get('https://berkas.contoh.example.com/surat.pdf?versi=2&Expires=999&sig=zzz', { responseType: 'blob' });
  assert.equal(await lain.data.text(), 'surat');
  await assert.rejects(klien.get('https://berkas.contoh.example.com/surat.pdf?versi=3&sig=zzz'), (g) => g.response.status === 404);
});

test('query: urutan sama dengan perekam, dan nilai tanda tangan tidak memutus pencocokan', async () => {
  const { klien, rekaman } = pasang();
  await masuk(klien, '/api/v1/login');
  assert.ok(rekaman.jawaban.some((j) => j.query === 'a=1&token=DIHAPUS&z=2'));
  assert.equal((await klien.get('/api/v1/wali/dokumen?z=2&a=1&token=nilai-lain')).data.data, 'dokumen');
  assert.equal((await klien.get('/api/v1/wali/dokumen', { params: { token: 'DIHAPUS', a: 1, z: 2 } })).data.data, 'dokumen');
  assert.equal((await klien.get('/api/v1/wali/akses', { params: { token: 'x.y.z', tiket: 1 } })).data.data, 'akses');
  await assert.rejects(klien.get('/api/v1/wali/dokumen?a=2&z=2&token=x'), (g) => g.response.status === 404);
});

test('alamat aset yang dikirim balik lewat simpanan tiruan tidak dikosongkan', async () => {
  // Di peramban alamat berkas demo berbentuk `blob:`.
  const { rekaman, berkas } = rekamanWali();
  const aset = (nama) => `blob:http://localhost:4173/1f2e#${nama}`;
  // Seperti di peramban: alamat baru ada sesudah `siapkanBerkas` ditunggu.
  const alamat = new Map();
  const sumber = {
    daftarPeran: () => ['wali'], muat: async () => structuredClone(rekaman),
    siapkanBerkas: async (daftar) => {
      await null;
      daftar.forEach((b) => alamat.set(b.berkas, aset(b.berkas)));
    },
    alamatBerkas: (nama) => alamat.get(nama) ?? null,
    muatBerkas: async (nama) => (berkas.has(nama) ? new Blob([nama]) : null),
  };
  const tanganiTulis = ({ badan }) => ({ status: 200, data: badan });
  const klien = axios.create({ adapter: buatAdapter({ sumber, tanganiTulis, jeda: 0 }) });
  await masuk(klien, '/api/v1/login');
  const lampiran = aset(rekaman.berkasLuar[0].berkas);
  const { data } = await klien.post('/api/v1/wali/anak/1/perizinan', { lampiran });
  assert.equal(data.lampiran, lampiran);
  // Dengan `baseURL` pun alamat `blob:` tetap dikenali.
  const berbasis = axios.create({ adapter: klien.defaults.adapter, baseURL: 'https://api.example.com' });
  const unduhan = await berbasis.get(lampiran, { responseType: 'blob' });
  assert.equal(await unduhan.data.text(), rekaman.berkasLuar[0].berkas);
});

test('berkas peraga PMB: nama dari alamat, yang belum ada memakai peraga umum', async () => {
  const ada = new Set(['berkas-peraga/umum.pdf', 'berkas-peraga/ijazah.pdf']);
  const aset = (nama) => `https://demo.example.com/assets/${nama.replace('/', '-')}`;
  const url = (nama) => `https://demo.abseninaja.com/berkas-peraga/${nama}`;
  const gudang = new Gudang();
  gudang.catat({ url: `${API}/wali/berkas`, status: 200, tipe: 'application/json', isi: Buffer.from(JSON.stringify({
    ijazah: url('ijazah.pdf'), kk: url('kartu-keluarga.pdf'), lain: 'https://demo.abseninaja.com/panduan.pdf',
  })) });
  // Situs yang menjawab halaman apa pun untuk alamat itu tidak boleh mengalahkan berkas peraga.
  gudang.catatLuar({ url: url('ijazah.pdf'), status: 200, tipe: 'text/html', isi: Buffer.from('<html>') });
  const rekaman = gudang.hasil({ peran: 'wali', login: { email: 'wali@contoh.sch.id', badan: { accessToken: jwt({ userId: 9 }) } } });
  const sumber = {
    daftarPeran: () => ['wali'], muat: async () => structuredClone(rekaman),
    alamatBerkas: (nama) => (ada.has(nama) ? aset(nama) : null),
    muatBerkas: async (nama) => (ada.has(nama) ? new Blob([nama]) : null),
  };
  const klien = axios.create({ adapter: buatAdapter({ sumber, jeda: 0 }) });
  await masuk(klien, '/api/v1/login');
  const { data } = await klien.get('/api/v1/wali/berkas');
  assert.deepEqual(data, {
    ijazah: aset('berkas-peraga/ijazah.pdf'), kk: aset('berkas-peraga/umum.pdf'),
    lain: 'https://demo.abseninaja.com/panduan.pdf',
  });
  for (const [alamat, isi] of [[data.kk, 'berkas-peraga/umum.pdf'], [url('ijazah.pdf'), 'berkas-peraga/ijazah.pdf']]) {
    const r = await klien.get(alamat, { responseType: 'blob' });
    assert.equal(await r.data.text(), isi);
    assert.equal(r.data.type, 'application/pdf');
  }
});

test('jawaban berfitur hanya untuk permintaan berheader; tanpa header selalu jawaban biasa', async () => {
  const g = new Gudang();
  const catat = (jalur, data, header = {}) => g.catat({
    url: `http://localhost:5135${jalur}`, status: 200, tipe: 'application/json', isi: Buffer.from(JSON.stringify(data)), fitur: fiturDari(header),
  });
  const V1 = { 'x-client-features': 'refresh-v1, wali-pilih-anak-v1' };
  catat('/api/v1/mobile/wali-siswa/profile/nama-anak', { anak: ['utama'] });
  catat('/api/v1/mobile/wali-siswa/profile/nama-anak', { anak: ['utama', 'kedua'] }, V1);
  catat('/api/v1/mobile/wali-siswa/jadwal-mapel-anak', { sama: true });
  catat('/api/v1/mobile/wali-siswa/insight-kehadiran-anak/status', { anak: 2 }, V1);
  const hasil = JSON.parse(JSON.stringify({ peran: 'wali', login: { email: 'w@demo.example.com', klaim: {}, badan: {} }, jawaban: g.daftarJawaban() }));
  const klien = axios.create({ adapter: buatAdapter({ sumber: { daftarPeran: () => ['wali'], muat: async () => hasil }, jeda: 0 }), baseURL: '' });
  await klien.post('/api/v1/login', { email: 'w@demo.example.com', password: 'demo' });
  const M = '/api/v1/mobile/wali-siswa';
  const ambil = async (jalur, headers) => (await klien.get(`${M}/${jalur}`, { headers })).data;
  const PILIH = { 'X-Client-Features': 'wali-pilih-anak-v1' };
  assert.deepEqual(await ambil('profile/nama-anak'), { anak: ['utama'] });
  assert.deepEqual(await ambil('profile/nama-anak', PILIH), { anak: ['utama', 'kedua'] });
  assert.deepEqual(await ambil('profile/nama-anak', { 'X-Client-Features': 'refresh-v1' }), { anak: ['utama'] });
  // Rute yang jawabannya tidak bergantung pada header tetap terjawab.
  assert.deepEqual(await ambil('jadwal-mapel-anak', PILIH), { sama: true });
  // Hanya terekam berfitur: tanpa header tidak boleh menerima jawaban semua anak.
  await assert.rejects(ambil('insight-kehadiran-anak/status'), (e) => e.response.status === 404);
});

test('simpanan tiruan menulis ke jawaban biasa dan berfitur masing-masing', () => {
  const peta = new Map();
  for (const e of [{ data: { n: 1 } }, { data: { n: 2 }, fitur: 'wali-pilih-anak-v1' }]) {
    peta.set(buatKunci('GET', '/api/v1/x', '', e.fitur), { metode: 'GET', jalur: '/api/v1/x', query: '', status: 200, ...e });
  }
  const toko = tokoSimulasi({ peta });
  ubahRekaman(toko, toko.semua('/api/v1/x'), (data) => ({ n: data.n * 10 }));
  assert.equal(peta.size, 2);
  assert.deepEqual([...peta.values()].map((e) => [e.data.n, e.fitur]), [[10, undefined], [20, 'wali-pilih-anak-v1']]);
});
