import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  analisisGalatUnggah,
  bacaRetryAfterDetik,
  BATAS_DOKUMEN_BYTE,
  BATAS_GAMBAR_BYTE,
  BATAS_TOTAL_BYTE,
  deteksiJenisBerkasUnggah,
  ekstrakInfoGalatUnggah,
  jepitJedaDetik,
  validasiBerkasUnggah,
  validasiSatuBerkasUnggah,
} from './galatUnggah.js';

const buatFileTiruan = (name, type, size) => ({ name, type, size });

const galatHttp = (status, data, headers = {}) => ({
  response: { status, data, headers },
});

describe('validasiBerkasUnggah dan deteksiJenisBerkasUnggah', () => {
  it('mengenali gambar JPG, PNG, WebP, HEIC (termasuk tanpa MIME) hingga tepat 12 MiB', () => {
    assert.equal(BATAS_GAMBAR_BYTE, 12 * 1024 * 1024);

    const daftar = [
      buatFileTiruan('a.jpg', 'image/jpeg', BATAS_GAMBAR_BYTE),
      buatFileTiruan('b.png', 'image/png', 1024),
      buatFileTiruan('c.webp', 'image/webp', 1024),
      buatFileTiruan('d.HEIC', '', 1024),
      buatFileTiruan('e.heif', 'application/octet-stream', 1024),
    ];

    for (const f of daftar) {
      assert.equal(deteksiJenisBerkasUnggah(f)?.kategori, 'gambar');
      assert.equal(validasiSatuBerkasUnggah(f).valid, true);
    }

    const terlaluBesar = buatFileTiruan('besar.heic', '', BATAS_GAMBAR_BYTE + 1);
    const hasil = validasiSatuBerkasUnggah(terlaluBesar);
    assert.equal(hasil.valid, false);
    assert.equal(hasil.galat[0].kode, 'UKURAN_MELEBIHI_BATAS');
  });

  it('mengenali dokumen PDF, DOCX, XLSX, PPTX hingga tepat 9.961.472 byte', () => {
    assert.equal(BATAS_DOKUMEN_BYTE, 9_961_472);

    const daftar = [
      buatFileTiruan('a.pdf', 'application/pdf', BATAS_DOKUMEN_BYTE),
      buatFileTiruan(
        'b.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        2048
      ),
      buatFileTiruan(
        'c.xlsx',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        2048
      ),
      buatFileTiruan(
        'd.pptx',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        2048
      ),
      buatFileTiruan('e.docx', '', 2048),
    ];

    for (const f of daftar) {
      assert.equal(deteksiJenisBerkasUnggah(f)?.kategori, 'dokumen');
      assert.equal(validasiSatuBerkasUnggah(f).valid, true);
    }

    const lewatBatas = buatFileTiruan('besar.pdf', 'application/pdf', BATAS_DOKUMEN_BYTE + 1);
    const hasil = validasiSatuBerkasUnggah(lewatBatas);
    assert.equal(hasil.valid, false);
    assert.equal(hasil.galat[0].kode, 'UKURAN_MELEBIHI_BATAS');
  });

  it('menolak MIME terlarang walau ekstensi menyamar sebagai gambar/PDF', () => {
    assert.equal(deteksiJenisBerkasUnggah(buatFileTiruan('palsu.jpg', 'text/html', 100)), null);
    assert.equal(deteksiJenisBerkasUnggah(buatFileTiruan('palsu.png', 'image/svg+xml', 100)), null);
    const hasil = validasiSatuBerkasUnggah(buatFileTiruan('palsu.pdf', 'text/html', 100));
    assert.equal(hasil.valid, false);
    assert.equal(hasil.galat[0].kode, 'TIPE_TIDAK_DIDUKUNG');
  });

  it('menegakkan batas total 30 MiB per permintaan', () => {
    assert.equal(BATAS_TOTAL_BYTE, 30 * 1024 * 1024);

    const pas = [
      buatFileTiruan('1.jpg', 'image/jpeg', 10 * 1024 * 1024),
      buatFileTiruan('2.jpg', 'image/jpeg', 10 * 1024 * 1024),
      buatFileTiruan('3.jpg', 'image/jpeg', 10 * 1024 * 1024),
    ];
    assert.equal(validasiBerkasUnggah(pas).valid, true);

    const lewat = [
      ...pas,
      buatFileTiruan('4.jpg', 'image/jpeg', 1),
    ];
    const hasil = validasiBerkasUnggah(lewat);
    assert.equal(hasil.valid, false);
    assert.equal(hasil.galat[0].kode, 'UKURAN_TOTAL_MELEBIHI_BATAS');
  });

  it('membolehkan pemanggil mengecilkan batas tetapi tidak melampaui batas kontrak', () => {
    const foto6Mib = buatFileTiruan('logo.png', 'image/png', 6 * 1024 * 1024);
    const ditolak = validasiSatuBerkasUnggah(foto6Mib, { batasGambarByte: 5 * 1024 * 1024 });
    assert.equal(ditolak.valid, false);
    assert.equal(ditolak.galat[0].kode, 'UKURAN_MELEBIHI_BATAS');

    // Pemanggil tidak dapat melonggarkan batas melebihi 12 MiB.
    const foto15Mib = buatFileTiruan('raksasa.jpg', 'image/jpeg', 15 * 1024 * 1024);
    const tetapDitolak = validasiSatuBerkasUnggah(foto15Mib, { batasGambarByte: 20 * 1024 * 1024 });
    assert.equal(tetapDitolak.valid, false);

    // Pemanggil dapat membatasi kategori / format / jumlah.
    const pdfPadaGambar = validasiSatuBerkasUnggah(
      buatFileTiruan('a.pdf', 'application/pdf', 1000),
      { kategoriDiizinkan: ['gambar'] }
    );
    assert.equal(pdfPadaGambar.valid, false);
    assert.equal(pdfPadaGambar.galat[0].kode, 'TIPE_TIDAK_DIDUKUNG');

    const terlaluBanyak = validasiBerkasUnggah(
      [buatFileTiruan('1.jpg', 'image/jpeg', 100), buatFileTiruan('2.jpg', 'image/jpeg', 100)],
      { maksJumlah: 1 }
    );
    assert.equal(terlaluBanyak.valid, false);
    assert.equal(terlaluBanyak.galat[0].kode, 'JUMLAH_MELEBIHI_BATAS');
  });

  it('menolak .xls pada validasi bawaan, tetapi menerimanya saat diminta eksplisit di formatDiizinkan', () => {
    const xlsMime = buatFileTiruan('data.xls', 'application/vnd.ms-excel', 2048);
    const xlsEkstensi = buatFileTiruan('data.xls', '', 2048);

    assert.equal(validasiSatuBerkasUnggah(xlsMime).valid, false);
    assert.equal(validasiSatuBerkasUnggah(xlsEkstensi).valid, false);

    assert.equal(
      validasiSatuBerkasUnggah(xlsMime, {
        formatDiizinkan: ['xlsx', 'xls'],
        batasDokumenByte: 5 * 1024 * 1024,
      }).valid,
      true
    );
    assert.equal(
      validasiSatuBerkasUnggah(xlsEkstensi, {
        formatDiizinkan: ['xlsx', 'xls'],
        batasDokumenByte: 5 * 1024 * 1024,
      }).valid,
      true
    );
  });
});

describe('bacaRetryAfterDetik dan jepitJedaDetik', () => {
  it('membaca detik, menjepit ke 1..30, dan mendukung HTTP-date serta header case-insensitive', () => {
    assert.equal(jepitJedaDetik(0), 1);
    assert.equal(jepitJedaDetik(-5), 1);
    assert.equal(jepitJedaDetik(99), 30);
    assert.equal(jepitJedaDetik(7.2), 8);

    assert.equal(bacaRetryAfterDetik({ 'Retry-After': '10' }), 10);
    assert.equal(bacaRetryAfterDetik({ 'retry-after': '0' }), 1);
    assert.equal(bacaRetryAfterDetik({ 'RETRY-AFTER': '60' }), 30);
    assert.equal(bacaRetryAfterDetik({ get: (k) => (k === 'retry-after' ? '12' : null) }), 12);

    const sekarang = Date.parse('2026-11-26T10:00:00Z');
    assert.equal(
      bacaRetryAfterDetik({ 'Retry-After': 'Thu, 26 Nov 2026 10:00:14 GMT' }, sekarang),
      14
    );
    assert.equal(
      bacaRetryAfterDetik({ 'Retry-After': 'Thu, 26 Nov 2026 10:05:00 GMT' }, sekarang),
      30
    );

    assert.equal(bacaRetryAfterDetik({}), null);
    assert.equal(bacaRetryAfterDetik({ 'Retry-After': 'bukan-angka' }), null);
  });
});

describe('analisisGalatUnggah', () => {
  it('hanya 503 UNGGAHAN_SIBUK dan KONVERSI_SIBUK yang memicu ulang otomatis, dengan jeda terjepit', () => {
    const a = analisisGalatUnggah(
      galatHttp(503, { kode: 'UNGGAHAN_SIBUK', msg: 'Server sibuk', message: 'Server sibuk' }, { 'Retry-After': '12' })
    );
    assert.equal(a.ulangOtomatis, true);
    assert.equal(a.hasilTidakPasti, false);
    assert.equal(a.jedaDetik, 12);
    assert.equal(a.pesan, 'Server sibuk');

    const b = analisisGalatUnggah(galatHttp(503, { kode: 'KONVERSI_SIBUK', msg: 'Konversi antre' }));
    assert.equal(b.ulangOtomatis, true);
    assert.equal(b.jedaDetik, 5);

    const c = analisisGalatUnggah(galatHttp(503, { kode: 'KONVERSI_SIBUK' }, { 'retry-after': '45' }));
    assert.equal(c.jedaDetik, 30);
    assert.equal(c.adaHeaderRetryAfter, true);
  });

  it('503 lain, dengan atau tanpa Retry-After, tidak diulang otomatis dan hasilnya belum pasti', () => {
    const sampel = [
      [{ msg: 'Layanan sesi tidak tersedia' }, {}],
      [{ msg: 'Audit berkas sedang tidak tersedia.', kode: 'AUDIT_BERKAS_TIDAK_TERSEDIA' }, { 'Retry-After': '5' }],
      [{ msg: 'Antrean gambar penuh' }, { 'retry-after': '45' }],
      ['<html>503 Service Unavailable</html>', { 'Retry-After': '0' }],
      ['<html>503</html>', {}],
      [{ kode: 'unggahan_sibuk' }, { 'Retry-After': '5' }],
    ];
    for (const [badan, header] of sampel) {
      const info = analisisGalatUnggah(galatHttp(503, badan, header));
      assert.equal(info.ulangOtomatis, false);
      assert.equal(info.hasilTidakPasti, true);
      assert.equal(info.dapatDiulangManual, true);
      assert.equal(info.jedaDetik, null);
      assert.match(info.pesan, /periksa daftar/i);
      assert.ok(!info.pesan.includes('<html'));
    }
    const berpesan = analisisGalatUnggah(galatHttp(503, { msg: 'Layanan sesi tidak tersedia.' }));
    assert.match(berpesan.pesan, /^Layanan sesi tidak tersedia\. /);
  });

  it('429 UNGGAHAN_TERLALU_BANYAK menampilkan jeda dan hanya ulang manual', () => {
    const info = analisisGalatUnggah(
      galatHttp(
        429,
        { kode: 'UNGGAHAN_TERLALU_BANYAK', msg: 'Unggahan bersamaan melebihi batas.' },
        { 'Retry-After': '9' }
      )
    );
    assert.equal(info.ulangOtomatis, false);
    assert.equal(info.dapatDiulangManual, true);
    assert.equal(info.jedaDetik, 9);
    assert.match(info.pesan, /9 detik/);
  });

  it('408 UNGGAHAN_TERLALU_LAMA hanya ulang manual', () => {
    const info = analisisGalatUnggah(galatHttp(408, { kode: 'UNGGAHAN_TERLALU_LAMA' }));
    assert.equal(info.ulangOtomatis, false);
    assert.equal(info.dapatDiulangManual, true);
  });

  it('502 proksi non-JSON, galat jaringan, dan timeout menandai hasilTidakPasti dan meminta periksa daftar dulu', () => {
    const err502Html = analisisGalatUnggah(galatHttp(502, '<html>502 Bad Gateway</html>'));
    assert.equal(err502Html.ulangOtomatis, false);
    assert.equal(err502Html.dapatDiulangManual, true);
    assert.equal(err502Html.hasilTidakPasti, true);
    assert.ok(!err502Html.pesan.includes('<html'));
    assert.match(err502Html.pesan, /periksa daftar/i);

    const err502Kosong = analisisGalatUnggah(galatHttp(502, ''));
    assert.equal(err502Kosong.hasilTidakPasti, true);
    assert.equal(err502Kosong.ulangOtomatis, false);

    // 502 dari server dengan badan JSON terstruktur tidak ambigu (terjadi sebelum commit).
    const err502Json = analisisGalatUnggah(
      galatHttp(502, { msg: 'Layanan penyimpanan berkas bermasalah.' })
    );
    assert.equal(err502Json.ulangOtomatis, false);
    assert.equal(err502Json.dapatDiulangManual, true);
    assert.equal(err502Json.hasilTidakPasti, false);
    assert.equal(err502Json.pesan, 'Layanan penyimpanan berkas bermasalah.');

    const errJaringan = analisisGalatUnggah(new Error('Network Error'));
    assert.equal(errJaringan.ulangOtomatis, false);
    assert.equal(errJaringan.dapatDiulangManual, true);
    assert.equal(errJaringan.hasilTidakPasti, true);
    assert.match(errJaringan.pesan, /periksa daftar/i);

    const errTimeout = analisisGalatUnggah({ code: 'ECONNABORTED', message: 'timeout of 120000ms exceeded' });
    assert.equal(errTimeout.ulangOtomatis, false);
    assert.equal(errTimeout.dapatDiulangManual, true);
    assert.equal(errTimeout.hasilTidakPasti, true);
    assert.match(errTimeout.pesan, /periksa daftar/i);

    // Galat pasti lainnya (503 sibuk, 429, 408, 409, 413, batal) memiliki hasilTidakPasti: false.
    assert.equal(analisisGalatUnggah(galatHttp(503, { kode: 'UNGGAHAN_SIBUK' })).hasilTidakPasti, false);
    assert.equal(analisisGalatUnggah(galatHttp(429, { kode: 'UNGGAHAN_TERLALU_BANYAK' })).hasilTidakPasti, false);
    assert.equal(analisisGalatUnggah(galatHttp(408, { kode: 'UNGGAHAN_TERLALU_LAMA' })).hasilTidakPasti, false);
    assert.equal(analisisGalatUnggah(galatHttp(409, { kode: 'SEDANG_DIPROSES' })).hasilTidakPasti, false);
    assert.equal(analisisGalatUnggah(galatHttp(413, { kode: 'UKURAN_MELEBIHI_BATAS' })).hasilTidakPasti, false);
    assert.equal(analisisGalatUnggah({ code: 'ERR_CANCELED' }).hasilTidakPasti, false);
  });

  it('500, 504, 524, dan 5xx tanpa badan JSON server menandai hasilTidakPasti (M1)', () => {
    const err500Json = analisisGalatUnggah(galatHttp(500, { msg: 'Kesalahan server internal.' }));
    assert.equal(err500Json.hasilTidakPasti, true);
    assert.equal(err500Json.ulangOtomatis, false);
    assert.match(err500Json.pesan, /Kesalahan server internal/);
    assert.match(err500Json.pesan, /periksa daftar/i);

    const err500Html = analisisGalatUnggah(galatHttp(500, '<html>500</html>'));
    assert.equal(err500Html.hasilTidakPasti, true);
    assert.ok(!err500Html.pesan.includes('<html'));

    const err504 = analisisGalatUnggah(galatHttp(504, '<html>504 Gateway Timeout</html>'));
    assert.equal(err504.hasilTidakPasti, true);
    assert.equal(err504.ulangOtomatis, false);
    assert.match(err504.pesan, /periksa daftar/i);

    const err524 = analisisGalatUnggah(galatHttp(524, '<html>524 A Timeout Occurred</html>'));
    assert.equal(err524.hasilTidakPasti, true);
    assert.equal(err524.ulangOtomatis, false);
    assert.match(err524.pesan, /periksa daftar/i);

    const err520NonJson = analisisGalatUnggah(galatHttp(520, '<html>520 Web Server Unknown Error</html>'));
    assert.equal(err520NonJson.hasilTidakPasti, true);
    assert.equal(err520NonJson.ulangOtomatis, false);

    const err520Json = analisisGalatUnggah(galatHttp(520, { msg: 'Galat terstruktur' }));
    assert.equal(err520Json.hasilTidakPasti, false);
    assert.equal(err520Json.pesan, 'Galat terstruktur');
  });

  it('413 memakai pesan server atau bawaan sesuai kode', () => {
    const denganServer = analisisGalatUnggah(
      galatHttp(413, { kode: 'UKURAN_MELEBIHI_BATAS', message: 'Berkas maksimal 9,5 MiB.' })
    );
    assert.equal(denganServer.ulangOtomatis, false);
    assert.equal(denganServer.dapatDiulangManual, false);
    assert.equal(denganServer.pesan, 'Berkas maksimal 9,5 MiB.');

    const tanpaServerTotal = analisisGalatUnggah(
      galatHttp(413, { kode: 'UKURAN_TOTAL_MELEBIHI_BATAS' })
    );
    assert.match(tanpaServerTotal.pesan, /30 MiB/);

    const tanpaServerForm = analisisGalatUnggah(
      galatHttp(413, { kode: 'BATAS_FORMULIR_TERLAMPAUI' })
    );
    assert.match(tanpaServerForm.pesan, /formulir/i);
  });

  it('415 dan 422 memakai pesan server (msg atau message)', () => {
    const info415 = analisisGalatUnggah(galatHttp(415, { msg: 'Tipe berkas tidak diizinkan.' }));
    assert.equal(info415.ulangOtomatis, false);
    assert.equal(info415.pesan, 'Tipe berkas tidak diizinkan.');

    const info422 = analisisGalatUnggah(galatHttp(422, { message: 'Berkas rusak atau bermakro.' }));
    assert.equal(info422.ulangOtomatis, false);
    assert.equal(info422.pesan, 'Berkas rusak atau bermakro.');
  });

  it('409 SEDANG_DIPROSES dapat diulang manual; 409 SEMESTER_BERUBAH meminta muat ulang data', () => {
    const diproses = analisisGalatUnggah(
      galatHttp(409, { kode: 'SEDANG_DIPROSES', msg: 'Sedang diproses.' })
    );
    assert.equal(diproses.ulangOtomatis, false);
    assert.equal(diproses.dapatDiulangManual, true);
    assert.equal(diproses.perluMuatUlang, false);

    const semester = analisisGalatUnggah(
      galatHttp(409, { kode: 'SEMESTER_BERUBAH', msg: 'Semester aktif berubah.' })
    );
    assert.equal(semester.ulangOtomatis, false);
    assert.equal(semester.perluMuatUlang, true);
    assert.match(semester.pesan, /muat ulang/i);

    const konflikLain = analisisGalatUnggah(
      galatHttp(409, { kode: 'LAMPIRAN_WARISAN_TIDAK_DAPAT_DIUBAH', msg: 'Lampiran lama belum dapat diubah.' })
    );
    assert.equal(konflikLain.perluMuatUlang, false);
    assert.equal(konflikLain.dapatDiulangManual, false);
    assert.equal(konflikLain.pesan, 'Lampiran lama belum dapat diubah.');
  });

  it('tidak ada kalimat galat yang memakai kata ganti "Anda"', () => {
    const sampel = [
      analisisGalatUnggah({ code: 'ERR_CANCELED' }),
      analisisGalatUnggah({ code: 'ECONNABORTED' }),
      analisisGalatUnggah(new Error('Network Error')),
      analisisGalatUnggah(galatHttp(503, { kode: 'UNGGAHAN_SIBUK' })),
      analisisGalatUnggah(galatHttp(503, { kode: 'KONVERSI_SIBUK' })),
      analisisGalatUnggah(galatHttp(503, {})),
      analisisGalatUnggah(galatHttp(429, {}, { 'Retry-After': '5' })),
      analisisGalatUnggah(galatHttp(408, {})),
      analisisGalatUnggah(galatHttp(502, {})),
      analisisGalatUnggah(galatHttp(413, { kode: 'UKURAN_MELEBIHI_BATAS' })),
      analisisGalatUnggah(galatHttp(413, { kode: 'UKURAN_TOTAL_MELEBIHI_BATAS' })),
      analisisGalatUnggah(galatHttp(413, { kode: 'BATAS_FORMULIR_TERLAMPAUI' })),
      analisisGalatUnggah(galatHttp(415, {})),
      analisisGalatUnggah(galatHttp(422, {})),
      analisisGalatUnggah(galatHttp(409, { kode: 'SEDANG_DIPROSES' })),
      analisisGalatUnggah(galatHttp(409, { kode: 'SEMESTER_BERUBAH' })),
      analisisGalatUnggah(galatHttp(500, {})),
    ];

    for (const item of sampel) {
      assert.ok(!/\banda\b/i.test(item.pesan), `kata Anda ditemukan: ${item.pesan}`);
    }
  });

  it('ekstrakInfoGalatUnggah memakai infoUnggah yang sudah menempel dan mendukung daftar errors lama', () => {
    const tempelan = analisisGalatUnggah(galatHttp(413, { msg: 'Maks 5 MB dari server' }));
    const errDenganTempel = Object.assign(new Error('413'), { infoUnggah: tempelan });
    assert.equal(ekstrakInfoGalatUnggah(errDenganTempel).pesan, 'Maks 5 MB dari server');

    const errLama = galatHttp(400, { errors: ['Nama wajib diisi', 'Tanggal tidak valid'] });
    assert.equal(ekstrakInfoGalatUnggah(errLama).pesan, 'Nama wajib diisi, Tanggal tidak valid');

    // Mutan M6: errors[] tidak boleh menimpa pesan hasilTidakPasti atau perluMuatUlang.
    const err502DenganErrors = galatHttp(502, { errors: ['Bad gateway mentah'] });
    const info502 = ekstrakInfoGalatUnggah(err502DenganErrors);
    assert.equal(info502.hasilTidakPasti, true);
    assert.match(info502.pesan, /periksa daftar/i);
    assert.doesNotMatch(info502.pesan, /Bad gateway mentah/);

    const err500DenganErrors = galatHttp(500, { errors: ['Stack internal'] });
    const info500 = ekstrakInfoGalatUnggah(err500DenganErrors);
    assert.equal(info500.hasilTidakPasti, true);
    assert.match(info500.pesan, /periksa daftar/i);
    assert.doesNotMatch(info500.pesan, /Stack internal/);

    const err409SemesterDenganErrors = galatHttp(409, {
      kode: 'SEMESTER_BERUBAH',
      errors: ['Semester lama'],
    });
    const info409 = ekstrakInfoGalatUnggah(err409SemesterDenganErrors);
    assert.equal(info409.perluMuatUlang, true);
    assert.match(info409.pesan, /muat ulang/i);
    assert.doesNotMatch(info409.pesan, /Semester lama/);
  });
});
