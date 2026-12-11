import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { analisisGalatUnggah } from '../../utils/galatUnggah.js';
import { uraiGalatPerangkat } from './galatPerangkat.js';

const urai = (status, data, opsi = {}, headers = {}) =>
  uraiGalatPerangkat(analisisGalatUnggah({ response: { status, data, headers } }), opsi);

describe('uraiGalatPerangkat', () => {
  it('WORD_FITUR_TIDAK_DIDUKUNG: msg server apa adanya, tanpa tombol kirim ulang', () => {
    const msg = 'Word memuat objek tertanam. Ganti objek itu dengan gambarnya, simpan sebagai .docx, lalu unggah lagi';
    const g = urai(422, { kode: 'WORD_FITUR_TIDAK_DIDUKUNG', msg });
    assert.equal(g.pesan, msg);
    assert.equal(g.dapatDiulangManual, false);
    assert.equal(g.menghentikanKirim, false);
  });

  it('penolakan isi berkas memakai msg server dan tidak memuat ulang daftar', () => {
    for (const [status, kode] of [
      [422, 'BERKAS_RUSAK'], [422, 'BERKAS_BERMAKRO'], [422, 'UKURAN_MELEBIHI_BATAS'], [415, 'TIPE_TIDAK_DIDUKUNG'],
    ]) {
      const g = urai(status, { kode, msg: `pesan ${kode}` });
      assert.equal(g.pesan, `pesan ${kode}`);
      assert.equal(g.muatUlangDaftar, false);
      assert.equal(g.tawarkanDuaLangkah, false);
    }
  });

  it('semua 409 memuat ulang daftar', () => {
    for (const kode of [
      'WORD_SUDAH_ADA', 'BELUM_ADA_PDF', 'VERSI_BERUBAH', 'SUDAH_DIUNGGAH', 'UNGGAHAN_TERKUNCI', 'SEMESTER_ARSIP',
      'SALIN_SEDANG_DIPROSES', 'SEMESTER_SEDANG_DIPROSES', 'KODE_BARU',
    ]) {
      assert.equal(urai(409, { kode, msg: 'x' }).muatUlangDaftar, true, kode);
    }
  });

  it('409 yang tidak akan berubah bila diulang menghentikan tombol kirim', () => {
    for (const kode of [
      'WORD_SUDAH_ADA', 'BELUM_ADA_PDF', 'VERSI_BERUBAH', 'SUDAH_DIUNGGAH', 'UNGGAHAN_TERKUNCI', 'SEMESTER_ARSIP',
    ]) {
      const g = urai(409, { kode, msg: 'x' });
      assert.equal(g.menghentikanKirim, true, kode);
      assert.equal(g.dapatDiulangManual, false, kode);
    }
  });

  it('semester sedang diproses atau disalin: dapat dicoba lagi oleh guru, tidak otomatis', () => {
    for (const kode of ['SALIN_SEDANG_DIPROSES', 'SEMESTER_SEDANG_DIPROSES']) {
      const g = urai(409, { kode, msg: 'Coba lagi sebentar' });
      assert.equal(g.dapatDiulangManual, true);
      assert.equal(g.ulangOtomatis, false);
      assert.equal(g.menghentikanKirim, false);
    }
  });

  it('413 pada kiriman gabungan menawarkan dua langkah, juga bila dari proksi tanpa kode', () => {
    const msg = 'Ukuran unggahan melebihi batas 10 MiB per permintaan.';
    assert.equal(urai(413, { kode: 'UKURAN_TOTAL_MELEBIHI_BATAS', msg }, { gabungan: true }).tawarkanDuaLangkah, true);
    const proksi = urai(413, '<html>', { gabungan: true });
    assert.equal(proksi.tawarkanDuaLangkah, true);
    assert.equal(proksi.pesan, msg);
    assert.equal(urai(413, { kode: 'UKURAN_TOTAL_MELEBIHI_BATAS', msg }).tawarkanDuaLangkah, false);
    assert.equal(urai(413, { kode: 'BATAS_FORMULIR_TERLAMPAUI', msg }, { gabungan: true }).tawarkanDuaLangkah, false);
  });

  it('413 untuk satu berkas yang terlalu besar bukan batas total: tanpa tawaran dua langkah', () => {
    const g = urai(413, { kode: 'UKURAN_MELEBIHI_BATAS', msg: 'Ukuran berkas melebihi batas.' }, { gabungan: true });
    assert.equal(g.tawarkanDuaLangkah, false);
    assert.equal(g.pesan, 'Ukuran berkas melebihi batas.');
  });

  it('429, 502, dan 503 mengikuti pembantu unggah bersama', () => {
    const sibuk = urai(429, { kode: 'UNGGAHAN_TERLALU_BANYAK', msg: 'Masih ada unggahan.' }, {}, { 'retry-after': '7' });
    assert.match(sibuk.pesan, /7 detik/);
    assert.equal(sibuk.dapatDiulangManual, true);
    assert.equal(urai(502, { kode: 'PENYIMPANAN_GAGAL', msg: 'Penyimpanan berkas gagal.' }).dapatDiulangManual, true);
    assert.equal(urai(503, { kode: 'UNGGAHAN_SIBUK' }).ulangOtomatis, true);
    assert.equal(urai(502, '<html>').hasilTidakPasti, true);
  });

  it('putus jaringan tetap hasil belum pasti tanpa ulang otomatis', () => {
    const g = uraiGalatPerangkat(analisisGalatUnggah(new Error('Network Error')), { gabungan: true });
    assert.equal(g.hasilTidakPasti, true);
    assert.equal(g.ulangOtomatis, false);
    assert.equal(g.muatUlangDaftar, false);
  });
});
