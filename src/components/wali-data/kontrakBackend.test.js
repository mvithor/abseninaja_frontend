// Kontrak web ↔ backend Portal Wali. Fixture `fixtures/responsBackend.json` direkam dari server uji (backend `src/wali/*`);
// nama, NIS, id, dan ekskul disamarkan. Yang diuji: aturan dan pesan klien sama dengan server, isian yang dikirim web
// diterima, bentuk data yang dibaca layar, dan setiap jawaban galat ditangani.
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  anakTidakDitemukan, BAGIAN_KODE, bersihkanBagian, bolehUlang, dataBerubah, jedaSibuk, jedaUlang, paramsVersi, pesanGalatWali,
  petaGalatServer, ringkasBagian, statusBagian, validasiBagian, versiBagian,
} from './waliConfig.js';
import { PESAN_LOGIN, pesanDariGalatLogin } from '../../views/authentication/authForms/pesanLogin.js';

const R = JSON.parse(readFileSync(new URL('./fixtures/responsBackend.json', import.meta.url), 'utf8'));
const galat = (r) => Object.assign(new Error(String(r.status)), { response: { status: r.status, data: r.body } });
const BERKAS_FORM = { ekonomi: 'FormEkonomi', geografis: 'FormGeografis', kesehatan: 'FormKesehatan', kendaraan: 'FormKendaraan' };
const sumberForm = (bagian) => readFileSync(new URL(`../../apps/wali/bagian/${BERKAS_FORM[bagian]}.jsx`, import.meta.url), 'utf8');

describe('isian yang ditolak server (422)', () => {
  Object.entries(R.ditolak).forEach(([nama, r]) => {
    it(`${nama}: klien menolak field yang sama dengan pesan yang sama`, () => {
      assert.equal(r.status, 422);
      assert.deepEqual(validasiBagian(r.bagian, r.kirim), r.body.errors);
    });

    it(`${nama}: galat server dipetakan ke pertanyaan yang ada di formulir`, () => {
      assert.deepEqual(petaGalatServer(galat(r)), r.body.errors);
      assert.equal(pesanGalatWali(galat(r)), r.body.msg);
      Object.keys(r.body.errors).forEach((field) => assert.ok(sumberForm(r.bagian).includes(`id="f-${field}"`), field));
    });
  });
});

describe('isian yang diterima server', () => {
  const urut = (v) => ({ ...v, ...(v.bantuan ? { bantuan: [...v.bantuan].sort() } : {}) });
  Object.entries(R.diterima).forEach(([nama, r]) => {
    it(`${nama}: lolos validasi klien, dan bentuk yang dikirim web sama dengan yang disimpan server`, () => {
      assert.equal(r.status, 200);
      assert.deepEqual(validasiBagian(r.bagian, r.kirim), {});
      assert.deepEqual(urut(bersihkanBagian(r.bagian, r.kirim)), urut(r.body.data.data[r.bagian]));
      assert.equal(r.body.data.status[r.bagian], 'lengkap');
    });
  });
});

describe('bentuk data yang dibaca layar', () => {
  it('daftar anak', () => {
    const [anak] = R.daftarAnak.body.data;
    assert.deepEqual(Object.keys(anak).sort(), ['bagian_lengkap', 'diperbarui_pada', 'id', 'jenis_kelamin', 'kelas', 'nama', 'nis', 'total_bagian']);
    assert.deepEqual(Object.keys(anak.kelas).sort(), ['id', 'nama']);
    assert.equal(anak.total_bagian, BAGIAN_KODE.length);
  });

  [['dataKosong', 'kosong'], ['dataLengkap', 'lengkap']].forEach(([nama, status]) => {
    it(`${nama}: status web sama dengan status server untuk keempat bagian`, () => {
      const d = R[nama].body.data;
      assert.deepEqual(Object.keys(d.data), BAGIAN_KODE);
      BAGIAN_KODE.forEach((b) => {
        assert.equal(d.status[b], status, b);
        assert.equal(statusBagian(b, d.data[b]), d.status[b], b);
        assert.equal(ringkasBagian(b, d.data[b]) === '', status === 'kosong', b);
      });
      assert.ok(Array.isArray(d.ekskul.daftar));
    });
  });
});

describe('jawaban galat lain', () => {
  const harapan = {
    anakAsing: [404, true], bagianAsing: [404, false], peranLain: [403, false], terlaluBesar: [413, false],
    badanRusak: [400, false], terlaluSering: [429, false], dataBasi: [409, false], tipeIsi: [415, false],
  };
  Object.entries(harapan).forEach(([nama, [status, anakHilang]]) => {
    it(`${nama} (${status}): pesan server tampil, tidak diulang otomatis, tanpa galat field`, () => {
      const r = R.galat[nama];
      assert.equal(r.status, status);
      assert.equal(pesanGalatWali(galat(r)), r.body.msg);
      assert.equal(bolehUlang(0, galat(r)), false);
      assert.equal(anakTidakDitemukan(galat(r)), anakHilang);
      assert.deepEqual(petaGalatServer(galat(r)), {});
    });
  });

  it('jaringan putus: boleh diulang dua kali, pesan menyebut koneksi', () => {
    const putus = new Error('Network Error');
    assert.equal(bolehUlang(1, putus), true);
    assert.equal(bolehUlang(2, putus), false);
    assert.match(pesanGalatWali(putus), /koneksi internet/);
  });
});

// Gerbang akun backend: wali yang SEMUA anaknya nonaktif atau keluar ditolak saat login.
describe('login wali yang semua anaknya sudah tidak berjalan', () => {
  it('403 AKUN_NONAKTIF menjadi pesan yang jelas di halaman masuk', () => {
    const r = { status: 403, body: { msg: 'teks server', kode: 'AKUN_NONAKTIF' } };
    assert.equal(pesanDariGalatLogin(galat(r)), PESAN_LOGIN.AKUN_NONAKTIF);
  });
});

// Bentuk dari backend `src/wali/http.js` (kunci basis data tidak bisa dipicu dari klien, jadi tidak direkam).
describe('503 layanan sibuk', () => {
  const sibuk = (retryAfter) => Object.assign(new Error('503'), {
    response: { status: R.sibuk.status, headers: retryAfter === undefined ? {} : { 'retry-after': retryAfter }, data: R.sibuk.body },
  });

  it('pesan yang tampil sama dengan server, tanpa galat field', () => {
    assert.equal(pesanGalatWali(sibuk('2')), R.sibuk.body.msg);
    assert.deepEqual(petaGalatServer(sibuk('2')), {});
  });

  it('GET diulang paling banyak dua kali, dengan jeda dari Retry-After (dibatasi 10 detik, bawaan 2)', () => {
    assert.deepEqual([0, 1, 2].map((n) => bolehUlang(n, sibuk('2'))), [true, true, false]);
    assert.equal(jedaUlang(0, sibuk(R.sibuk.retryAfter)), 2000);
    assert.equal(jedaUlang(1, sibuk('5')), 5000);
    assert.equal(jedaSibuk(sibuk('3600')), 10);
    assert.equal(jedaSibuk(sibuk(undefined)), 2);
    assert.equal(jedaSibuk(sibuk('Wed, 21 Oct 2026 07:28:00 GMT')), 2);
  });

  it('galat lain tetap memakai jeda bertahap', () => {
    const putus = new Error('Network Error');
    assert.deepEqual([0, 1, 10].map((n) => jedaUlang(n, putus)), [1000, 2000, 30_000]);
  });
});

// Bentuk kontrol versi dari WALI-BE (`src/wali/layanan-isian.js`, `galat.js`).
describe('kontrol versi', () => {
  it('versi per bagian: teks, null (belum pernah diisi), atau tidak ada (server lama)', () => {
    const data = { versi: { ekonomi: '2026-12-13T01:00:00.000001Z', geografis: null } };
    assert.equal(versiBagian(data, 'ekonomi'), '2026-12-13T01:00:00.000001Z');
    assert.equal(versiBagian(data, 'geografis'), null);
    assert.equal(versiBagian({}, 'ekonomi'), undefined);
    assert.deepEqual(paramsVersi('v'), { versi: 'v' });
    assert.deepEqual(paramsVersi(null), { versi: 'null' });
    assert.equal(paramsVersi(undefined), undefined);
  });

  it('jawaban server: versi teks per bagian (diteruskan apa adanya), dan 409 dikenali', () => {
    BAGIAN_KODE.forEach((b) => {
      assert.match(versiBagian(R.dataLengkap.body.data, b), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/, b);
      assert.equal(versiBagian(R.dataKosong.body.data, b), null, b);
    });
    assert.equal(dataBerubah({ response: { status: R.galat.dataBasi.status, data: R.galat.dataBasi.body } }), true);
  });

  it('hanya 409 berkode DATA_BERUBAH yang dianggap isian basi', () => {
    const galat409 = (data) => ({ response: { status: 409, data } });
    assert.equal(dataBerubah(galat409({ kode: 'DATA_BERUBAH', msg: 'x' })), true);
    assert.equal(dataBerubah(galat409({ kode: 'LAIN' })), false);
    assert.equal(dataBerubah({ response: { status: 422, data: { kode: 'DATA_BERUBAH' } } }), false);
    assert.equal(bolehUlang(0, galat409({ kode: 'DATA_BERUBAH' })), false);
  });
});
