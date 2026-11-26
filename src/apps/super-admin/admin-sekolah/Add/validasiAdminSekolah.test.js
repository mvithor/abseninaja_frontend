import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  BATAS_BYTE_SANDI,
  KETERANGAN_SANDI,
  PANJANG_MIN_SANDI,
  PESAN_GALAT_BAWAAN,
  ekstrakPesanGalatAdminSekolah,
  hitungByteUtf8,
  prosesKirimAdminSekolah,
  tombolTerkunciAdminSekolah,
  validasiSandiAdminSekolah,
} from './validasiAdminSekolah.js';

const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

test('hitungByteUtf8 menghitung byte ASCII dan multibyte UTF-8 dengan benar', () => {
  assert.equal(hitungByteUtf8(''), 0);
  assert.equal(hitungByteUtf8(null), 0);
  assert.equal(hitungByteUtf8('abcdefgh'), 8);
  assert.equal(hitungByteUtf8('é'), 2);
  assert.equal(hitungByteUtf8('🔒'), 4);
  assert.equal(hitungByteUtf8('a'.repeat(72)), 72);
  assert.equal(hitungByteUtf8('🔒'.repeat(18)), 72);
  assert.equal(hitungByteUtf8('🔒'.repeat(19)), 76);
});

test('validasiSandiAdminSekolah menegakkan batas minimal 8 karakter dan maksimal 72 byte UTF-8', () => {
  assert.match(validasiSandiAdminSekolah(''), /wajib diisi/i);
  assert.match(validasiSandiAdminSekolah(undefined), /wajib diisi/i);
  assert.match(validasiSandiAdminSekolah('1234567'), /minimal 8 karakter/i);

  assert.equal(validasiSandiAdminSekolah('12345678'), '');
  assert.equal(validasiSandiAdminSekolah('a'.repeat(BATAS_BYTE_SANDI)), '');
  assert.match(validasiSandiAdminSekolah('a'.repeat(BATAS_BYTE_SANDI + 1)), /72 byte/i);

  // 18 emoji = 36 UTF-16 code units (>= 8) dan tepat 72 byte UTF-8 -> lolos
  assert.equal(validasiSandiAdminSekolah('🔒'.repeat(18)), '');
  // 19 emoji = 38 UTF-16 code units, tetapi 76 byte UTF-8 -> ditolak
  assert.match(validasiSandiAdminSekolah('🔒'.repeat(19)), /72 byte/i);
  // 37 karakter 2-byte = 74 byte UTF-8 -> ditolak meski panjang karakter < 72
  assert.match(validasiSandiAdminSekolah('é'.repeat(37)), /72 byte/i);
  assert.equal(validasiSandiAdminSekolah('é'.repeat(36)), '');
});

test('ekstrakPesanGalatAdminSekolah membaca msg, lalu message, lalu daftar errors, lalu bawaan', () => {
  // 409 SEKOLAH_MANDIRI / SEKOLAH_BELUM_DISETUJUI / EMAIL_SUDAH_TERPAKAI / 422 EMAIL_SEKOLAH_KOSONG
  assert.equal(
    ekstrakPesanGalatAdminSekolah({
      response: {
        status: 409,
        data: {
          msg: 'Sekolah ini berjenis LAD mandiri dan tidak memiliki admin sekolah.',
          message: 'Pesan cadangan',
          kode: 'SEKOLAH_MANDIRI',
        },
      },
    }),
    'Sekolah ini berjenis LAD mandiri dan tidak memiliki admin sekolah.',
  );

  // 400 handleValidationError bawaan ({ success: false, msg })
  assert.equal(
    ekstrakPesanGalatAdminSekolah({
      response: {
        status: 400,
        data: { success: false, msg: 'Password tidak boleh melebihi 72 byte.' },
      },
    }),
    'Password tidak boleh melebihi 72 byte.',
  );

  // 404 ({ message })
  assert.equal(
    ekstrakPesanGalatAdminSekolah({
      response: {
        status: 404,
        data: { message: 'Sekolah tidak ditemukan' },
      },
    }),
    'Sekolah tidak ditemukan',
  );

  // 400 handleValidationError allErrors: true ({ success: false, errors: [...] })
  assert.equal(
    ekstrakPesanGalatAdminSekolah({
      response: {
        status: 400,
        data: {
          success: false,
          errors: ['Password harus memiliki minimal 8 karakter.', 'Sekolah tidak valid'],
        },
      },
    }),
    'Password harus memiliki minimal 8 karakter.; Sekolah tidak valid',
  );

  // Daftar errors berbentuk objek
  assert.equal(
    ekstrakPesanGalatAdminSekolah({
      response: {
        status: 400,
        data: {
          errors: [{ msg: 'Galat satu' }, { message: 'Galat dua' }],
        },
      },
    }),
    'Galat satu; Galat dua',
  );

  // Bawaan bila respons kosong / jaringan putus
  assert.equal(ekstrakPesanGalatAdminSekolah({}), PESAN_GALAT_BAWAAN);
  assert.equal(ekstrakPesanGalatAdminSekolah(null, 'Kustom bawaan'), 'Kustom bawaan');
  assert.equal(
    ekstrakPesanGalatAdminSekolah({ response: { data: { msg: '   ', message: '', errors: [] } } }),
    PESAN_GALAT_BAWAAN,
  );
});

test('tombolTerkunciAdminSekolah terkunci saat proses maupun sesudah sukses', () => {
  assert.equal(tombolTerkunciAdminSekolah({ isPending: false, isSuccess: false }), false);
  assert.equal(tombolTerkunciAdminSekolah({ isPending: true, isSuccess: false }), true);
  assert.equal(tombolTerkunciAdminSekolah({ isPending: false, isSuccess: true }), true);
  assert.equal(tombolTerkunciAdminSekolah({ isPending: true, isSuccess: true }), true);
});

test('prosesKirimAdminSekolah menghentikan kirim bila sandi tidak valid atau form sudah terkunci', () => {
  const terkirim = [];
  const galat = [];

  // Sandi pendek: tidak boleh mengirim
  const hasilPendek = prosesKirimAdminSekolah({
    password: '1234567',
    sekolahId: '9',
    isPending: false,
    isSuccess: false,
    onGalatSandi: (p) => galat.push(p),
    onKirim: (d) => terkirim.push(d),
  });
  assert.equal(hasilPendek.terkirim, false);
  assert.equal(hasilPendek.alasan, 'sandi_tidak_valid');
  assert.equal(terkirim.length, 0);
  assert.equal(galat.length, 1);

  // Sandi > 72 byte UTF-8: tidak boleh mengirim
  const hasilByte = prosesKirimAdminSekolah({
    password: '🔒'.repeat(19),
    sekolahId: '9',
    isPending: false,
    isSuccess: false,
    onGalatSandi: (p) => galat.push(p),
    onKirim: (d) => terkirim.push(d),
  });
  assert.equal(hasilByte.terkirim, false);
  assert.equal(terkirim.length, 0);
  assert.equal(galat.length, 2);

  // Sesudah sukses: tetap terkunci walau sandi valid
  const hasilSukses = prosesKirimAdminSekolah({
    password: 'sandi-aman-123',
    sekolahId: '9',
    isPending: false,
    isSuccess: true,
    onGalatSandi: (p) => galat.push(p),
    onKirim: (d) => terkirim.push(d),
  });
  assert.equal(hasilSukses.terkirim, false);
  assert.equal(hasilSukses.alasan, 'terkunci');
  assert.equal(terkirim.length, 0);

  // Saat pending: terkunci
  const hasilPending = prosesKirimAdminSekolah({
    password: 'sandi-aman-123',
    sekolahId: '9',
    isPending: true,
    isSuccess: false,
    onGalatSandi: (p) => galat.push(p),
    onKirim: (d) => terkirim.push(d),
  });
  assert.equal(hasilPending.terkirim, false);
  assert.equal(terkirim.length, 0);

  // Sandi valid dan tidak terkunci: mengirim payload
  const hasilValid = prosesKirimAdminSekolah({
    password: 'sandi-aman-123',
    sekolahId: '9',
    isPending: false,
    isSuccess: false,
    onGalatSandi: (p) => galat.push(p),
    onKirim: (d) => terkirim.push(d),
  });
  assert.equal(hasilValid.terkirim, true);
  assert.deepEqual(terkirim, [{ password: 'sandi-aman-123', sekolah_id: '9' }]);
});

test('AdminSekolahForm dan AdminSekolahAdd terhubung ke keputusan murni, kunci sukses, timer effect, dan galat menetap', () => {
  const form = baca('./AdminSekolahForm.jsx');
  assert.match(form, /tombolTerkunciAdminSekolah\(\{\s*isPending:\s*mutation\.isPending,\s*isSuccess:\s*mutation\.isSuccess,/);
  assert.match(form, /prosesKirimAdminSekolah\(\{[\s\S]*isPending:\s*mutation\.isPending,[\s\S]*isSuccess:\s*mutation\.isSuccess,/);
  assert.match(form, /disabled=\{tombolTerkunci\}/);
  assert.match(form, /<SubmitButton isLoading=\{tombolTerkunci\}>/);
  // Timer navigasi berada di useEffect yang bergantung pada mutation.isSuccess dengan clearTimeout
  assert.match(form, /useEffect\(\(\)\s*=>\s*\{\s*if\s*\(!mutation\.isSuccess\)\s*return undefined;[\s\S]*clearTimeout\(timer\);[\s\S]*\[mutation\.isSuccess,\s*navigate\]\)/);
  // Tidak ada setTimeout di dalam onSuccess
  const awalOnSuccess = form.indexOf('onSuccess:');
  const awalOnError = form.indexOf('onError:', awalOnSuccess);
  assert.ok(!form.slice(awalOnSuccess, awalOnError).includes('setTimeout'));

  const add = baca('../../../../views/apps/super-admin/admin-sekolah/AdminSekolahAdd.jsx');
  assert.match(add, /<AlertOtomatis[\s\S]*severity="error"[\s\S]*durasi=\{0\}/);
});

test('teks keterangan dan pesan validasi bebas kata ganti Anda', () => {
  const sampel = [
    KETERANGAN_SANDI,
    PESAN_GALAT_BAWAAN,
    validasiSandiAdminSekolah(''),
    validasiSandiAdminSekolah('1'.repeat(PANJANG_MIN_SANDI - 1)),
    validasiSandiAdminSekolah('a'.repeat(BATAS_BYTE_SANDI + 1)),
  ];
  for (const teks of sampel) {
    assert.doesNotMatch(teks, /\banda\b/i);
  }
});
