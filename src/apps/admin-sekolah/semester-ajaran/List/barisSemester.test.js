import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { statusBarisSemester } from './barisSemester.js';

describe('statusBarisSemester (W-4)', () => {
  it('status diambil dari semester, bukan dari tahun ajaran', () => {
    const nonaktifDiTahunAktif = statusBarisSemester({
      is_aktif: false, is_locked: false, TahunAjaran: { is_aktif: true, is_locked: false },
    });
    assert.equal(nonaktifDiTahunAktif.aktif, false);
    assert.equal(nonaktifDiTahunAktif.labelStatus, 'Nonaktif');

    const aktif = statusBarisSemester({ is_aktif: true, TahunAjaran: { is_aktif: false } });
    assert.equal(aktif.aktif, true);
    assert.equal(aktif.labelStatus, 'Aktif');
  });

  it('nilai bukan boolean true dianggap nonaktif/terbuka; kunci tahun ajaran terpisah', () => {
    const s = statusBarisSemester({ is_aktif: 'true', is_locked: 'true', TahunAjaran: { is_locked: true } });
    assert.equal(s.aktif, false);
    assert.equal(s.terkunci, false);
    assert.equal(s.labelKunci, 'Terbuka');
    assert.equal(s.tahunTerkunci, true);
    assert.deepEqual(statusBarisSemester(undefined), {
      aktif: false, labelStatus: 'Nonaktif', terkunci: false, labelKunci: 'Terbuka', tahunTerkunci: false,
    });
  });

  it('tabel memakai statusBarisSemester dan tidak lagi membaca TahunAjaran.is_aktif', () => {
    const kode = readFileSync(
      path.join(path.dirname(fileURLToPath(import.meta.url)), 'SemesterAjaranTable.jsx'),
      'utf8',
    );
    assert.ok(kode.includes('statusBarisSemester(item)'));
    assert.ok(!kode.includes('TahunAjaran?.is_aktif'));
    // Judul kolom menurut rancangan; isinya status semester (lihat periodeSemester.test.js).
    assert.ok(kode.includes('<th scope="col">Status</th>'));
  });
});
