import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./desain/sk.css', import.meta.url), 'utf8');
const ponsel = css.match(/@media \(max-width:720px\)\{[\s\S]*?\n\}/)?.[0] ?? '';
const layarLebar = css.match(/@media \(min-width:721px\)\{[\s\S]*?\n\}/)?.[0] ?? '';

describe('kolom kartu sesi', () => {
  it('mempertahankan kolom rancangan pada layar lebar dan ponsel', () => {
    assert.match(css, /\.kp \.sk-r\{[^}]*grid-template-columns:92px minmax\(0,1fr\) 150px minmax\(110px,auto\) 20px;/);
    assert.match(ponsel, /\.kp \.sk-r\{[^}]*grid-template-columns:minmax\(0,1fr\) auto;/);
  });

  it('membatasi sel status dan mempertahankan pembungkusan keterangannya', () => {
    assert.match(css, /\.kp \.sk-r \.st\{[^}]*max-width:260px/);
    assert.match(ponsel, /\.kp \.sk-r \.st\{[^}]*max-width:210px/);
    assert.match(css, /\.kp \.sk-r \.st small\{[^}]*overflow-wrap:anywhere/);
  });

  it('memindahkan status baris berpengganti ke bawah tanpa mengubah kolom pada layar lebar', () => {
    assert.doesNotMatch(layarLebar, /\.kp \.sk-r-pengganti\{/);
    assert.match(layarLebar, /\.kp \.sk-r-pengganti \.st\{[^}]*grid-column:2 \/ 5;grid-row:2;max-width:none/);
    assert.match(layarLebar, /\.kp \.sk-r-pengganti \.ch\{[^}]*grid-column:5;grid-row:1/);
    assert.equal(css.split('.sk-r-pengganti').length - 1, 2);
  });
});
