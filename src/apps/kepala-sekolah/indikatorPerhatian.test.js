// Murid Perlu Perhatian revisi 16 Des: tiga sel indikator per murid (Tanpa keterangan, Tugas tidak dikumpulkan, Nilai di bawah
// KKTP). Isi sel Tugas dan Nilai dari baris daftar diuji di indikatorPerhatianK7.test.js; di sini bentuk sel, baris, dan gayanya.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { susunDaftarPerhatian, indikatorPerhatian } from './aturanKepalaSekolah.js';

const murid = (ubah = {}) => ({ siswa_id: 1, nama: 'Aisyah', kelas: 'VII A', jumlah: 3, hari_sekolah: 20, bulan: '2026-12-01', persen_alpa: 15, ...ubah });
const baris = (jenis, ubah) => susunDaftarPerhatian({ data: [murid(ubah)], meta: { jenis, jendela_hari_sekolah: 5 } }).baris[0];

describe('indikatorPerhatian', () => {
  it('selalu tiga sel berurutan: tanpa keterangan, tugas, nilai', () => {
    const sel = indikatorPerhatian('beruntun', baris('beruntun'));
    assert.deepEqual(sel.map((s) => s.label), ['Tanpa keterangan', 'Tugas tidak dikumpulkan', 'Nilai di bawah KKTP']);
  });

  it('beruntun: angka kali dengan catatan jendela hari sekolah, aktif dan memenuhi batas', () => {
    const [a] = indikatorPerhatian('beruntun', baris('beruntun', { bulan: null, hari_sekolah: null, persen_alpa: null }));
    assert.deepEqual([a.nilai, a.satuan, a.sub, a.aktif], ['3', 'kali', 'dalam 5 hari sekolah', true]);
  });

  it('tinggi: angka hari, dari hari sekolah, persen alpa dan bulan sebagai subteks', () => {
    const [a] = indikatorPerhatian('tinggi', baris('tinggi'));
    assert.deepEqual([a.nilai, a.satuan, a.aktif], ['3', 'hari', true]);
    assert.equal(a.sub, 'dari 20 hari sekolah, Alpa 15 persen, Des 2026');
  });

  it('terlambat: sel pertama berlabel Terlambat (daftar ini tidak berbasis tanpa keterangan)', () => {
    const [a] = indikatorPerhatian('terlambat', baris('terlambat', { jumlah: 4, bulan: null, persen_alpa: null }));
    assert.deepEqual([a.label, a.nilai, a.satuan, a.sub, a.aktif], ['Terlambat', '4', 'kali', 'terlambat', true]);
  });

  it('tanpa tugas dan nilai pada baris: sel "-" tidak aktif (rincian di indikatorPerhatianK7.test.js)', () => {
    const [, tugas, nilai] = indikatorPerhatian('beruntun', baris('beruntun'));
    [tugas, nilai].forEach((s) => assert.deepEqual([s.nilai, s.satuan, s.aktif], ['-', '', false]));
  });

  it('jumlah kosong: sel pertama "-" dan tidak aktif (tanpa chip)', () => {
    const [a] = indikatorPerhatian('beruntun', baris('beruntun', { jumlah: null }));
    assert.deepEqual([a.nilai, a.aktif], ['-', false]);
  });
});

describe('baris murid perlu perhatian (rancangan revisi 16 Des)', () => {
  const halaman = readFileSync(new URL('../../views/apps/kepala-sekolah/MuridPerluPerhatianPage.jsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('./desain/ph.css', import.meta.url), 'utf8');

  it('hanya nama yang berupa tombol (ph-nb), dan status memakai prefiks "Tindak lanjut:"', () => {
    assert.match(halaman, /<button type="button" className="ph-nb"/);
    assert.match(halaman, /<StatusTindakLanjut label=\{b\.statusLabel\}/);
    const lencana = readFileSync(new URL('./perhatian/StatusTindakLanjut.jsx', import.meta.url), 'utf8');
    assert.match(lencana, /<span className="pre">Tindak lanjut:<\/span>/);
  });

  it('indikator dalam grup ber-label dengan chip "Memenuhi batas"', () => {
    assert.match(halaman, /className="ph-ev" role="group"/);
    assert.match(halaman, /ph-ind \$\{s\.aktif \? 'on' : 'off'\}/);
    assert.match(halaman, /Memenuhi batas/);
  });

  it('css: grid empat kolom, baris indikator di bawah, tanpa hover latar baris', () => {
    assert.match(css, /\.ph-r\{grid-template-columns:40px minmax\(0,1fr\) auto auto;gap:16px 24px;padding:24px 8px/);
    assert.match(css, /\.kp \.ph-r \.ph-ev\{grid-column:2\/-1;grid-row:2/);
    assert.match(css, /\.kp \.ph-ind\{[^}]*padding:16px/);
    assert.match(css, /\.kp \.ph-r:hover\{background:transparent\}/);
  });
});

describe('tanpa kode placeholder lama (K7 butir D)', () => {
  const baca = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

  it('aturan dan halaman tidak lagi memuat teks "Belum tersedia" atau konstanta sel kosong lama', () => {
    ['./aturanKepalaSekolah.js', '../../views/apps/kepala-sekolah/MuridPerluPerhatianPage.jsx', './perhatian/RincianMurid.jsx'].forEach((rel) => {
      const isi = baca(rel);
      assert.doesNotMatch(isi, /Belum tersedia/);
      assert.doesNotMatch(isi, /SEL_TAK_ADA/);
    });
  });

  it('css tidak lagi menyembunyikan teks tombol yang bukan "Lihat" (tombol tanpa ikon)', () => {
    assert.doesNotMatch(baca('./desain/ph.css'), /not\(\.ph-gh\)/);
  });
});
