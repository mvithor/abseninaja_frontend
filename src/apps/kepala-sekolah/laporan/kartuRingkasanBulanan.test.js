// Tile Gerbang pada KartuRingkasanBulanan: Hadir (tepat waktu) dan Terlambat dipisah bila server mengirim kuncinya;
// server lama atau angka tak konsisten memakai tata letak lama. Komponen nyata dirender ke HTML statis.
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { susunRingkasan } from '../aturanLaporanBulanan.js';

const AKAR = fileURLToPath(new URL('../../..', import.meta.url));
const ENTRI = `
import { renderToStaticMarkup } from 'react-dom/server';
import Kartu from 'src/apps/kepala-sekolah/laporan/KartuRingkasanBulanan';
export const tampilkan = (ringkasan) => renderToStaticMarkup(<Kartu ringkasan={ringkasan} onPergi={() => {}} />);
`;

let m;
before(async () => {
  const folder = mkdtempSync(join(tmpdir(), 'uji-kartu-lapbul-'));
  try {
    const keluar = join(folder, 'bundel.cjs');
    await build({
      stdin: { contents: ENTRI, resolveDir: AKAR, loader: 'jsx' },
      outfile: keluar,
      bundle: true,
      format: 'cjs',
      platform: 'node',
      jsx: 'automatic',
      logLevel: 'silent',
      alias: { src: AKAR.replace(/\/$/, '') },
      loader: { '.css': 'empty', '.svg': 'empty', '.png': 'empty' },
    });
    m = createRequire(import.meta.url)(keluar);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

const jawaban = (gerbang = {}, meta = {}) => ({
  meta: { bulan: '2026-11', semester: { id: 's1' }, peringatan: [], ...meta },
  hari: { hariWajib: 20, hariSekolahKalender: 24 },
  gerbang: {
    populasi: 1, kesempatan: 20, hadir: 20, persen: 100, alternatifSemuaHariWajib: null, ...gerbang,
  },
  mapel: { guruTerjadwal: 1, guruTerjadwalMengisi: 1, slotTerjadwal: 10, slotTerisi: 5, persen: 50 },
  temuan: [],
  pertanyaan: [],
});
const tampil = (gerbang, meta) => m.tampilkan(susunRingkasan(jawaban(gerbang, meta)));
const PISAH = { hadirTepatWaktu: 17, terlambat: 3, belumTercatat: 0 };

describe('tile Gerbang pada kartu ringkasan', () => {
  it('contoh 17 tepat waktu dan 3 terlambat: kalimat bantu dan kartu Terlambat, persen tetap dari server', () => {
    const html = tampil(PISAH);
    assert.ok(html.includes('17 hadir tepat waktu, 3 terlambat, dari 20 kesempatan, 1 murid'), html);
    assert.ok(html.includes('<span class="l">Terlambat</span><b>3</b>'), html);
    assert.ok(html.includes('Persen hadir menghitung terlambat sebagai hadir.'));
    assert.ok(html.includes('<b>100<i class="lb-u">%</i></b>'));
    assert.ok(!html.includes('20 hadir'), 'hadir total tidak diberi label Hadir');
  });

  it('server lama tanpa kunci: tata letak lama persis, tanpa kartu Terlambat dan tanpa keterangan', () => {
    const html = tampil({});
    assert.ok(html.includes('20 hadir dari 20 kesempatan, 1 murid'), html);
    assert.ok(!html.includes('Terlambat'));
    assert.ok(!html.includes('tepat waktu'));
    assert.ok(!html.includes('menghitung terlambat'));
  });

  it('kunci bukan angka atau jumlah tidak cocok: tata letak lama', () => {
    ['3', null, NaN].forEach((nilai) => {
      const html = tampil({ ...PISAH, terlambat: nilai });
      assert.ok(html.includes('20 hadir dari 20 kesempatan, 1 murid') && !html.includes('Terlambat'), String(nilai));
    });
    const html = tampil({ ...PISAH, terlambat: 2 });
    assert.ok(html.includes('20 hadir dari 20 kesempatan, 1 murid') && !html.includes('Terlambat'));
  });

  it('terlambat 0: kartu Terlambat tampil 0, bukan "-"', () => {
    const html = tampil({ hadirTepatWaktu: 20, terlambat: 0, belumTercatat: 0 });
    assert.ok(html.includes('<span class="l">Terlambat</span><b>0</b>'), html);
    assert.ok(html.includes('20 hadir tepat waktu, 0 terlambat, dari 20 kesempatan, 1 murid'));
  });

  it('jumlah Hadir + Terlambat pada layar sama dengan hadir server', () => {
    const html = tampil({ hadir: 600, kesempatan: 800, populasi: 40, hadirTepatWaktu: 550, terlambat: 50, persen: 75 });
    assert.ok(html.includes('550 hadir tepat waktu, 50 terlambat, dari 800 kesempatan, 40 murid'));
  });

  it('tanpa pemindaian (persen null): kalimat lama dan tanpa kartu Terlambat', () => {
    const html = tampil({ ...PISAH, hadirTepatWaktu: 0, terlambat: 0, hadir: 0, kesempatan: 0, persen: null });
    assert.ok(html.includes('Belum ada pemindaian di gerbang.'));
    assert.ok(!html.includes('<span class="l">Terlambat</span>'));
  });

  it('keterangan dari server dipakai pada kartu Terlambat', () => {
    const html = tampil(PISAH, { definisi: { keteranganPersen: 'Persen hadir sudah termasuk yang terlambat.' } });
    assert.ok(html.includes('Persen hadir sudah termasuk yang terlambat.'));
  });
});
