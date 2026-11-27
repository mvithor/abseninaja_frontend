import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KODE_WHATSAPP_NONAKTIF,
  PESAN_WHATSAPP_NONAKTIF_BAWAAN,
  QUERY_KEY_WHATSAPP_STATUS,
  adalahGalatWhatsappNonaktif,
  bacaHasilImporWali,
  bacaHasilTambahWali,
  bacaPesanGalatWhatsapp,
  evaluasiStatusWhatsapp,
  normalisasiResponsSesiWhatsapp,
  perbaruiStatusSesiDiCache,
} from './statusWhatsapp.js';

test('normalisasiResponsSesiWhatsapp menganggap backend lama tanpa bidang aktif sebagai aktif', () => {
  assert.deepEqual(QUERY_KEY_WHATSAPP_STATUS, ['waSessionStatus']);
  assert.deepEqual(
    normalisasiResponsSesiWhatsapp({ data: [{ sekolah_id: 1, status: 'connected' }] }),
    { aktif: true, data: [{ sekolah_id: 1, status: 'connected' }] },
  );
  assert.deepEqual(
    normalisasiResponsSesiWhatsapp({ aktif: false, data: [{ sekolah_id: 1, status: 'disconnected' }] }),
    { aktif: false, data: [{ sekolah_id: 1, status: 'disconnected' }] },
  );
  assert.deepEqual(normalisasiResponsSesiWhatsapp(null), { aktif: true, data: [] });
});

test('evaluasiStatusWhatsapp: belum diketahui tidak pernah menyatakan Aktif; larik kosong bukan Aktif', () => {
  // Saat memuat
  const memuat = evaluasiStatusWhatsapp({ isPending: true });
  assert.equal(memuat.fiturStatus, 'memuat');
  assert.equal(memuat.fiturAktif, null);
  assert.equal(memuat.fiturNonaktif, false);
  assert.equal(memuat.sesiTerhubung, null);
  assert.notEqual(memuat.statusKoneksi, 'terhubung');

  // Saat galat jaringan
  const galat = evaluasiStatusWhatsapp({ isError: true, error: new Error('Network Error') });
  assert.equal(galat.fiturStatus, 'galat');
  assert.equal(galat.sesiTerhubung, null);
  assert.equal(galat.fiturNonaktif, false);

  // Saat backend baru menjawab aktif: false
  const mati = evaluasiStatusWhatsapp({
    data: { aktif: false, data: [{ sekolah_id: 1, status: 'disconnected' }] },
  });
  assert.equal(mati.fiturStatus, 'nonaktif');
  assert.equal(mati.fiturAktif, false);
  assert.equal(mati.fiturNonaktif, true);
  assert.equal(mati.sesiTerhubung, false);
  assert.equal(mati.pesanNonaktif, PESAN_WHATSAPP_NONAKTIF_BAWAAN);

  // Bug lama: larik kosong [] pada backend aktif/lama TIDAK boleh terbaca "Aktif"
  const larikKosong = evaluasiStatusWhatsapp({ data: { data: [] } });
  assert.equal(larikKosong.fiturAktif, true);
  assert.equal(larikKosong.fiturNonaktif, false);
  assert.equal(larikKosong.sesiTerhubung, false);
  assert.equal(larikKosong.statusKoneksi, 'terputus');

  // Sesi terhubung pada backend lama (tanpa `aktif`)
  const terhubung = evaluasiStatusWhatsapp({
    data: { data: [{ sekolah_id: 1, status: 'connected' }] },
  });
  assert.equal(terhubung.fiturAktif, true);
  assert.equal(terhubung.sesiTerhubung, true);
  assert.equal(terhubung.statusKoneksi, 'terhubung');

  // Galat 503 WHATSAPP_NONAKTIF
  const err503 = {
    response: {
      status: 503,
      data: { kode: KODE_WHATSAPP_NONAKTIF, msg: 'Layanan WhatsApp tidak resmi sedang dinonaktifkan.' },
    },
  };
  assert.equal(adalahGalatWhatsappNonaktif(err503), true);
  const dari503 = evaluasiStatusWhatsapp({ isError: true, error: err503 });
  assert.equal(dari503.fiturNonaktif, true);
  assert.equal(dari503.sesiTerhubung, false);
  assert.equal(bacaPesanGalatWhatsapp(err503), 'Layanan WhatsApp tidak resmi sedang dinonaktifkan.');
});

test('perbaruiStatusSesiDiCache menjaga bentuk objek { aktif, data }', () => {
  const awal = { aktif: true, data: [{ sekolah_id: 1, status: 'disconnected' }, { sekolah_id: 2, status: 'disconnected' }] };
  const sesudah = perbaruiStatusSesiDiCache(awal, 1, 'connected');
  assert.equal(sesudah.aktif, true);
  assert.equal(sesudah.data[0].status, 'connected');
  assert.equal(sesudah.data[1].status, 'disconnected');
});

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
