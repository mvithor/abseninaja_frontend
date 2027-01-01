import test from 'node:test';
import assert from 'node:assert/strict';
import { bacaHasilTambahWali, bacaHasilImporWali } from './hasilWali.js';

test('bacaHasilTambahWali dan bacaHasilImporWali menjaga peringatan menetap dan link_aktivasi', () => {
  const tambah = bacaHasilTambahWali({
    msg: 'Wali berhasil dibuat.',
    peringatan: 'Layanan WhatsApp tidak resmi sedang nonaktif.',
    data: {
      user_id: 10,
      email: 'wali@gmail.com',
      link_aktivasi: 'http://contoh.test/auth/aktivasi/token-rahasia',
      total_anak: 1,
    },
  });
  assert.equal(tambah.perluPanelMenetap, true);
  assert.equal(tambah.email, 'wali@gmail.com');
  assert.equal(tambah.linkAktivasi, 'http://contoh.test/auth/aktivasi/token-rahasia');
  assert.match(tambah.peringatan, /nonaktif/i);

  const tanpaRahasia = bacaHasilTambahWali({ msg: 'Wali dibuat', data: { user_id: 11 } });
  assert.equal(tanpaRahasia.perluPanelMenetap, false);

  const impor = bacaHasilImporWali({
    msg: 'Import selesai: 2 berhasil, 0 gagal.',
    peringatan: 'Informasi akun tidak dikirim otomatis.',
    total: 2,
    berhasil: 2,
    gagal: 0,
    detail_gagal: [],
  });
  assert.equal(impor.berhasil, 2);
  assert.equal(impor.peringatan, 'Informasi akun tidak dikirim otomatis.');
});
