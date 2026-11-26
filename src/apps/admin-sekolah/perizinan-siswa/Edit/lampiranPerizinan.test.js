import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ambilNamaDariUrl,
  tentukanTampilanLampiran,
  uraikanResponsLampiranUrl,
} from './lampiranPerizinan.js';

const BERKAS_PDF = {
  id: '11111111-1111-4111-8111-111111111111',
  tipe: 'application/pdf',
  ukuran: 120_000,
  nama: 'lampiran-izin-murid.pdf',
  unduh: '/api/v1/admin-sekolah/berkas/izin-siswa/22222222-2222-4222-8222-222222222222',
};

const BERKAS_HEIC = {
  id: '33333333-3333-4333-8333-333333333333',
  tipe: 'image/heic',
  ukuran: 500_000,
  nama: 'foto-surat.heic',
  unduh: '/api/v1/admin-sekolah/berkas/izin-siswa/22222222-2222-4222-8222-222222222222',
};

describe('ambilNamaDariUrl', () => {
  it('mengambil nama berkas dari URL http/https', () => {
    assert.equal(
      ambilNamaDariUrl('https://res.cloudinary.com/demo/image/upload/v1/surat%20izin.pdf?sig=1'),
      'surat izin.pdf'
    );
  });

  it('mengembalikan string kosong untuk masukan kosong', () => {
    assert.equal(ambilNamaDariUrl(''), '');
    assert.equal(ambilNamaDariUrl(null), '');
  });
});

describe('tentukanTampilanLampiran', () => {
  it('memprioritaskan objek berkas dibanding urlLama', () => {
    const hasil = tentukanTampilanLampiran(BERKAS_PDF, 'https://contoh.test/lama.jpg');
    assert.equal(hasil.ada, true);
    assert.equal(hasil.jenis, 'berkas');
    assert.equal(hasil.nama, 'lampiran-izin-murid.pdf');
    assert.equal(hasil.isPdf, true);
    assert.equal(hasil.bisaPratinjau, true);
  });

  it('menandai berkas HEIC tidak bisa dipratinjau', () => {
    const hasil = tentukanTampilanLampiran(BERKAS_HEIC, null);
    assert.equal(hasil.ada, true);
    assert.equal(hasil.jenis, 'berkas');
    assert.equal(hasil.isPdf, false);
    assert.equal(hasil.bisaPratinjau, false);
  });

  it('menggunakan URL warisan saat berkas kosong', () => {
    const hasil = tentukanTampilanLampiran(null, 'https://contoh.test/surat.pdf');
    assert.equal(hasil.ada, true);
    assert.equal(hasil.jenis, 'warisan');
    assert.equal(hasil.nama, 'surat.pdf');
    assert.equal(hasil.isPdf, true);
  });

  it('menolak URL warisan non-http(s) dan mengembalikan tidak ada', () => {
    const hasil = tentukanTampilanLampiran(null, 'javascript:alert(1)');
    assert.equal(hasil.ada, false);
    assert.equal(hasil.jenis, null);
    assert.equal(hasil.nama, '-');
  });
});

describe('uraikanResponsLampiranUrl', () => {
  it('mengenali respons baru { data: { berkas } }', () => {
    const hasil = uraikanResponsLampiranUrl({ data: { berkas: BERKAS_PDF } });
    assert.equal(hasil?.jenis, 'berkas');
    assert.equal(hasil?.berkas.unduh, BERKAS_PDF.unduh);
    assert.equal(hasil?.sumber.bisaPratinjau, true);
  });

  it('menolak respons { data: { berkas } } dengan jalur unduh tidak aman', () => {
    const hasil = uraikanResponsLampiranUrl({
      data: {
        berkas: { ...BERKAS_PDF, unduh: 'https://jahat.test/berkas' },
        url: 'https://contoh.test/lama.pdf',
      },
    });
    assert.equal(hasil, null);
  });

  it('mengenali respons warisan { data: { url, content_type } } untuk PDF dan gambar', () => {
    const pdf = uraikanResponsLampiranUrl({
      data: {
        url: 'https://res.cloudinary.com/demo/raw/upload/abc',
        content_type: 'application/pdf',
        embed: true,
      },
    });
    assert.equal(pdf?.jenis, 'warisan');
    assert.equal(pdf?.isPdf, true);

    const gambar = uraikanResponsLampiranUrl({
      data: {
        url: 'https://res.cloudinary.com/demo/image/upload/abc.jpg',
        content_type: 'image/*',
      },
    });
    assert.equal(gambar?.jenis, 'warisan');
    assert.equal(gambar?.isPdf, false);
  });

  it('menolak URL tidak aman atau payload kosong', () => {
    assert.equal(uraikanResponsLampiranUrl({ data: { url: 'data:text/html,hi' } }), null);
    assert.equal(uraikanResponsLampiranUrl({}), null);
    assert.equal(uraikanResponsLampiranUrl(null), null);
  });
});
