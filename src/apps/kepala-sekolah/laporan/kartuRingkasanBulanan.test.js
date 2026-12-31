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

  it('hadir null, tidak ada, bukan angka, atau NaN: tata letak lama walau 17 tepat waktu dan 3 terlambat', () => {
    [null, undefined, '20', NaN].forEach((nilai) => {
      const html = tampil({ ...PISAH, hadir: nilai });
      assert.ok(html.includes('- hadir dari 20 kesempatan, 1 murid'), `${String(nilai)}: ${html}`);
      assert.ok(!html.includes('tepat waktu') && !html.includes('<span class="l">Terlambat</span>'), String(nilai));
    });
    const tanpaKunci = jawaban(PISAH);
    delete tanpaKunci.gerbang.hadir;
    const html = m.tampilkan(susunRingkasan(tanpaKunci));
    assert.ok(!html.includes('tepat waktu') && !html.includes('<span class="l">Terlambat</span>'));
  });

  it('0 hadir tepat waktu dengan 3 terlambat: kalimat dan kartu Terlambat tampil', () => {
    const html = tampil({ hadirTepatWaktu: 0, terlambat: 3, hadir: 3, persen: 15 });
    assert.ok(html.includes('0 hadir tepat waktu, 3 terlambat, dari 20 kesempatan, 1 murid'), html);
    assert.ok(html.includes('<span class="l">Terlambat</span><b>3</b>'));
  });

  it('persen 0 tetap persen (tile terpisah, 0%), persen null berarti belum ada pemindaian (kalimat lama)', () => {
    const nol = tampil({ hadirTepatWaktu: 0, terlambat: 0, hadir: 0, persen: 0 });
    assert.ok(nol.includes('<b>0<i class="lb-u">%</i></b>'), nol);
    assert.ok(nol.includes('0 hadir tepat waktu, 0 terlambat, dari 20 kesempatan, 1 murid'));
    assert.ok(nol.includes('<span class="l">Terlambat</span><b>0</b>'));
    const kosong = tampil({ hadirTepatWaktu: 0, terlambat: 3, hadir: 3, persen: null });
    assert.ok(kosong.includes('Belum ada pemindaian di gerbang.'));
    assert.ok(!kosong.includes('tepat waktu') && !kosong.includes('<span class="l">Terlambat</span>'));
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

  it('keterangan berisi tag HTML ter-escape pada keluaran, dan kata siswa menjadi murid', () => {
    const html = tampil(PISAH, { definisi: { keteranganPersen: '<b>Persen</b> siswa hadir <script>x</script>.' } });
    assert.ok(html.includes('&lt;b&gt;Persen&lt;/b&gt; murid hadir &lt;script&gt;x&lt;/script&gt;.'), html);
    assert.ok(!html.includes('<script>') && !html.includes('<b>Persen</b>'));
  });

  it('keterangan dari server dipakai pada kartu Terlambat', () => {
    const html = tampil(PISAH, { definisi: { keteranganPersen: 'Persen hadir sudah termasuk yang terlambat.' } });
    assert.ok(html.includes('Persen hadir sudah termasuk yang terlambat.'));
  });
});

describe('hari ini menunggu jam pulang (meta.hariIniMenunggu)', () => {
  const TUNGGU = 'Belum ada hari yang dihitung pada bulan ini; hari ini dihitung sesudah jam pulang.';
  const LAMA = 'Belum ada pemindaian di gerbang.';
  // Tanggal 1 sebelum jam pulang: pemindaian bisa sudah ada tetapi belum dihitung.
  const KOSONG = { hadir: 0, kesempatan: 0, persen: null };

  it('tanpa angka saat menunggu: keterangan menunggu, bukan "belum ada pemindaian"', () => {
    const html = tampil(KOSONG, { hariIniMenunggu: true });
    assert.ok(html.includes(TUNGGU), html);
    assert.ok(!html.includes(LAMA));
    assert.ok(!html.includes('<i class="lb-u">%</i></b><small>Belum'));
  });

  it('server lama tanpa kunci, false, atau bukan boolean: kalimat lama', () => {
    [{}, { hariIniMenunggu: false }, { hariIniMenunggu: 'true' }, { hariIniMenunggu: 1 }].forEach((meta) => {
      const html = tampil(KOSONG, meta);
      assert.ok(html.includes(LAMA) && !html.includes(TUNGGU), JSON.stringify(meta));
    });
  });

  it('angka hari sebelumnya ada saat menunggu: tile tetap seperti biasa', () => {
    assert.equal(tampil(PISAH, { hariIniMenunggu: true }), tampil(PISAH));
  });

  it('catatan pembacaan HARI_INI_MENUNGGU dari server ikut tampil', () => {
    const kalimat = 'Presensi gerbang hari ini (1 Desember 2026) belum termasuk; angkanya masuk sesudah jam pulang.';
    const badan = { ...jawaban(KOSONG, { hariIniMenunggu: true }), catatan: [{ kode: 'HARI_INI_MENUNGGU', kalimat }] };
    assert.ok(m.tampilkan(susunRingkasan(badan)).includes(kalimat));
  });

  it('ringkasan hanya memuat tanda itu bila true; bentuk server lama tidak berubah', () => {
    assert.equal(susunRingkasan(jawaban({}, { hariIniMenunggu: true })).hariIniMenunggu, true);
    [{}, { hariIniMenunggu: false }, { hariIniMenunggu: 'true' }].forEach((meta) => {
      assert.ok(!('hariIniMenunggu' in susunRingkasan(jawaban({}, meta))), JSON.stringify(meta));
    });
  });
});
