import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BATAS_BYTE_SANDI,
  KETERANGAN_SANDI,
  PANJANG_MIN_SANDI,
  PESAN_GALAT_BAWAAN,
  ekstrakPesanGalatAdminSekolah,
  hitungByteUtf8,
  tombolTerkunciAdminSekolah,
  validasiSandiAdminSekolah,
} from './validasiAdminSekolah.js';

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
