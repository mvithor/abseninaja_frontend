import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { bacaPerangkatSaya } from './perangkatSaya.js';
import {
  bacaFinalisasi, dipilihDari, HEADER_FITUR, jelaskanGalatFinalisasi, susunBadanFinalisasi,
} from './finalisasiPerangkat.js';

describe('penanda klien dan kemampuan', () => {
  it('header penanda finalisasi sesuai kontrak 28.15', () => {
    assert.deepEqual(HEADER_FITUR, { 'x-client-features': 'perangkat-ajar-finalisasi-v1' });
  });

  it('kemampuan finalisasi dibaca dari jawaban daftar', () => {
    assert.equal(bacaPerangkatSaya({ data: [], kemampuan: ['lampiran_word', 'finalisasi'] }).finalisasi, true);
    assert.equal(bacaPerangkatSaya({ data: [], kemampuan: ['lampiran_word'] }).finalisasi, false);
    assert.equal(bacaPerangkatSaya({ data: [] }).finalisasi, false);
  });
});

describe('bacaFinalisasi', () => {
  it('bentuk lengkap dan bentuk tidak dikenal', () => {
    const badan = { data: {
      semester: { id: 's1', label: 'Ganjil 2026/2027', bisa_ditulis: true },
      siap: [{ dokumen_id: 'a', versi: 2, jenis: 'KKTP' }],
      terkunci: [{ dokumen_id: 'b' }], belum_diunggah: [{ dokumen_id: 'c' }],
      jumlah: { siap: 1, terkunci: 1, belum_diunggah: 1, peringatan: 0 },
    } };
    const f = bacaFinalisasi(badan);
    assert.equal(f.siap.length, 1);
    assert.equal(f.terkunci.length, 1);
    assert.equal(f.belumDiunggah.length, 1);
    assert.equal(f.bisaDitulis, true);
    assert.deepEqual(bacaFinalisasi(null), {
      semester: null, bisaDitulis: false, siap: [], terkunci: [], belumDiunggah: [], jumlah: { siap: 0, terkunci: 0, belum_diunggah: 0, peringatan: 0 },
    });
  });
});

describe('pilihan dokumen', () => {
  const siap = [{ dokumen_id: 'a', versi: 2 }, { dokumen_id: 'b', versi: 1 }, { dokumen_id: 'c', versi: 3 }];

  it('semua siap tercentang bawaan; yang dilepas tidak ikut', () => {
    assert.deepEqual(dipilihDari(siap, new Set()).map((d) => d.dokumen_id), ['a', 'b', 'c']);
    assert.deepEqual(dipilihDari(siap, new Set(['b'])).map((d) => d.dokumen_id), ['a', 'c']);
  });

  it('badan kiriman memuat dokumen_id dan versi yang dipilih, tanpa menghitung ulang', () => {
    const badan = susunBadanFinalisasi('sem-1', dipilihDari(siap, new Set(['b'])));
    assert.deepEqual(badan, {
      semester_ajaran_id: 'sem-1', sudah_diperiksa: true,
      dokumen: [{ dokumen_id: 'a', versi: 2 }, { dokumen_id: 'c', versi: 3 }],
    });
  });

  it('setelah muat ulang, pilihan yang dilepas tetap dilepas dan dokumen yang hilang dibuang', () => {
    const dilepas = new Set(['b', 'z']);
    const baru = [{ dokumen_id: 'b', versi: 1 }, { dokumen_id: 'c', versi: 4 }];
    assert.deepEqual(dipilihDari(baru, dilepas), [{ dokumen_id: 'c', versi: 4 }]);
  });
});

describe('jelaskanGalatFinalisasi', () => {
  const galat = (status, kode, msg) => ({ response: { status, data: { kode, msg } } });

  it('409 FINALISASI_BERUBAH meminta muat ulang daftar', () => {
    const j = jelaskanGalatFinalisasi(galat(409, 'FINALISASI_BERUBAH', 'Ada yang berubah'));
    assert.equal(j.muatUlang, true);
    assert.match(j.pesan, /berubah/i);
  });

  it('409 SEMESTER_ARSIP dan UNGGAHAN_TERKUNCI memuat ulang dengan pesan sendiri', () => {
    assert.equal(jelaskanGalatFinalisasi(galat(409, 'SEMESTER_ARSIP')).muatUlang, true);
    assert.match(jelaskanGalatFinalisasi(galat(409, 'SEMESTER_ARSIP')).pesan, /arsip/i);
    assert.match(jelaskanGalatFinalisasi(galat(409, 'UNGGAHAN_TERKUNCI')).pesan, /terkunci/i);
  });

  it('422 PERNYATAAN_WAJIB, 429, 503, 401, 403', () => {
    assert.match(jelaskanGalatFinalisasi(galat(422, 'PERNYATAAN_WAJIB')).pesan, /periksa/i);
    assert.match(jelaskanGalatFinalisasi(galat(429)).pesan, /terlalu banyak|beberapa saat/i);
    assert.match(jelaskanGalatFinalisasi(galat(503)).pesan, /sibuk|belum tersedia/i);
    assert.match(jelaskanGalatFinalisasi(galat(401)).pesan, /sesi/i);
    assert.match(jelaskanGalatFinalisasi(galat(403)).pesan, /akses|izin/i);
  });

  it('tidak memakai kata Anda atau em dash', () => {
    for (const s of [401, 403, 409, 422, 429, 503, 500]) {
      const { pesan } = jelaskanGalatFinalisasi(galat(s, s === 409 ? 'FINALISASI_BERUBAH' : s === 422 ? 'PERNYATAAN_WAJIB' : 'X'));
      assert.doesNotMatch(pesan, /Anda|—/);
    }
  });
});
