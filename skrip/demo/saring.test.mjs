import test from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { buatPenyunting, cariSurel, uraiAkun } from './akun.mjs';
import { DIHAPUS, TOKEN_DIHAPUS, klaimRekaman, saring, saringTeks } from './saring.mjs';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const JWT = `${b64({ alg: 'HS256' })}.${b64({ userId: 7, email: 'a@demo.example.com', iat: 1, exp: 2 })}.tandatangan`;
const BCRYPT = `$2b$10$${'a'.repeat(53)}`;

test('token, sandi, dan hash diganti; boolean dan tanggal dibiarkan', () => {
  const hasil = saring({
    accessToken: JWT,
    refreshToken: 'acak-bukan-jwt',
    pesan: `token ${JWT} terbit`,
    user: { password: 'x1', sandi_awal: 'x2', wajib_ganti_sandi: true, sandi_diubah_pada: '2026-12-01T00:00:00Z', pin: '123456' },
    catatan: [BCRYPT, 'Rahasia-Uji-99 dipakai'],
    nama: 'Dewi',
  }, { rahasia: ['Rahasia-Uji-99'] });
  assert.equal(hasil.accessToken, TOKEN_DIHAPUS);
  assert.equal(hasil.refreshToken, TOKEN_DIHAPUS);
  assert.equal(hasil.pesan, `token ${TOKEN_DIHAPUS} terbit`);
  assert.deepEqual(hasil.user, {
    password: DIHAPUS, sandi_awal: DIHAPUS, wajib_ganti_sandi: true, sandi_diubah_pada: '2026-12-01T00:00:00Z', pin: DIHAPUS,
  });
  assert.deepEqual(hasil.catatan, [DIHAPUS, `${DIHAPUS} dipakai`]);
  assert.equal(hasil.nama, 'Dewi');
});

test('tanda tangan pada URL dihapus, parameter lain dibiarkan', () => {
  assert.equal(
    saringTeks('http://localhost:5136/a.pdf?versi=2&tanda=abc123&sig=zz'),
    `http://localhost:5136/a.pdf?versi=2&tanda=${DIHAPUS}&sig=${DIHAPUS}`,
  );
});

test('kredensial di alamat dihapus, email biasa dibiarkan', () => {
  assert.equal(
    saringTeks('lihat http://user:pass@localhost:5136/a.pdf dan https://u@cdn.example.com/b'),
    'lihat http://localhost:5136/a.pdf dan https://cdn.example.com/b',
  );
  assert.equal(saringTeks('g@demo.example.com http://x.example.com/?e=g@demo.example.com'), 'g@demo.example.com http://x.example.com/?e=g@demo.example.com');
});

test('klaim rekaman tanpa exp dan iat', () => {
  assert.deepEqual(klaimRekaman(JWT), { userId: 7, email: 'a@demo.example.com' });
  assert.deepEqual(klaimRekaman('bukan-jwt'), {});
});

test('akun.txt: sandi dan surel terbaca; akun yang belum ada null', () => {
  const akun = uraiAkun('Akun X. Satu sandi.\n\nsandi: Contoh-Sandi-1234\n\nadmin\n  email       : admin@demo.example.com\n'
    + 'kepsek\n  email       : kepala.sekolah@demo.example.com\n');
  assert.equal(akun.sandi, 'Contoh-Sandi-1234');
  assert.equal(cariSurel(akun, 'kepala.sekolah'), 'kepala.sekolah@demo.example.com');
  assert.equal(cariSurel(akun, 'admin@demo.example.com'), 'admin@demo.example.com');
  assert.equal(cariSurel(akun, 'kantin'), null);
  assert.equal(cariSurel(akun, ''), null);
  assert.throws(() => uraiAkun('tanpa baris sandi'));
});

test('penyunting log menutup sandi, bentuk URL-nya, dan JWT', () => {
  const sunting = buatPenyunting(['A b&c']);
  assert.equal(sunting(`fill("A b&c") A%20b%26c ${JWT}`), 'fill("***") *** ***');
});
