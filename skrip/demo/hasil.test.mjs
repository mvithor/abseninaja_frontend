// Format hasil, penulisan, pengambil teks berkas, dan pemeriksa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { deflateRawSync, deflateSync } from 'node:zlib';
import { ekstrakTeks } from './ekstrak.mjs';
import { Gudang, WAKTU_REKAM, fiturDari, namaUnduhan, normalisasiQuery, tulisPeran } from './format.mjs';
import { kumpulkanKontak, periksaHasil, periksaNilai, periksaTeks } from './periksa.mjs';
import { TOKEN_DIHAPUS, saring } from './saring.mjs';
import { tautanBerkas } from './varian.mjs';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const JWT = `${b64({ alg: 'HS256' })}.${b64({ userId: 7, iat: 1, exp: 2 })}.tandatangan`;
const json = (o) => ({ status: 200, tipe: 'application/json; charset=utf-8', isi: Buffer.from(JSON.stringify(o)) });
const API = 'http://localhost:5135/api/v1';

test('query baku dan nama unduhan', () => {
  assert.equal(normalisasiQuery('?b=2&a=1'), 'a=1&b=2');
  assert.equal(normalisasiQuery(''), '');
  assert.equal(namaUnduhan('attachment; filename="rekap 16.pdf"'), 'rekap 16.pdf');
  assert.equal(namaUnduhan("attachment; filename*=UTF-8''templat%20murid.xlsx"), 'templat murid.xlsx');
  assert.equal(namaUnduhan('attachment; filename=../../x.pdf'), 'x.pdf');
});

test('gudang: kembar sekali, 2xx mengalahkan 404, 401 dan 500 tidak disimpan', () => {
  const g = new Gudang();
  g.catat({ url: `${API}/a?b=2&a=1`, ...json({ msg: 'belum' }), status: 404 });
  assert.equal(g.catat({ url: `${API}/a?a=1&b=2`, ...json({ n: 1 }) }), true);
  assert.equal(g.catat({ url: `${API}/a?b=2&a=1`, ...json({ n: 2 }) }), false);
  assert.equal(g.catat({ url: `${API}/b`, ...json({}), status: 401 }), false);
  assert.equal(g.catat({ url: `${API}/c`, ...json({}), status: 500 }), false);
  assert.deepEqual(g.daftarJawaban(), [{ metode: 'GET', jalur: '/api/v1/a', query: 'a=1&b=2', status: 200, data: { n: 1 } }]);
  assert.equal(g.punya('get', '/api/v1/a', 'b=2&a=1'), true);
});

test('gudang: berkas biner, bentuk hasil, token diganti, berkas bersandi ditolak', () => {
  const g = new Gudang({ rahasia: ['Sandi-Uji-1'] });
  g.catat({ url: `${API}/unduh`, status: 200, tipe: 'application/pdf', disposisi: 'attachment; filename="r.pdf"', isi: Buffer.from('%PDF-1.4 isi') });
  g.catat({ url: `${API}/bocor`, status: 200, tipe: 'application/octet-stream', isi: Buffer.from('x Sandi-Uji-1 y') });
  g.catatLuar({ url: 'http://localhost:5136/logo.png?tanda=abc', status: 200, tipe: 'image/png', isi: Buffer.from([0x89, 0x50, 0x4e, 0x47]) });
  const hasil = g.hasil({ peran: 'guru', login: { email: 'g@demo.example.com', badan: { accessToken: JWT, sekolahNama: 'SMP Demo' } } });
  assert.deepEqual(Object.keys(hasil), ['versi', 'peran', 'waktu', 'login', 'jawaban', 'berkasLuar']);
  assert.equal(hasil.waktu, WAKTU_REKAM);
  assert.deepEqual(hasil.login, { email: 'g@demo.example.com', badan: { accessToken: TOKEN_DIHAPUS, sekolahNama: 'SMP Demo' }, klaim: { userId: 7 } });
  assert.equal(hasil.jawaban.length, 1);
  assert.deepEqual({ ...hasil.jawaban[0], berkas: 'x' }, {
    metode: 'GET', jalur: '/api/v1/unduh', query: '', status: 200, berkas: 'x', tipe: 'application/pdf', nama: 'r.pdf',
  });
  assert.match(hasil.jawaban[0].berkas, /^[0-9a-f]{20}\.pdf$/);
  assert.equal(hasil.berkasLuar[0].url, 'http://localhost:5136/logo.png?tanda=DIHAPUS');
  assert.equal(g.ditolak.length, 1);
  assert.equal(JSON.stringify(hasil).includes('Sandi-Uji-1'), false);
});

test('tulisPeran membuang berkas lama peran itu saja, pemeriksa lulus lalu gagal', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'rekam-demo-uji-'));
  try {
    const rekam = async (peran, isi) => {
      const g = new Gudang();
      g.catat({ url: `${API}/unduh`, status: 200, tipe: 'text/csv', isi: Buffer.from(isi) });
      await tulisPeran(dir, g.hasil({ peran, login: { email: 'a@demo.example.com', badan: { accessToken: JWT } } }), g.berkas);
      return [...g.berkas.keys()][0];
    };
    const lama = await rekam('guru', 'lama');
    const bersama = await rekam('wali', 'bersama');
    await writeFile(path.join(dir, 'berkas', 'buatan-tangan.txt'), 'jangan dibuang');
    const baru = await rekam('guru', 'bersama');
    assert.equal(baru, bersama);
    assert.deepEqual((await readdir(path.join(dir, 'berkas'))).sort(), [bersama, 'buatan-tangan.txt'].sort());
    assert.notEqual(lama, baru);
    assert.equal(JSON.parse(await readFile(path.join(dir, 'rekaman', 'guru.json'), 'utf8')).peran, 'guru');
    const lulus = await periksaHasil(dir);
    assert.deepEqual(lulus.temuan, []);
    assert.deepEqual(lulus.domain, ['demo.example.com']);
    await writeFile(path.join(dir, 'rekaman', 'bocor.json'), JSON.stringify({ password: 'abc', n: 'SMP Tunas Cendekia', t: JWT }));
    const jenis = (await periksaHasil(dir)).temuan.map((t) => t.jenis).sort();
    assert.deepEqual(jenis, ['JWT', 'kunci "password" berisi nilai', 'nama sekolah lama (Tunas Cendekia)']);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  await assert.rejects(tulisPeran(dir, { peran: '../x', jawaban: [] }, new Map()));
});

test('pemeriksa nilai: placeholder aman, kunci rahasia berisi nilai gagal', () => {
  assert.deepEqual(periksaNilai({ accessToken: TOKEN_DIHAPUS, password: 'DIHAPUS', refreshToken: null, wajib_ganti_sandi: true }), []);
  assert.equal(periksaNilai({ a: [{ refreshToken: 'abc' }] }).length, 1);
  assert.equal(periksaNilai({ h: `$2a$10$${'a'.repeat(53)}` })[0].jenis, 'hash bcrypt');
  assert.equal(periksaTeks('email x@tunascendekia.sch.id', 'l').length, 1);
});

test('kontak: domain dan nomor telepon, bukan nama aset atau UUID', () => {
  const k = kumpulkanKontak('a@Demo.Example.com logo@2x.png 0812-3456-7890 +62 (0721) 800 2417 3f2a0812-3456-7890-abcd-000000000000');
  assert.deepEqual([...k.domain], ['demo.example.com']);
  assert.deepEqual([...k.telepon], ['0812-3456-7890', '(0721) 800 2417']);
});

function zipSatu(nama, isi) {
  const data = deflateRawSync(Buffer.from(isi));
  const kepala = Buffer.alloc(30);
  kepala.writeUInt32LE(0x04034b50, 0);
  kepala.writeUInt16LE(8, 8);
  kepala.writeUInt32LE(data.length, 18);
  kepala.writeUInt16LE(nama.length, 26);
  const pusat = Buffer.alloc(46);
  pusat.writeUInt32LE(0x02014b50, 0);
  pusat.writeUInt16LE(8, 10);
  pusat.writeUInt32LE(data.length, 20);
  pusat.writeUInt16LE(nama.length, 28);
  const lokal = Buffer.concat([kepala, Buffer.from(nama), data]);
  const daftar = Buffer.concat([pusat, Buffer.from(nama)]);
  const akhir = Buffer.alloc(22);
  akhir.writeUInt32LE(0x06054b50, 0);
  akhir.writeUInt16LE(1, 10);
  akhir.writeUInt32LE(daftar.length, 12);
  akhir.writeUInt32LE(lokal.length, 16);
  return Buffer.concat([lokal, daftar, akhir]);
}

test('teks di dalam XLSX dan PDF terbaca pemeriksa', () => {
  const xlsx = ekstrakTeks(zipSatu('xl/sharedStrings.xml', '<t>Tunas </t><t>Cendekia</t>'));
  assert.equal(periksaTeks(xlsx.teks, 'x').length, 1);
  // Nama dipecah kerning dan ditulis heksadesimal, seperti keluaran pdfkit.
  const isi = deflateSync(Buffer.from(`BT [<${Buffer.from('Tunas Cen').toString('hex')}> 20 <${Buffer.from('dekia').toString('hex')}>] TJ ET`));
  const pdf = Buffer.concat([Buffer.from('%PDF-1.3\n1 0 obj\n<<>>\nstream\n'), isi, Buffer.from('\nendstream\nendobj\n%%EOF')]);
  assert.equal(periksaTeks(ekstrakTeks(pdf).teks, 'p').length, 1);
  assert.equal(ekstrakTeks(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1])).diperiksa, false);
});

test('pemeriksa memakai aturan yang sama dengan penyaring', () => {
  const kotor = {
    api_key: 'k', fcm_token: 't', pin: '123456', otp: '998877',
    catatan: '$argon2id$v=19$abc', kunci: '-----BEGIN RSA PRIVATE KEY-----', url: 'https://x.test/a?tanda=rahasia&b=1',
    sandi_awal: '2026-12-01 rahasia', pesan: 'isi S%40ndi%20uji',
  };
  const jenis = periksaNilai(kotor, '$', { rahasia: ['S@ndi uji'] }).map((x) => `${x.letak} ${x.jenis}`).join(' | ');
  for (const k of ['api_key', 'fcm_token', 'pin', 'otp', 'sandi_awal']) assert.ok(jenis.includes(`kunci "${k}" berisi nilai`), k);
  for (const j of ['argon2', 'kunci privat', 'tanda tangan URL', 'sandi yang dipakai merekam']) assert.ok(jenis.includes(j), j);
  const bersih = saring(kotor, { rahasia: ['S@ndi uji'] });
  assert.deepEqual(periksaNilai(bersih, '$', { rahasia: ['S@ndi uji'] }), []);
});

test('URL penuh ke server perekam diambil sebagai rute API', () => {
  const { api, luar } = tautanBerkas({ file_url: 'http://localhost:5135/api/v1/guru/x?y=1', logo_url: 'http://localhost:5136/logo.png' });
  assert.deepEqual(api, ['/api/v1/guru/x?y=1']);
  assert.deepEqual(luar, ['http://localhost:5136/logo.png']);
});

test('jawaban berkemampuan pilih anak disimpan terpisah, sesudah jawaban biasa', () => {
  const g = new Gudang();
  const url = 'http://localhost:5135/api/v1/mobile/wali-siswa/profile/nama-anak';
  const isi = (n) => Buffer.from(JSON.stringify({ n }));
  g.catat({ url, status: 200, tipe: 'application/json', isi: isi(2), fitur: fiturDari({ 'x-client-features': 'wali-pilih-anak-v1' }) });
  g.catat({ url, status: 200, tipe: 'application/json', isi: isi(1), fitur: fiturDari({ 'x-client-features': 'lain-v1' }) });
  assert.deepEqual(g.daftarJawaban().map((j) => [j.data.n, j.fitur]), [[1, undefined], [2, 'wali-pilih-anak-v1']]);
});

test('penggantian teks hanya mengubah jawaban yang memuatnya', () => {
  const g = new Gudang();
  const isi = (deskripsi) => Buffer.from(JSON.stringify({ data: { deskripsi } }));
  g.catat({ url: 'http://x.test/api/v1/a', status: 200, tipe: 'application/json', isi: isi('Murid SMP Tunas Cendekia juara.') });
  g.catat({ url: 'http://x.test/api/v1/b', status: 200, tipe: 'application/json', isi: isi('Lain.') });
  assert.equal(g.gantiTeks(/SMP Tunas Cendekia/g, 'SMP Demo Abseninaja'), 1);
  assert.equal(g.daftarJawaban()[0].data.data.deskripsi, 'Murid SMP Demo Abseninaja juara.');
});
