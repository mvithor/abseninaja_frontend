// Pemanggilan API dengan klien tiruan: jalur, metode, badan, dan pembacaan jawaban menurut kontrak backend bagian 35.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PESAN_BENTUK_ASING, PESAN_HASIL_TIDAK_PASTI, PESAN_TANPA_AKSES, ambilAgenda, ambilAgendaGuru, ambilKalender,
  ambilLiburNasional, bacaGalatTulis, hapusAgenda, hapusLiburNasional, kirimLibur, tambahAgenda, tambahLiburNasional,
  tambahLiburNasionalMassal, ubahAgenda, ubahLiburNasional, ulangiMuat,
} from './apiAgendaAkademik.js';
import { PESAN_LAYANAN_BELUM_TERSEDIA } from '../../utils/hasilTidakPasti.js';

function klienTiruan(jawab = { data: { msg: 'Berhasil', data: [] } }) {
  const catatan = [];
  const buat = (metode) => async (...argumen) => {
    catatan.push([metode, ...argumen]);
    if (jawab instanceof Error) throw jawab;
    return jawab;
  };
  return { catatan, get: buat('get'), post: buat('post'), put: buat('put'), delete: buat('delete') };
}
const galatHttp = (status, data) => Object.assign(new Error('http'), { response: { status, data } });

describe('jalur dan badan permintaan', () => {
  it('baca agenda, kalender, libur nasional, dan agenda guru', async () => {
    const klien = klienTiruan();
    const rentang = { dari: '2026-12-01', sampai: '2026-12-31' };
    await ambilAgenda(klien, rentang);
    await ambilKalender(klien, rentang);
    await ambilLiburNasional(klien, 2027);
    await ambilAgendaGuru(klien, rentang);
    assert.deepEqual(klien.catatan, [
      ['get', '/api/v1/admin-sekolah/agenda-akademik', { params: rentang }],
      ['get', '/api/v1/admin-sekolah/kalender-akademik', { params: rentang }],
      ['get', '/api/v1/super-admin/libur-nasional', { params: { tahun: 2027 } }],
      ['get', '/api/v1/guru/agenda-akademik', { params: rentang }],
    ]);
  });

  it('tulis agenda; DELETE hanya berbadan bila ada konfirmasi lampau', async () => {
    const klien = klienTiruan();
    const konfirmasi = { konfirmasi_lampau: true, alasan: 'salah isi' };
    await tambahAgenda(klien, { judul: 'a' });
    await ubahAgenda(klien, 'x/1', { judul: 'b' });
    await hapusAgenda(klien, 41);
    await hapusAgenda(klien, 41, konfirmasi);
    assert.deepEqual(klien.catatan, [
      ['post', '/api/v1/admin-sekolah/agenda-akademik', { judul: 'a' }],
      ['put', '/api/v1/admin-sekolah/agenda-akademik/x%2F1', { judul: 'b' }],
      ['delete', '/api/v1/admin-sekolah/agenda-akademik/41', undefined],
      ['delete', '/api/v1/admin-sekolah/agenda-akademik/41', { data: konfirmasi }],
    ]);
  });

  it('tulis libur nasional, termasuk massal', async () => {
    const klien = klienTiruan();
    await tambahLiburNasional(klien, { nama: 'a' });
    await tambahLiburNasionalMassal(klien, [{ nama: 'a' }]);
    await ubahLiburNasional(klien, 3, { nama: 'b' });
    await hapusLiburNasional(klien, 3);
    assert.deepEqual(klien.catatan, [
      ['post', '/api/v1/super-admin/libur-nasional', { nama: 'a' }],
      ['post', '/api/v1/super-admin/libur-nasional/massal', { butir: [{ nama: 'a' }] }],
      ['put', '/api/v1/super-admin/libur-nasional/3', { nama: 'b' }],
      ['delete', '/api/v1/super-admin/libur-nasional/3', undefined],
    ]);
  });

  it('libur lampau atau dekat membawa konfirmasi_lampau dan alasan; DELETE lewat badan', async () => {
    const klien = klienTiruan();
    const konfirmasi = { konfirmasi_lampau: true, alasan: 'ralat SKB' };
    const alasan = 'ralat SKB';
    await kirimLibur(klien, { aksi: 'tambah', badan: { nama: 'a' }, alasan });
    await kirimLibur(klien, { aksi: 'massal', badan: [{ nama: 'a' }], alasan });
    await kirimLibur(klien, { aksi: 'ubah', id: 'u1', badan: { nama: 'b' }, alasan });
    await kirimLibur(klien, { aksi: 'hapus', id: 'u1', alasan });
    assert.deepEqual(klien.catatan.map(([, , badan]) => badan), [
      { nama: 'a', ...konfirmasi },
      { butir: [{ nama: 'a' }], ...konfirmasi },
      { nama: 'b', ...konfirmasi },
      { data: konfirmasi },
    ]);
  });
});

describe('membaca jawaban', () => {
  it('kalender mengembalikan hari dan peringatan', async () => {
    const klien = klienTiruan({ data: { data: [{ tanggal: '2026-12-25' }], peringatan: [{ kode: 'K' }] } });
    assert.deepEqual(await ambilKalender(klien, {}), { hari: [{ tanggal: '2026-12-25' }], peringatan: [{ kode: 'K' }] });
  });

  it('simpan mengembalikan pesan dan dampak', async () => {
    const klien = klienTiruan({ data: { msg: 'Agenda berhasil ditambahkan', data: { id: 41 }, dampak: { alpa_otomatis_sudah_ada: 2 } } });
    assert.deepEqual(await tambahAgenda(klien, {}), {
      pesan: 'Agenda berhasil ditambahkan', data: { id: 41 }, dampak: { alpa_otomatis_sudah_ada: 2 },
    });
  });

  it('data bukan array (halaman portal) ditolak tanpa ulang', async () => {
    await assert.rejects(ambilAgenda(klienTiruan({ data: '<html></html>' }), {}), (g) => (
      g.pesanPengguna === PESAN_BENTUK_ASING && ulangiMuat(0, g) === false
    ));
  });

  it('2xx tanpa msg dan data pada simpan dianggap hasil belum pasti', async () => {
    await assert.rejects(tambahAgenda(klienTiruan({ data: '' }), {}), (g) => bacaGalatTulis(g).hasilTidakPasti === true);
  });

  it('backend lama (404 umum) dan 403 memakai teks sendiri; 500 diulang', async () => {
    await assert.rejects(ambilAgenda(klienTiruan(galatHttp(404, { error: 'Endpoint not found' })), {}), { message: PESAN_LAYANAN_BELUM_TERSEDIA });
    await assert.rejects(ambilAgenda(klienTiruan(galatHttp(403, { msg: 'Anda ditolak' })), {}), { message: PESAN_TANPA_AKSES });
    await assert.rejects(ambilAgenda(klienTiruan(galatHttp(500, {})), {}), (g) => ulangiMuat(0, g) === true && ulangiMuat(3, g) === false);
    await assert.rejects(ambilAgenda(klienTiruan(galatHttp(400, { msg: 'Rentang tidak sah' })), {}), (g) => (
      g.message === 'Rentang tidak sah' && ulangiMuat(0, g) === false
    ));
  });
});

describe('galat simpan', () => {
  it('tanpa respons atau 5xx: hasil belum pasti', () => {
    for (const galat of [new Error('Network Error'), galatHttp(502, '<html>')]) {
      const info = bacaGalatTulis(galat);
      assert.equal(info.hasilTidakPasti, true);
      assert.equal(info.pesan, PESAN_HASIL_TIDAK_PASTI);
    }
  });

  it('503 KALENDER_SIBUK pasti belum menulis: bukan hasil belum pasti, pesan server dipakai; 503 tanpa kode tetap belum pasti', () => {
    const sibuk = bacaGalatTulis(galatHttp(503, { message: 'x', msg: 'Kalender sedang sibuk. Coba lagi sebentar lagi.', kode: 'KALENDER_SIBUK' }));
    assert.equal(sibuk.hasilTidakPasti, false);
    assert.equal(sibuk.kode, 'KALENDER_SIBUK');
    assert.equal(sibuk.pesan, 'Kalender sedang sibuk. Coba lagi sebentar lagi.');
    assert.equal(sibuk.usang, false);
    assert.equal(sibuk.mintaKonfirmasiLampau, false);
    // Tanpa pesan yang aman (teks bawaan gerbang), dipakai pesan cadangan yang menyebut belum tersimpan.
    const tanpaPesan = bacaGalatTulis(galatHttp(503, { msg: 'Service Unavailable', kode: 'KALENDER_SIBUK' }));
    assert.equal(tanpaPesan.hasilTidakPasti, false);
    assert.match(tanpaPesan.pesan, /belum tersimpan/);
    // Kontrol positif.
    const biasa = bacaGalatTulis(galatHttp(503, { msg: 'Layanan tidak tersedia' }));
    assert.equal(biasa.hasilTidakPasti, true);
    assert.equal(biasa.pesan, PESAN_HASIL_TIDAK_PASTI);
  });

  it('409 AGENDA_BERUBAH dan 404 berkode menandai daftar usang', () => {
    assert.equal(bacaGalatTulis(galatHttp(409, { kode: 'AGENDA_BERUBAH', msg: 'x' })).usang, true);
    assert.equal(bacaGalatTulis(galatHttp(404, { kode: 'AGENDA_TIDAK_DITEMUKAN' })).usang, true);
    assert.equal(bacaGalatTulis(galatHttp(404, { kode: 'LIBUR_NASIONAL_TIDAK_DITEMUKAN' })).usang, true);
    assert.equal(bacaGalatTulis(galatHttp(400, { kode: 'RENTANG_TIDAK_SAH', msg: 'x' })).usang, false);
  });

  it('errors[] validasi digabung; tanpa errors memakai msg server', () => {
    const info = bacaGalatTulis(galatHttp(400, { kode: 'VALIDASI_GAGAL', msg: 'Gagal', errors: ['Judul wajib.', { message: 'Tanggal wajib.' }] }));
    assert.equal(info.pesan, 'Judul wajib. Tanggal wajib.');
    assert.equal(bacaGalatTulis(galatHttp(400, { msg: 'Sifat tidak cocok' })).pesan, 'Sifat tidak cocok');
  });

  it('409 libur kembar tanpa pesan memakai cadangan', () => {
    assert.match(bacaGalatTulis(galatHttp(409, { kode: 'LIBUR_NASIONAL_SUDAH_ADA' })).pesan, /Sudah ada libur/);
  });

  it('kode bertanda LAMPAU meminta konfirmasi', () => {
    assert.equal(bacaGalatTulis(galatHttp(400, { kode: 'KONFIRMASI_LAMPAU_DIPERLUKAN', msg: 'x' })).mintaKonfirmasiLampau, true);
    assert.equal(bacaGalatTulis(galatHttp(400, { kode: 'VALIDASI_GAGAL', msg: 'x' })).mintaKonfirmasiLampau, false);
  });
});
