import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./desain/sk.css', import.meta.url), 'utf8');
const ponsel = css.match(/@media \(max-width:720px\)\{[\s\S]*?\n\}/)?.[0] ?? '';

describe('kolom kartu sesi', () => {
  it('mempertahankan kolom rancangan pada layar lebar dan ponsel', () => {
    assert.match(css, /\.kp \.sk-r\{[^}]*grid-template-columns:92px minmax\(0,1fr\) 150px auto 20px;/);
    assert.match(ponsel, /\.kp \.sk-r\{[^}]*grid-template-columns:minmax\(0,1fr\) auto;/);
  });

  it('membatasi sel status dan mempertahankan pembungkusan keterangannya', () => {
    assert.match(css, /\.kp \.sk-r \.st\{[^}]*max-width:260px/);
    assert.match(ponsel, /\.kp \.sk-r \.st\{[^}]*max-width:210px/);
    assert.match(css, /\.kp \.sk-r \.st small\{[^}]*overflow-wrap:anywhere/);
  });
});
