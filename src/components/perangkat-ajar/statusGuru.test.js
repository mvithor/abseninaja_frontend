import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { STATUS_CONFIG } from './perangkatAjarConfig.js';
import {
  KATEGORI, kategoriDokumen, LABEL_KATEGORI, teksKunciDibuka,
} from './statusGuru.js';

const SEKARANG = new Date('2026-12-16T03:00:00Z');
const dok = (lebih = {}) => ({ id: 'd1', status: 'belum_unggah', terkunci: false, kunci_dibuka: null, draf: null, deadline: null, ...lebih });

describe('kamus status guru: label dasar sama dengan kamus Waka', () => {
  it('empat status dasar memakai label STATUS_CONFIG, bukan teks sendiri', () => {
    assert.equal(LABEL_KATEGORI[KATEGORI.BELUM_UNGGAH], STATUS_CONFIG.belum_unggah.label);
    assert.equal(LABEL_KATEGORI[KATEGORI.MENUNGGU], STATUS_CONFIG.menunggu_validasi.label);
    assert.equal(LABEL_KATEGORI[KATEGORI.PERLU_REVISI], STATUS_CONFIG.perlu_revisi.label);
    assert.equal(LABEL_KATEGORI[KATEGORI.DISETUJUI], STATUS_CONFIG.disetujui.label);
  });

  it('keadaan tambahan memiliki label sendiri dan kamus Waka tidak berubah', () => {
    assert.equal(LABEL_KATEGORI[KATEGORI.TERKUNCI], 'Terkunci');
    assert.equal(LABEL_KATEGORI[KATEGORI.KUNCI_DIBUKA], 'Kunci dibuka');
    assert.equal(LABEL_KATEGORI[KATEGORI.DRAF_BELUM_DIKIRIM], 'Belum dikirim');
    assert.equal(LABEL_KATEGORI[KATEGORI.DRAF_PERBAIKAN], 'Perbaikan belum dikirim');
    assert.deepEqual(Object.keys(STATUS_CONFIG), ['belum_unggah', 'menunggu_validasi', 'perlu_revisi', 'disetujui']);
  });
});

describe('kategoriDokumen', () => {
  it('status dasar', () => {
    assert.equal(kategoriDokumen(dok({ status: 'disetujui' }), SEKARANG), KATEGORI.DISETUJUI);
    assert.equal(kategoriDokumen(dok({ status: 'menunggu_validasi' }), SEKARANG), KATEGORI.MENUNGGU);
    assert.equal(kategoriDokumen(dok({ status: 'perlu_revisi' }), SEKARANG), KATEGORI.PERLU_REVISI);
    assert.equal(kategoriDokumen(dok(), SEKARANG), KATEGORI.BELUM_UNGGAH);
  });

  it('terkunci dari server', () => {
    assert.equal(kategoriDokumen(dok({ terkunci: true }), SEKARANG), KATEGORI.TERKUNCI);
  });

  it('kunci dibuka Waka yang masih berlaku mengalahkan Belum Unggah, kunci yang sudah lewat tidak', () => {
    const aktif = { sampai: '2026-12-18T05:00:00Z', alasan: 'x', oleh: 'Waka', pada: '2026-12-15T01:00:00Z' };
    assert.equal(kategoriDokumen(dok({ kunci_dibuka: aktif }), SEKARANG), KATEGORI.KUNCI_DIBUKA);
    assert.equal(kategoriDokumen(dok({ status: 'perlu_revisi', kunci_dibuka: aktif }), SEKARANG), KATEGORI.KUNCI_DIBUKA);
    assert.equal(kategoriDokumen(dok({ kunci_dibuka: { ...aktif, sampai: '2026-12-10T05:00:00Z' } }), SEKARANG), KATEGORI.BELUM_UNGGAH);
  });

  it('kunci dibuka tidak menimpa status yang sudah menunggu atau disetujui', () => {
    const aktif = { sampai: '2026-12-18T05:00:00Z' };
    assert.equal(kategoriDokumen(dok({ status: 'menunggu_validasi', kunci_dibuka: aktif }), SEKARANG), KATEGORI.MENUNGGU);
    assert.equal(kategoriDokumen(dok({ status: 'disetujui', kunci_dibuka: aktif }), SEKARANG), KATEGORI.DISETUJUI);
  });

  it('draf: Belum dikirim untuk belum_unggah, Perbaikan belum dikirim untuk perlu_revisi', () => {
    const draf = { versi: 2, nama_file: 'a.pdf' };
    assert.equal(kategoriDokumen(dok({ draf }), SEKARANG), KATEGORI.DRAF_BELUM_DIKIRIM);
    assert.equal(kategoriDokumen(dok({ status: 'perlu_revisi', draf }), SEKARANG), KATEGORI.DRAF_PERBAIKAN);
    assert.equal(kategoriDokumen(dok({ draf: null }), SEKARANG), KATEGORI.BELUM_UNGGAH);
  });

  it('draf tidak ada bila bidang tidak dikirim server (backend lama)', () => {
    const lama = dok();
    delete lama.draf;
    assert.equal(kategoriDokumen(lama, SEKARANG), KATEGORI.BELUM_UNGGAH);
  });
});

describe('teksKunciDibuka', () => {
  it('kalimat memakai zona sekolah dan tidak memakai kata Anda', () => {
    const teks = teksKunciDibuka(dok({ kunci_dibuka: { sampai: '2026-12-18T05:00:00Z' } }), 'Asia/Jakarta', SEKARANG);
    assert.match(teks, /^Kunci dibuka Waka sampai 18 Des 2026/);
    assert.match(teks, /12\.00/);
    assert.doesNotMatch(teks, /Anda/);
  });

  it('kosong bila kunci tidak berlaku', () => {
    assert.equal(teksKunciDibuka(dok(), 'Asia/Jakarta', SEKARANG), '');
    assert.equal(teksKunciDibuka(dok({ kunci_dibuka: { sampai: '2026-12-10T05:00:00Z' } }), 'Asia/Jakarta', SEKARANG), '');
  });
});
