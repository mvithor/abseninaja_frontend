import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  adalahJalurUnduhAman,
  adalahUrlWarisanAman,
  bersihkanNamaBerkas,
  bisaDipratinjau,
  buatBlobAman,
  formatUkuranBerkas,
  ikatObjectUrl,
  jenisPratinjau,
  NAMA_BERKAS_BAWAAN,
  normalisasiTipeMime,
  pilihSumberBerkas,
  TIPE_PRATINJAU_AMAN,
} from './berkas.js';

describe('adalahJalurUnduhAman', () => {
  it('menerima jalur relatif valid di bawah /api/v1/', () => {
    assert.equal(
      adalahJalurUnduhAman('/api/v1/admin-sekolah/berkas/ppdb-berkas/550e8400-e29b-41d4-a716-446655440000'),
      true
    );
    assert.equal(
      adalahJalurUnduhAman('/api/v1/mobile/berkas/izin-siswa/123e4567-e89b-12d3-a456-426614174000'),
      true
    );
    assert.equal(
      adalahJalurUnduhAman('/api/v1/mobile/ppdb/berkas/ppdb-berkas/abc-123'),
      true
    );
    assert.equal(
      adalahJalurUnduhAman('/api/v1/mobile/berkas/tugas-lampiran/abc-123?siswa_id=99'),
      true
    );
  });

  it('menolak URL absolut dan skema lain', () => {
    const kasus = [
      'https://jahat.example/api/v1/berkas/1',
      'http://jahat.example/api/v1/berkas/1',
      'ftp://jahat.example/api/v1/berkas/1',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      '/api/v1/https://jahat.example/berkas/1',
    ];
    for (const url of kasus) {
      assert.equal(adalahJalurUnduhAman(url), false, `seharusnya menolak: ${url}`);
    }
  });

  it('menolak protocol-relative //host dan awalan salah', () => {
    const kasus = [
      '//jahat.example/api/v1/berkas/1',
      '///api/v1/berkas/1',
      'api/v1/berkas/1',
      '/api/v2/berkas/1',
      '/api/v1/',
      '/api/v1/?x=1',
      '/berkas/1',
      '',
      null,
      undefined,
      123,
      {},
    ];
    for (const url of kasus) {
      assert.equal(adalahJalurUnduhAman(url), false, `seharusnya menolak: ${String(url)}`);
    }
  });

  it('menolak garis miring terbalik mentah maupun persen-kode', () => {
    const kasus = [
      '/api/v1/berkas\\1',
      '/api/v1/berkas/..\\rahasia',
      '/api/v1/berkas/%5c1',
      '/api/v1/berkas/%5C1',
      '/api/v1/berkas/%255c1',
      '/api/v1/berkas/1?x=%5c',
    ];
    for (const url of kasus) {
      assert.equal(adalahJalurUnduhAman(url), false, `seharusnya menolak: ${url}`);
    }
  });

  it('menolak segmen .. mentah maupun bentuk persen-kode tunggal dan berlapis', () => {
    const kasus = [
      '/api/v1/../rahasia',
      '/api/v1/berkas/..',
      '/api/v1/berkas/../rahasia',
      '/api/v1/berkas/%2e%2e/rahasia',
      '/api/v1/berkas/%2E%2E/rahasia',
      '/api/v1/berkas/%2e./rahasia',
      '/api/v1/berkas/.%2e/rahasia',
      '/api/v1/berkas/%252e%252e/rahasia',
      '/api/v1/berkas/%25252e%25252e/rahasia',
      '/api/v1/berkas/a%2f..%2fb',
      '/api/v1/berkas/%25252525252e%25252525252e/x',
      '/api/v1/berkas/%ZZ',
      '/api/v1/berkas/%2',
    ];
    for (const url of kasus) {
      assert.equal(adalahJalurUnduhAman(url), false, `seharusnya menolak: ${url}`);
    }
  });

  it('menolak spasi, karakter kendali, dan fragmen', () => {
    const kasus = [
      '/api/v1/berkas/1 2',
      '/api/v1/berkas/1%202',
      ' /api/v1/berkas/1',
      '/api/v1/berkas/1 ',
      '/api/v1/berkas/1\t2',
      '/api/v1/berkas/1\r\nX-Test: 1',
      '/api/v1/berkas/1\n2',
      '/api/v1/berkas/1\u0000',
      '/api/v1/berkas/1\u007f',
      '/api/v1/berkas/1\u0085',
      '/api/v1/berkas/1\u00a0',
      '/api/v1/berkas/1%00',
      '/api/v1/berkas/1%0a',
      '/api/v1/berkas/1%0d',
      '/api/v1/berkas/1%09',
      '/api/v1/berkas/1#bagian',
    ];
    for (const url of kasus) {
      assert.equal(adalahJalurUnduhAman(url), false, `seharusnya menolak: ${JSON.stringify(url)}`);
    }
  });
});

describe('adalahUrlWarisanAman', () => {
  it('hanya menerima skema http dan https', () => {
    assert.equal(adalahUrlWarisanAman('https://res.cloudinary.com/demo/image/upload/v1/a.jpg'), true);
    assert.equal(adalahUrlWarisanAman('http://contoh.sch.id/file.pdf'), true);
    assert.equal(adalahUrlWarisanAman('  https://contoh.sch.id/file.pdf  '), true);
  });

  it('menolak skema berbahaya, relatif, dan karakter kendali', () => {
    const kasus = [
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      'data:text/html,<h1>x</h1>',
      'blob:https://contoh.sch.id/123',
      'file:///etc/passwd',
      'ftp://contoh.sch.id/a.pdf',
      '//contoh.sch.id/a.pdf',
      '/api/v1/berkas/1',
      'https://contoh.sch.id/a\r\nb',
      'https://contoh.sch.id/a\u0000',
      '',
      '   ',
      null,
      undefined,
    ];
    for (const url of kasus) {
      assert.equal(adalahUrlWarisanAman(url), false, `seharusnya menolak: ${String(url)}`);
    }
  });
});

describe('pilihSumberBerkas', () => {
  const berkasValid = {
    id: 'b-1',
    tipe: 'application/pdf',
    ukuran: 102400,
    nama: 'Surat Izin.pdf',
    unduh: '/api/v1/admin-sekolah/berkas/izin-siswa/uuid-1',
  };

  it('memprioritaskan objek berkas bila ada bersama urlLama', () => {
    const sumber = pilihSumberBerkas(berkasValid, 'https://lama.example/izin.pdf');
    assert.equal(sumber.jenis, 'berkas');
    assert.equal(sumber.unduh, berkasValid.unduh);
    assert.equal(sumber.nama, 'Surat Izin.pdf');
    assert.equal(sumber.bisaPratinjau, true);
    assert.equal(sumber.jenisPratinjau, 'pdf');
  });

  it('memakai urlLama bila berkas null atau undefined', () => {
    assert.deepEqual(pilihSumberBerkas(null, 'https://lama.example/izin.pdf'), {
      jenis: 'warisan',
      url: 'https://lama.example/izin.pdf',
    });
    assert.deepEqual(pilihSumberBerkas(undefined, 'http://lama.example/foto.jpg'), {
      jenis: 'warisan',
      url: 'http://lama.example/foto.jpg',
    });
  });

  it('mengembalikan null bila keduanya kosong atau tidak aman', () => {
    assert.equal(pilihSumberBerkas(null, null), null);
    assert.equal(pilihSumberBerkas(undefined, ''), null);
    assert.equal(pilihSumberBerkas(null, 'javascript:alert(1)'), null);
    // Bila berkas ada tetapi unduh-nya tidak aman, jangan diam-diam jatuh ke urlLama.
    assert.equal(
      pilihSumberBerkas({ ...berkasValid, unduh: 'https://jahat.example/api/v1/x' }, 'https://lama.example/a.pdf'),
      null
    );
  });
});

describe('bersihkanNamaBerkas', () => {
  it('mempertahankan nama biasa dan membersihkan karakter jalur/kendali/bidi', () => {
    assert.equal(bersihkanNamaBerkas('Rapor Semester 1.pdf'), 'Rapor Semester 1.pdf');
    assert.equal(bersihkanNamaBerkas('../../etc/passwd'), 'etc_passwd');
    assert.equal(bersihkanNamaBerkas('Surat 12/11/2026.pdf'), 'Surat 12_11_2026.pdf');
    assert.equal(bersihkanNamaBerkas('C:\\fakepath\\lampiran.jpg'), 'C_fakepath_lampiran.jpg');
    assert.equal(bersihkanNamaBerkas('foto\r\n\u0000.jpg'), 'foto.jpg');
    assert.equal(bersihkanNamaBerkas('aman\u202efdp.exe'), 'amanfdp.exe');
    assert.equal(bersihkanNamaBerkas('surat\u061c2026.pdf'), 'surat2026.pdf');
    assert.equal(bersihkanNamaBerkas('a:b*c?d"e<f>g|h.pdf'), 'a_b_c_d_e_f_g_h.pdf');
  });

  it('mengembalikan bawaan untuk masukan kosong atau hanya titik/kendali', () => {
    assert.equal(bersihkanNamaBerkas(''), NAMA_BERKAS_BAWAAN);
    assert.equal(bersihkanNamaBerkas('   '), NAMA_BERKAS_BAWAAN);
    assert.equal(bersihkanNamaBerkas('..'), NAMA_BERKAS_BAWAAN);
    assert.equal(bersihkanNamaBerkas('.../...'), NAMA_BERKAS_BAWAAN);
    assert.equal(bersihkanNamaBerkas('\u0000\r\n'), NAMA_BERKAS_BAWAAN);
    assert.equal(bersihkanNamaBerkas(null, 'dokumen'), 'dokumen');
  });

  it('memangkas nama terlalu panjang per code point tanpa membelah emoji sambil menjaga ekstensi', () => {
    const panjang = `${'a'.repeat(250)}.pdf`;
    const hasil = bersihkanNamaBerkas(panjang);
    assert.ok(Array.from(hasil).length <= 200);
    assert.ok(hasil.endsWith('.pdf'));

    const denganEmoji = `${'a'.repeat(195)}😀😀😀.pdf`;
    const hasilEmoji = bersihkanNamaBerkas(denganEmoji);
    assert.ok(Array.from(hasilEmoji).length <= 200);
    assert.ok(hasilEmoji.endsWith('.pdf'));
    assert.equal(hasilEmoji.isWellFormed(), true);
    assert.equal(hasilEmoji, `${'a'.repeat(195)}😀.pdf`);
  });
});

describe('ikatObjectUrl', () => {
  it('membuat Object URL, menyalurkannya ke callback, dan mencabutnya tepat sekali saat dibersihkan', () => {
    const dibuat = [];
    const dicabut = [];
    const diterima = [];
    const urlApi = {
      createObjectURL(blob) {
        const u = `blob:uji-${dibuat.length + 1}`;
        dibuat.push({ blob, url: u });
        return u;
      },
      revokeObjectURL(url) {
        dicabut.push(url);
      },
    };

    const blobA = new Blob(['a'], { type: 'image/png' });
    const bersihA = ikatObjectUrl(blobA, (u) => diterima.push(u), urlApi);
    assert.equal(typeof bersihA, 'function');
    assert.deepEqual(diterima, ['blob:uji-1']);
    assert.deepEqual(dicabut, []);

    bersihA();
    bersihA(); // Idempoten: tidak mencabut dua kali.
    assert.deepEqual(dicabut, ['blob:uji-1']);
  });

  it('mengosongkan URL tanpa membuat Object URL bila blob null, dan mencabut semua URL pada siklus ganti/StrictMode', () => {
    let urutan = 0;
    const dicabut = [];
    const diterima = [];
    const urlApi = {
      createObjectURL: () => `blob:siklus-${++urutan}`,
      revokeObjectURL: (u) => dicabut.push(u),
    };

    const bersihKosong = ikatObjectUrl(null, (u) => diterima.push(u), urlApi);
    assert.equal(bersihKosong, undefined);
    assert.equal(urutan, 0);
    assert.deepEqual(diterima, [null]);

    // Simulasi StrictMode (mount1 -> cleanup1 -> mount2) lalu ganti blob -> unmount.
    const blobA = new Blob(['a']);
    const blobB = new Blob(['b']);
    const c1 = ikatObjectUrl(blobA, (u) => diterima.push(u), urlApi);
    c1();
    const c2 = ikatObjectUrl(blobA, (u) => diterima.push(u), urlApi);
    c2();
    const c3 = ikatObjectUrl(blobB, (u) => diterima.push(u), urlApi);
    c3();

    assert.deepEqual(dicabut, ['blob:siklus-1', 'blob:siklus-2', 'blob:siklus-3']);
  });
});

describe('pratinjau dan buatBlobAman', () => {
  it('hanya mengizinkan JPEG, PNG, WebP, dan PDF untuk pratinjau', () => {
    assert.deepEqual([...TIPE_PRATINJAU_AMAN], [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
    ]);
    assert.equal(bisaDipratinjau('image/jpeg'), true);
    assert.equal(bisaDipratinjau('IMAGE/PNG; charset=utf-8'), true);
    assert.equal(bisaDipratinjau('image/webp'), true);
    assert.equal(bisaDipratinjau('application/pdf'), true);
    assert.equal(jenisPratinjau('image/webp'), 'gambar');
    assert.equal(jenisPratinjau('application/pdf'), 'pdf');
  });

  it('menolak HTML, SVG, HEIC, dan dokumen Office untuk pratinjau', () => {
    const ditolak = [
      'text/html',
      'text/html; charset=utf-8',
      'image/svg+xml',
      'application/xhtml+xml',
      'image/heic',
      'image/heif',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/octet-stream',
      '',
      null,
    ];
    for (const tipe of ditolak) {
      assert.equal(bisaDipratinjau(tipe), false, `seharusnya menolak pratinjau: ${String(tipe)}`);
      assert.equal(jenisPratinjau(tipe), null);
      assert.equal(buatBlobAman('isi', tipe, { untukPratinjau: true }), null);
    }
  });

  it('membuat Blob dengan tipe daftar putih untuk pratinjau dan octet-stream untuk non-daftar-putih saat unduh', () => {
    const blobPdf = buatBlobAman(new Blob(['%PDF'], { type: 'text/html' }), 'application/pdf', {
      untukPratinjau: true,
    });
    assert.equal(blobPdf.type, 'application/pdf');

    const blobHtmlUnduh = buatBlobAman('<script>alert(1)</script>', 'text/html', {
      untukPratinjau: false,
    });
    assert.equal(blobHtmlUnduh.type, 'application/octet-stream');

    const blobHeicUnduh = buatBlobAman('heic-bytes', 'image/heic', { untukPratinjau: false });
    assert.equal(blobHeicUnduh.type, 'application/octet-stream');
  });
});

describe('normalisasiTipeMime dan formatUkuranBerkas', () => {
  it('menormalkan MIME dan memformat ukuran', () => {
    assert.equal(normalisasiTipeMime(' Application/PDF ; charset=UTF-8 '), 'application/pdf');
    assert.equal(formatUkuranBerkas(512), '512 B');
    assert.equal(formatUkuranBerkas(2048), '2 KiB');
    assert.equal(formatUkuranBerkas(1.5 * 1024 * 1024), '1.5 MiB');
    assert.equal(formatUkuranBerkas(-1), '');
    assert.equal(formatUkuranBerkas(null), '');
  });
});
