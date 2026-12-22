import test from 'node:test';
import assert from 'node:assert/strict';
import { PESAN_TIDAK_DIBUKA, pasangBukaDiSini } from './bukaDiSini.js';
import { urlValidasi } from '../apps/waka-kurikulum/validasi/kanalValidasi.js';

test('halaman aplikasi dibuka di tab yang sama; tautan lain tetap tab baru', () => {
  const tabBaru = [];
  const pindah = [];
  let ditutup = 0;
  const bukaAsli = (...a) => { tabBaru.push(a); return 'jendela'; };
  const tutupAsli = () => { ditutup += 1; };
  const lingkup = { open: bukaAsli, close: tutupAsli, location: { origin: 'https://demo.example.com' } };
  const pulihkan = pasangBukaDiSini(lingkup, (alamat) => pindah.push(alamat));

  assert.equal(lingkup.open(urlValidasi(7, 'd1', 's1'), '_blank', 'noopener,noreferrer'), null);
  assert.deepEqual(pindah, ['/dashboard/waka-kurikulum/perangkat-ajar/guru/7/validasi/d1?semester=s1']);
  assert.equal(lingkup.open('blob:https://demo.example.com/1f2e#a.pdf', '_blank'), 'jendela');
  lingkup.open('', '', 'width=800,height=600');
  assert.equal(tabBaru.length, 2);
  lingkup.close();
  assert.equal(ditutup, 0);

  pulihkan();
  assert.equal(lingkup.open, bukaAsli);
  assert.equal(lingkup.close, tutupAsli);
});

test('tab baru ke /api/ atau situs lain ditolak dengan pesan mode demo', () => {
  const tabBaru = [];
  const pesan = [];
  const lingkup = { open: (a) => { tabBaru.push(a); return 'jendela'; }, location: { origin: 'https://demo.example.com' } };
  pasangBukaDiSini(lingkup, () => {}, (teks) => pesan.push(teks));
  const ditolak = [
    '/api/v1/guru/dokumen/1/file', 'https://demo.example.com/api/v1/x', 'api/v1/x', 'https://contoh.example.com/a.pdf',
    '//contoh.example.com/a', 'http://localhost:5135/api/v1/x', new URL('https://wa.me/628'), 'javascript:alert(1)',
  ];
  ditolak.forEach((alamat) => assert.equal(lingkup.open(alamat, '_blank'), null, String(alamat)));
  assert.equal(tabBaru.length, 0);
  assert.deepEqual(pesan, ditolak.map(() => PESAN_TIDAK_DIBUKA));
  ['', undefined, '#', '/assets/x.pdf', 'https://demo.example.com/login', 'about:blank'].forEach((alamat) => lingkup.open(alamat));
  assert.equal(tabBaru.length, 6);
  assert.equal(pesan.length, ditolak.length);
});
