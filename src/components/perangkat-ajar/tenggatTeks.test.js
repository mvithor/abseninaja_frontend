import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { statusUnggah } from './perangkatAjarConfig.js';

const AKAR_SRC = fileURLToPath(new URL('../../', import.meta.url));
const baca = (rel) => readFileSync(join(AKAR_SRC, rel), 'utf8');

const semuaSumber = (dir, hasil = []) => {
  for (const nama of readdirSync(dir)) {
    const p = join(dir, nama);
    if (statSync(p).isDirectory()) semuaSumber(p, hasil);
    else if (/\.jsx?$/.test(nama) && !/\.test\./.test(nama)) hasil.push(p);
  }
  return hasil;
};

// Kata "deadline" sebagai prosa (teks yang dibaca pengguna), bukan identifier, kunci API,
// jalur URL, atau komentar. Prosa: diapit kata lain, diapit tanda baca teks, atau berdiri
// sebagai teks utuh di antara tanda kutip/tag.
const PROSA = [
  /[A-Za-z]\s+deadline(?![\w/-])/i,
  /(?<![\w.$/-])deadline\s+[A-Za-z{(]/i,
  /(?<![\w.$/-])Deadline-\w+/,
  /[">]\s*Deadline\s*["<]/,
];
const buangKomentar = (baris) => baris.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '').replace(/^\s*\*.*$/, '');

describe('teks tampil memakai Tenggat, bukan Deadline', () => {
  it('statusUnggah menjelaskan alasan terkunci dengan kata tenggat', () => {
    const { alasan, terkunci } = statusUnggah({ status: 'belum_unggah', terkunci: true });
    assert.equal(terkunci, true);
    assert.match(alasan, /tenggat/);
    assert.doesNotMatch(alasan, /deadline/i);
  });

  it('statusUnggah menghitung terkunci dari deadline klien tanpa mengubah kunci API', () => {
    const lewat = statusUnggah(
      { status: 'belum_unggah', deadline: '2026-01-01T00:00:00Z' },
      new Date('2026-06-01T00:00:00Z')
    );
    assert.equal(lewat.terkunci, true);
    assert.match(lewat.alasan, /^Terkunci karena tenggat sudah lewat\./);
  });

  it('tidak ada prosa "deadline" tersisa pada teks tampil di src (kecuali mocks dan telemetri)', () => {
    const temuan = [];
    for (const berkas of semuaSumber(AKAR_SRC)) {
      if (/\/src\/(mocks|utils\/telemetri)\//.test(berkas)) continue;
      readFileSync(berkas, 'utf8').split('\n').forEach((baris, i) => {
        const x = buangKomentar(baris);
        if (PROSA.some((p) => p.test(x))) temuan.push(`${berkas.replace(AKAR_SRC, 'src/')}:${i + 1}: ${baris.trim()}`);
      });
    }
    assert.deepEqual(temuan, []);
  });

  it('judul menu, kolom tabel, dan halaman Waka memuat Tenggat', () => {
    assert.match(baca('layouts/full/vertical/sidebar/MenuItemsWakaKurikulum.jsx'), /title: 'Tenggat',/);
    assert.match(baca('components/perangkat-ajar/DokumenPerangkatTable.jsx'), /subtitle2">Tenggat</);
    assert.match(baca('views/apps/waka-kurikulum/deadline/DeadlinePerangkatAjarList.jsx'), /title="Tenggat Perangkat Ajar"/);
    assert.match(baca('views/apps/waka-kurikulum/deadline/DeadlinePerangkatAjarList.jsx'), /Tambah Tenggat/);
    assert.match(baca('views/apps/waka-kurikulum/deadline/DeadlinePerangkatAjarAdd.jsx'), /title="Tambah Tenggat"/);
    assert.match(baca('views/apps/waka-kurikulum/deadline/DeadlinePerangkatAjarEdit.jsx'), /title="Edit Tenggat"/);
    assert.match(baca('components/dashboard-guru-sekolah/DeadlineMendatangCard.jsx'), /title="Tenggat Mendatang"/);
  });

  it('URL rute, kunci API, dan nama komponen tetap memakai deadline', () => {
    assert.match(baca('layouts/full/vertical/sidebar/MenuItemsWakaKurikulum.jsx'), /href: '\/dashboard\/waka-kurikulum\/deadline'/);
    assert.match(baca('routes/Router.jsx'), /path: 'deadline', element: <DeadlinePerangkatAjarList\/>/);
    assert.match(baca('apps/waka-kurikulum/deadline/Add/DeadlinePerangkatAjarForm.jsx'), /tanggal_deadline/);
    assert.match(baca('apps/waka-kurikulum/deadline/Add/DeadlinePerangkatAjarForm.jsx'), /jam_deadline/);
    assert.match(baca('views/apps/waka-kurikulum/deadline/DeadlinePerangkatAjarList.jsx'), /perangkat-ajar\/deadline/);
  });
});
