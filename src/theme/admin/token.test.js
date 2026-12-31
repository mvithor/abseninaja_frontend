import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasioKontras } from '../kontras.js';
import { BAYANGAN_MENU, DURASI_CEPAT_MS, MEREK, PERMUKAAN, RADIUS, STATUS, TINTA, UKURAN } from './token.js';

const AKAR_SRC = fileURLToPath(new URL('../../', import.meta.url));
const sumber = (dir) => readdirSync(join(AKAR_SRC, dir), { recursive: true })
  .filter((nama) => /\.jsx?$/.test(nama) && !/\.test\./.test(nama))
  .map((nama) => `${dir}/${nama}`);
// Hex 3 sampai 8 digit dan fungsi warna.
const WARNA_MENTAH = /#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?)\(/;

describe('token desain admin (hal 3 sampai 5)', () => {
  it('nilai warna, radius, bayangan, durasi, dan ukuran sama dengan desain', () => {
    assert.deepEqual(Object.values(MEREK), ['#F5F5FF', '#EAEAFF', '#D7D8FF', '#BABDFF', '#8D90FF', '#5E5CE6', '#4B48CE', '#3C38AD', '#2D2C89']);
    assert.deepEqual(TINTA, { 900: '#18162D', 700: '#3E3D55', 500: '#65647E' });
    assert.deepEqual(PERMUKAAN, { kertas: '#FFFFFF', kabut: '#F5F5FC', penanda: '#FFF4E7', garis: '#E2E2ED', garisKontrol: '#9090A4' });
    assert.deepEqual(STATUS, { hadir: '#4B48CE', sakit: '#1C9765', izin: '#008DB7', alpa: '#D53B45', terlambat: '#C68100' });
    assert.deepEqual([RADIUS.tombol, RADIUS.tag, DURASI_CEPAT_MS], [12, 6, 140]);
    assert.equal(BAYANGAN_MENU, '0 12px 32px -8px rgba(24,22,45,.22)');
    assert.deepEqual(
      [UKURAN.sidebar, UKURAN.sidebarCiut, UKURAN.drawer, UKURAN.bilah, UKURAN.bilahPonsel, UKURAN.cari, UKURAN.cariTinggi, UKURAN.avatar, UKURAN.itemMenu],
      [270, 76, 300, 64, 56, 360, 40, 36, 44],
    );
  });

  it('pasangan warna yang dipakai kerangka memenuhi kontras', () => {
    for (const [depan, latar, minimum] of [
      [TINTA[900], PERMUKAAN.kertas, 7], [TINTA[700], PERMUKAAN.kertas, 7], [TINTA[500], PERMUKAAN.kertas, 4.5],
      [TINTA[500], PERMUKAAN.kabut, 4.5], [MEREK[800], MEREK[100], 7], [MEREK[600], PERMUKAAN.kertas, 4.5],
      [PERMUKAAN.kertas, MEREK[500], 4.5], [PERMUKAAN.garisKontrol, PERMUKAAN.kertas, 3], [MEREK[500], PERMUKAAN.kertas, 3],
    ]) assert.ok(rasioKontras(depan, latar) >= minimum, `${depan} di ${latar}: ${rasioKontras(depan, latar).toFixed(2)}`);
  });

  it('kontrol positif: pola menandai warna mentah', () => {
    for (const contoh of ["'#fff'", "'#5E5CE6'", "'rgba(0,0,0,.4)'", 'hsl(0 0% 0%)']) assert.match(contoh, WARNA_MENTAH);
  });

  it('tidak ada warna mentah di komponen dan tema admin selain token.js', () => {
    const berkas = [...sumber('layouts/admin-sekolah'), ...sumber('theme/admin')].filter((p) => p !== 'theme/admin/token.js');
    assert.ok(berkas.length >= 12, `hanya ${berkas.length} berkas terpindai`);
    const temuan = berkas.filter((p) => WARNA_MENTAH.test(readFileSync(join(AKAR_SRC, p), 'utf8')));
    assert.deepEqual(temuan, []);
  });
});
