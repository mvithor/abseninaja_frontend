// Ketepatan waktu tidak ada di kontrak dasbor kepala sekolah: tidak ditawarkan, tidak berkolom, dan tidak dijanjikan.
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  KETERANGAN_HALAMAN, KOMPONEN_PERINGKAT, komponenTampil,
} from '../../../apps/kepala-sekolah/aturanKinerjaGuru.js';

describe('ketepatan waktu disembunyikan', () => {
  it('pilihan dan kolom tanpa ketepatan waktu, sisanya utuh dan berurutan', () => {
    assert.deepEqual(komponenTampil(KOMPONEN_PERINGKAT).map((k) => k.nilai), ['gabungan', 'kehadiran_mengajar', 'keterisian', 'perangkat_ajar', 'tugas_penilaian']);
    assert.deepEqual(komponenTampil([{ kunci: 'ketepatan_waktu' }, { kunci: 'keterisian' }]), [{ kunci: 'keterisian' }]);
  });

  it('keterangan halaman tidak menjanjikannya', () => {
    assert.doesNotMatch(KETERANGAN_HALAMAN, /ketepatan/i);
  });

  it('tabel, kartu ponsel, dan pilihan urut memakai penyaring yang sama', () => {
    const tab = readFileSync(new URL('./kinerja-guru/TabPeringkat.jsx', import.meta.url), 'utf8');
    assert.equal(tab.match(/komponenTampil\(b\.komponen\)\.map/g)?.length, 2);
    assert.match(tab, /komponenTampil\(isi\.baris\[0\]\?\.komponen \?\? \[\]\)\.map/);
    assert.match(tab, /komponenTampil\(KOMPONEN_PERINGKAT\)\.map/);
    assert.doesNotMatch(tab, /[^(]b\.komponen\.map|\{KOMPONEN_PERINGKAT\.map/);
  });
});
