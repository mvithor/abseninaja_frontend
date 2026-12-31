// W9-1 butir 5: galat tanggal dari server, semester terkunci, dan server lama.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { KODE_GALAT_SEMESTER, klasifikasiGalatSemester } from './aktivasiSemester.js';
import { keteranganTanggal } from './tanggalSemester.js';

const galat = (status, data) => Object.assign(new Error(String(status)), { response: { status, data } });
const berkode = (kode, msg = 'teks server') => galat(409, { message: msg, msg, kode });

describe('galat tanggal semester', () => {
  it('SEMESTER_TANGGAL_WAJIB: arahan mengisi kedua tanggal', () => {
    const info = klasifikasiGalatSemester(berkode('SEMESTER_TANGGAL_WAJIB'));
    assert.equal(info.jenis, 'GALAT');
    assert.equal(info.kode, KODE_GALAT_SEMESTER.TANGGAL_WAJIB);
    assert.match(info.pesan, /Isi tanggal mulai dan tanggal selesai/);
    assert.match(info.pesan, /Belum ada yang disimpan/);
  });

  it('SEMESTER_TANGGAL_TUMPANG_TINDIH: menjelaskan ujung yang sama dan tempat memeriksa', () => {
    const info = klasifikasiGalatSemester(berkode('SEMESTER_TANGGAL_TUMPANG_TINDIH'));
    assert.equal(info.kode, KODE_GALAT_SEMESTER.TANGGAL_TUMPANG_TINDIH);
    assert.match(info.pesan, /bertumpang tindih/);
    assert.match(info.pesan, /Periode di daftar semester/);
    assert.match(info.pesan, /Belum ada yang disimpan/);
    assert.doesNotMatch(info.pesan, /\bAnda\b/);
  });

  it('400 menampilkan msg server; 409 terkunci menampilkan msg server', () => {
    const msg = 'Tanggal selesai semester harus sesudah tanggal mulai.';
    assert.equal(klasifikasiGalatSemester(galat(400, { success: false, msg })).pesan, msg);
    const terkunci = 'Semester terkunci dan tidak dapat diubah (kecuali membuka kunci)';
    assert.equal(klasifikasiGalatSemester(galat(409, { msg: terkunci })).pesan, terkunci);
  });

  it('status bukan 409 berkode tanggal tidak memakai teks 409', () => {
    const msg = 'Isian tanggal ditolak';
    for (const kode of [KODE_GALAT_SEMESTER.TANGGAL_WAJIB, KODE_GALAT_SEMESTER.TANGGAL_TUMPANG_TINDIH]) {
      for (const status of [400, 422]) {
        assert.equal(klasifikasiGalatSemester(galat(status, { msg, kode })).pesan, msg);
      }
      assert.equal(klasifikasiGalatSemester(galat(500, { msg, kode }), { pesanBawaan: 'bawaan' }).pesan, 'bawaan');
    }
  });

  it('keterangan semester terkunci', () => {
    assert.match(keteranganTanggal({ terkunci: true }), /Buka kunci/);
    assert.doesNotMatch(keteranganTanggal({ terkunci: true, aktif: true }), /Wajib diisi/);
  });
});
