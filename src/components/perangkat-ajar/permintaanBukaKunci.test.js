// Permintaan buka kunci guru (K11): hanya bila jawaban daftar memuat kunci `permintaan_buka_kunci`, tombol mengikuti
// keadaan dokumen dan status permintaan, serta pesan galat per kode kontrak (operasional.MD 69).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  alasanSah, bisaBatalPermintaan, bisaMintaBukaKunci, calonPermintaan, catatanPermintaan, menungguKeputusan,
  pesanGalatBukaKunci,
} from './permintaanBukaKunci.js';

const SEKARANG = new Date('2026-12-16T08:00:00+07:00');
const LEWAT = '2026-12-01T23:59:00+07:00';
const NANTI = '2026-12-31T23:59:00+07:00';
const dok = (lain = {}) => ({
  id: 'd-1', status: 'belum_unggah', terkunci: true, kunci_dibuka: null, draf: null, deadline: LEWAT,
  permintaan_buka_kunci: null, ...lain,
});
const minta = (status, lain = {}) => ({ id: 'p-1', status, alasan: 'Berkas baru selesai', catatan_keputusan: null, ditutup_sistem: null, ...lain });
const tanpaPenanda = () => { const d = dok(); delete d.permintaan_buka_kunci; return d; };
const galat = (status, kode) => ({ response: { status, data: kode ? { kode } : {} } });

describe('tombol permintaan', () => {
  it('server lama (tanpa kunci permintaan_buka_kunci): tidak ada tombol dan tidak ada catatan', () => {
    assert.equal(bisaMintaBukaKunci(tanpaPenanda(), SEKARANG), false);
    assert.equal(bisaBatalPermintaan(tanpaPenanda()), false);
    assert.equal(catatanPermintaan(tanpaPenanda(), SEKARANG), '');
  });

  it('minta: hanya dokumen terkunci, di semester aktif, tanpa permintaan yang menunggu', () => {
    assert.equal(bisaMintaBukaKunci(dok(), SEKARANG), true);
    assert.equal(bisaMintaBukaKunci(dok({ permintaan_buka_kunci: minta('DITOLAK') }), SEKARANG), true);
    assert.equal(bisaMintaBukaKunci(dok({ permintaan_buka_kunci: minta('MENUNGGU') }), SEKARANG), false);
    assert.equal(bisaMintaBukaKunci(dok({ terkunci: false, deadline: NANTI }), SEKARANG), false);
    assert.equal(bisaMintaBukaKunci(dok(), SEKARANG, { arsip: true }), false);
  });

  it('batal: hanya permintaan MENUNGGU di semester aktif', () => {
    assert.equal(bisaBatalPermintaan(dok({ permintaan_buka_kunci: minta('MENUNGGU') })), true);
    assert.equal(bisaBatalPermintaan(dok({ permintaan_buka_kunci: minta('DIBATALKAN') })), false);
    assert.equal(bisaBatalPermintaan(dok({ permintaan_buka_kunci: minta('MENUNGGU') }), { arsip: true }), false);
    assert.equal(menungguKeputusan(dok({ permintaan_buka_kunci: minta('MENUNGGU') })), true);
    assert.equal(menungguKeputusan(dok()), false);
  });

  it('catatan: ditolak beserta catatan Waka, atau ditutup sistem; hanya selagi masih terkunci', () => {
    const ditolak = dok({ permintaan_buka_kunci: minta('DITOLAK', { catatan_keputusan: 'Sudah lewat rapat' }) });
    assert.equal(catatanPermintaan(ditolak, SEKARANG), 'Permintaan ditolak. Catatan Waka: Sudah lewat rapat');
    const ditutup = dok({ permintaan_buka_kunci: minta('DIBATALKAN', { ditutup_sistem: 'KELAS_BERUBAH' }) });
    assert.match(catatanPermintaan(ditutup, SEKARANG), /ditutup karena pengampu atau kelas/);
    assert.equal(catatanPermintaan(dok({ permintaan_buka_kunci: minta('DIBATALKAN') }), SEKARANG), '');
    assert.equal(catatanPermintaan({ ...ditolak, terkunci: false, deadline: NANTI }, SEKARANG), '');
  });

  it('calon untuk catatan atas: dokumen terkunci pertama yang boleh diminta', () => {
    const daftar = [{ id: 1, dokumen: [dok({ id: 'a', permintaan_buka_kunci: minta('MENUNGGU') })] }, { id: 2, dokumen: [dok({ id: 'b' })] }];
    assert.equal(calonPermintaan(daftar, SEKARANG).dokumen.id, 'b');
    assert.equal(calonPermintaan(daftar, SEKARANG).penugasan.id, 2);
    assert.equal(calonPermintaan([{ id: 1, dokumen: [tanpaPenanda()] }], SEKARANG), null);
  });
});

describe('alasan dan galat', () => {
  it('alasan 5 sampai 500 karakter sesudah spasi tepi dibuang, dihitung per karakter', () => {
    assert.equal(alasanSah('  abcd  '), false);
    assert.equal(alasanSah(' abcde '), true);
    assert.equal(alasanSah('x'.repeat(500)), true);
    assert.equal(alasanSah('x'.repeat(501)), false);
    assert.equal(alasanSah('😀'.repeat(500)), true);
  });

  it('tiap kode kontrak punya pesan; 409 dan 404 memuat ulang daftar', () => {
    const uji = (status, kode) => pesanGalatBukaKunci(galat(status, kode));
    ['SEMESTER_ARSIP', 'PENUGASAN_BERPINDAH', 'DOKUMEN_TIDAK_TERKUNCI', 'PERMINTAAN_SUDAH_ADA', 'PERMINTAAN_TIDAK_MENUNGGU']
      .forEach((kode) => {
        assert.equal(uji(409, kode).muatUlang, true, kode);
        assert.doesNotMatch(uji(409, kode).pesan, /gagal dikirim|\bAnda\b/, kode);
      });
    assert.match(uji(404, 'TIDAK_DITEMUKAN').pesan, /tidak ditemukan/);
    assert.match(uji(404).pesan, /belum tersedia/);
    assert.match(uji(422, 'ISIAN_TIDAK_SAH').pesan, /5 sampai 500/);
    assert.match(uji(429).pesan, /Terlalu banyak/);
    assert.match(pesanGalatBukaKunci(new Error('jaringan')).pesan, /Periksa koneksi/);
  });
});
