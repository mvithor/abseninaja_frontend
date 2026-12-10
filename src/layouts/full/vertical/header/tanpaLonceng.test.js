import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ini = (rel) => new URL(rel, import.meta.url);
const baca = (rel) => readFileSync(ini(rel), 'utf8');
const AKAR_SRC = fileURLToPath(ini('../../../../'));

const semuaSumber = (dir, hasil = []) => {
  for (const nama of readdirSync(dir)) {
    const p = join(dir, nama);
    if (statSync(p).isDirectory()) semuaSumber(p, hasil);
    else if (/\.(jsx?|tsx?)$/.test(nama) && !/\.test\./.test(nama)) hasil.push(p);
  }
  return hasil;
};

// Aplikasi web belum punya sumber notifikasi (tidak ada rute, kueri, atau state
// notifikasi masuk). Lonceng templat memuat data palsu berbahasa Inggris, jadi dibuang.
describe('header tanpa lonceng notifikasi templat', () => {
  it('berkas komponen lonceng sudah dihapus', () => {
    assert.equal(existsSync(ini('./Notifications.jsx')), false);
  });

  it('header vertikal dan horizontal tidak lagi mengimpor atau merender lonceng', () => {
    for (const rel of ['./Header.jsx', '../../horizontal/header/Header.jsx']) {
      const s = baca(rel);
      assert.doesNotMatch(s, /Notifications/, rel);
      assert.match(s, /<ProfileMenu \/>/, `${rel} tetap menampilkan menu profil`);
    }
  });

  it('data.jsx tidak mengekspor notifications dan tetap mengekspor data yang dipakai komponen lain', () => {
    const s = baca('./data.jsx');
    assert.doesNotMatch(s, /\bnotifications\b/);
    assert.match(s, /export \{ profileAdmin, profileSiswa, pageLinks, appsLink \}/);
    assert.match(baca('./ProfileMenu.jsx'), /dropdownData\.profileAdmin/);
    assert.match(baca('./AppLink.jsx'), /dropdownData\.appsLink/);
  });

  const POLA = /Roman Joined|New Payment|Salma sent you|Congratulate him|Check your earnings|Assign her new tasks|Jolly completed|show 11 new notifications|See all Notifications|\b5 new\b/;

  it('kontrol positif: pola menandai setiap string templat notifikasi lama', () => {
    for (const s of [
      'Roman Joined the Team!',
      'New Payment received',
      'Salma sent you new message',
      'Congratulate him',
      'Check your earnings',
      'Assign her new tasks',
      'Jolly completed tasks',
      'show 11 new notifications',
      'See all Notifications',
      'You have 5 new messages',
    ]) {
      assert.match(s, POLA, s);
    }
    assert.doesNotMatch('Notifikasi mobile dan romanToInt', POLA);
  });

  it('tidak ada string templat notifikasi tersisa di src', () => {
    const temuan = semuaSumber(AKAR_SRC)
      .filter((p) => !p.replaceAll('\\', '/').includes('/src/mocks/'))
      .filter((p) => POLA.test(readFileSync(p, 'utf8')));
    assert.deepEqual(temuan, []);
  });
});
