// Revisi rancangan 16 Des: panel riwayat presensi selebar 620 px (>= 721 px) dan baris jam/Koreksi tidak bertumpuk.
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const baca = (jalur) => readFileSync(new URL(jalur, import.meta.url), 'utf8');

describe('panel riwayat presensi lebih lebar', () => {
  it('PanelSamping menerima lebar (bawaan 480) dan DialogRiwayatPegawai memakai 620', () => {
    const panel = baca('../admin-sekolah/sesi/PanelSamping.jsx');
    assert.match(panel, /lebar = 480/);
    assert.match(panel, /width: lebar/);
    assert.match(baca('./kepala/DialogRiwayatPegawai.jsx'), /<PanelSamping[^>]*lebar=\{620\}/);
  });
  it('gaya baris riwayat: tiga kolom, jarak 28 px, tombol Koreksi tidak terlipat, ponsel dua kolom', () => {
    const css = baca('../kepala-sekolah/desain/pg.css');
    assert.match(css, /\.kp \.pg-hl li\{grid-template-columns:minmax\(0,1fr\) auto auto;gap:12px 28px;padding:18px 0\}/);
    assert.match(css, /\.kp \.pg-hl \.tm>span\{min-width:64px\}/);
    assert.match(css, /\.kp \.pg-hl \.bt\{min-width:84px;white-space:nowrap\}/);
    assert.match(css, /@media \(max-width:720px\)\{\.kp \.pg-hl li\{grid-template-columns:minmax\(0,1fr\) auto;gap:12px 16px\}/);
  });
});
