// Konfigurasi Netlify: header keamanan dasar terpasang tepat tiga buah, tanpa CSP dan kebijakan yang belum diuji,
// sementara NODE_VERSION dan redirect SPA tetap utuh. Yang dibaca: netlify.toml sungguhan.
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const jalurToml = new URL('../netlify.toml', import.meta.url);

const TIGA_HEADER = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
};

// Pembaca TOML sederhana: tabel [a.b], larik tabel [[a]], dan pasangan kunci = "nilai". Komentar dibuang.
export const bacaToml = (teks) => {
  const akar = {};
  let sasaran = akar;
  const masuk = (induk, kunci) => {
    if (!induk[kunci]) induk[kunci] = {};
    return induk[kunci];
  };
  for (const barisMentah of teks.split(/\r?\n/)) {
    const baris = barisMentah.replace(/^\s*#.*$/, '').trim();
    if (!baris) continue;
    const larik = baris.match(/^\[\[([^\]]+)\]\]$/);
    const tabel = baris.match(/^\[([^\]]+)\]$/);
    if (larik) {
      const bagian = larik[1].trim().split('.');
      let induk = akar;
      bagian.slice(0, -1).forEach((b) => {
        induk = Array.isArray(induk[b]) ? induk[b].at(-1) : masuk(induk, b);
      });
      const nama = bagian.at(-1);
      if (!Array.isArray(induk[nama])) induk[nama] = [];
      sasaran = {};
      induk[nama].push(sasaran);
    } else if (tabel) {
      let induk = akar;
      tabel[1].trim().split('.').forEach((b) => {
        induk = Array.isArray(induk[b]) ? induk[b].at(-1) : masuk(induk, b);
      });
      sasaran = induk;
    } else {
      const pasangan = baris.match(/^([A-Za-z0-9_-]+)\s*=\s*(?:"([^"]*)"|(\d+))\s*(?:#.*)?$/);
      assert.ok(pasangan, `baris tidak dikenali: ${baris}`);
      sasaran[pasangan[1]] = pasangan[2] ?? Number(pasangan[3]);
    }
  }
  return akar;
};

// Halaman publik verifikasi dokumen (VD-W): nomor di jalur tidak boleh bocor lewat Referer dan halaman tidak boleh diindeks.
const HEADER_VERIFIKASI = {
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

const periksaHeader = (teks) => {
  const toml = bacaToml(teks);
  const semua = toml.headers ?? [];
  const blok = semua.filter((b) => b.for === '/*');
  assert.equal(blok.length, 1, 'harus ada tepat satu blok [[headers]] untuk /*');
  const nilai = blok[0].values ?? {};
  assert.deepEqual(nilai, TIGA_HEADER, 'isi header harus persis tiga yang disepakati');
  const verifikasi = semua.filter((b) => b.for === '/verifikasi/*');
  assert.equal(verifikasi.length, 1, 'harus ada tepat satu blok [[headers]] untuk /verifikasi/*');
  assert.deepEqual(verifikasi[0].values ?? {}, HEADER_VERIFIKASI, 'header halaman verifikasi harus persis tiga');
  assert.equal(semua.length, 2, 'tidak boleh ada blok [[headers]] lain');
  assert.ok(semua.indexOf(verifikasi[0]) > semua.indexOf(blok[0]), 'blok /verifikasi/* harus sesudah blok umum agar menang');
  const terlarang = /^\s*(content-security-policy|permissions-policy|cross-origin-[a-z-]+|strict-transport-security)[a-z-]*\s*=/im;
  const tanpaKomentar = teks.split(/\r?\n/).filter((b) => !/^\s*#/.test(b)).join('\n');
  assert.doesNotMatch(tanpaKomentar, terlarang, 'tidak boleh ada CSP, Permissions-Policy, Cross-Origin, atau HSTS');
};

const periksaYangTetap = (teks) => {
  const toml = bacaToml(teks);
  assert.equal(toml.build.command, 'npm run build');
  assert.equal(toml.build.publish, 'dist');
  assert.equal(toml.build.environment.NODE_VERSION, '24');
  assert.deepEqual(toml.redirects, [{ from: '/*', to: '/index.html', status: 200 }]);
};

const teksAsli = readFileSync(jalurToml, 'utf8');

describe('netlify.toml: header keamanan', () => {
  it('tiga header ada dengan nilai tepat, tanpa CSP dan kebijakan lain', () => {
    periksaHeader(teksAsli);
  });

  it('NODE_VERSION 24, perintah build, dan redirect SPA tetap utuh', () => {
    periksaYangTetap(teksAsli);
  });

  it('tidak ada public/_headers (satu sumber saja) dan NODE_OPTIONS tidak diatur di repo', () => {
    assert.equal(existsSync(new URL('../public/_headers', import.meta.url)), false);
    assert.doesNotMatch(teksAsli, /NODE_OPTIONS/);
  });

  describe('kontrol positif: uji gagal bila konfigurasi menyimpang', () => {
    for (const nama of Object.keys(TIGA_HEADER)) {
      it(`gagal bila ${nama} dihapus`, () => {
        const tanpa = teksAsli.replace(new RegExp(`^\\s*${nama}\\s*=.*$`, 'm'), '');
        assert.notEqual(tanpa, teksAsli);
        assert.throws(() => periksaHeader(tanpa));
      });
      it(`gagal bila nilai ${nama} berubah`, () => {
        const ubah = teksAsli.replace(new RegExp(`(${nama}\\s*=\\s*")[^"]*"`), '$1salah"');
        assert.notEqual(ubah, teksAsli);
        assert.throws(() => periksaHeader(ubah));
      });
    }
    for (const tambahan of [
      'Content-Security-Policy = "default-src \'self\'"',
      'Content-Security-Policy-Report-Only = "default-src \'self\'"',
      'Permissions-Policy = "camera=()"',
      'Cross-Origin-Opener-Policy = "same-origin"',
      'Strict-Transport-Security = "max-age=1"',
    ]) {
      it(`gagal bila ditambah ${tambahan.split(' ')[0]}`, () => {
        const tambah = `${teksAsli.trimEnd()}\n    ${tambahan}\n`;
        assert.throws(() => periksaHeader(tambah));
      });
    }
    for (const nama of Object.keys(HEADER_VERIFIKASI)) {
      it(`gagal bila ${nama} blok /verifikasi/* dihapus atau diubah`, () => {
        const awal = teksAsli.indexOf('for = "/verifikasi/*"');
        const kepala = teksAsli.slice(0, awal);
        const ekor = teksAsli.slice(awal);
        const tanpa = kepala + ekor.replace(new RegExp(`^\\s*${nama}\\s*=.*$`, 'm'), '');
        assert.notEqual(tanpa, teksAsli);
        assert.throws(() => periksaHeader(tanpa));
        const ubah = kepala + ekor.replace(new RegExp(`(${nama}\\s*=\\s*")[^"]*"`), '$1salah"');
        assert.throws(() => periksaHeader(ubah));
      });
    }
    it('gagal bila blok /verifikasi/* hilang atau mendahului blok umum', () => {
      const awal = teksAsli.indexOf('[[headers]]\n  for = "/verifikasi/*"');
      assert.ok(awal > -1);
      assert.throws(() => periksaHeader(teksAsli.slice(0, awal)));
      const umum = teksAsli.indexOf('[[headers]]\n  for = "/*"');
      const blokUmum = teksAsli.slice(umum, awal);
      const blokVerifikasi = teksAsli.slice(awal);
      assert.throws(() => periksaHeader(teksAsli.slice(0, umum) + blokVerifikasi.trimEnd() + '\n\n' + blokUmum));
    });
    it('gagal bila blok headers hilang seluruhnya', () => {
      assert.throws(() => periksaHeader(teksAsli.slice(0, teksAsli.indexOf('[[headers]]'))));
    });
    it('uji bagian yang tetap gagal bila NODE_VERSION berubah atau redirect hilang', () => {
      assert.throws(() => periksaYangTetap(teksAsli.replace('NODE_VERSION = "24"', 'NODE_VERSION = "20"')));
      assert.throws(() => periksaYangTetap(teksAsli.replace(/\[\[redirects\]\][\s\S]*?status = 200\n?/, '')));
    });
  });
});
