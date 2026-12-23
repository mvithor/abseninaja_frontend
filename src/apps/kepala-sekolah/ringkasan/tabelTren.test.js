// Tabel tren: tujuh kolom rancangan, dan lebar kolom mengikuti isinya supaya judul tidak bertumpuk.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const baca = (nama) => readFileSync(new URL(nama, import.meta.url), 'utf8');

describe('tabel tren', () => {
  it('tujuh kolom rancangan, tanpa "Tidak hadir"', () => {
    const kepala = baca('./KartuTren.jsx').match(/<thead><tr>(.*)<\/tr><\/thead>/)[1];
    assert.deepEqual([...kepala.matchAll(/<th>(.*?)<\/th>/g)].map((c) => c[1]), ['Tanggal', 'Hadir', 'Terlambat', 'Sakit', 'Izin', 'Tanpa ket.', '% hadir']);
  });
  it('tata letak otomatis (tidak tetap), bergulir bila sempit', () => {
    assert.match(baca('./KartuTren.jsx'), /className="kx-tb kx-tb-tren"/);
    assert.match(baca('../desain/kx2.css'), /\.kp table\.kx-tb\.kx-tb-tren\{table-layout:auto\}/);
  });
});
