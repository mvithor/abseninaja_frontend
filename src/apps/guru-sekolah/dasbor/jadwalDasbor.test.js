import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ambilJadwalHariIni, susunJadwal, ulangiJadwal } from './jadwalDasbor.js';

const galat = (status, data) => Object.assign(new Error('x'), { response: { status, data } });
const klien = (hasil) => {
  const panggilan = [];
  return {
    panggilan,
    get: async (...argumen) => {
      panggilan.push(argumen);
      if (hasil instanceof Error) throw hasil;
      return { data: hasil };
    },
  };
};
const B = (lebih = {}) => ({
  id: 'a', jam_mulai: '07:00', jam_selesai: '09:15', mapel: 'Matematika', kelas: 'X-A', jumlah_jam: 3,
  absensi_sudah_diisi: false, jurnal_sudah_diisi: false, keadaan: 'dapat_diisi', izin_guru: false, ...lebih,
});
const ISI = (data, hari = {}) => ({
  data, hari: { sifat: 'MASUK_KBM', libur: false, jam_pulang: null, ...hari }, meta: { zona: 'Asia/Makassar', tanggal: '2026-12-16' },
});

describe('ambilJadwalHariIni', () => {
  it('satu GET ke rute jadwal hari ini, tanpa parameter', async () => {
    const k = klien(ISI([B()]));
    assert.equal((await ambilJadwalHariIni(k)).data.length, 1);
    assert.deepEqual(k.panggilan, [['/api/v1/guru/jadwal-hari-ini']]);
  });
  it('404 hari tidak ditemukan adalah keadaan kosong', async () => {
    const isi = await ambilJadwalHariIni(klien(galat(404, { msg: 'Hari tidak ditemukan atau tidak aktif' })));
    assert.deepEqual(isi.data, []);
  });
  it('404 lain (rute belum ada), 403, dan bentuk asing: null (kartu disembunyikan)', async () => {
    for (const hasil of [galat(404, { error: 'Endpoint not found' }), galat(404, ''), galat(404, { msg: 'Tidak ditemukan' }), galat(403, { msg: 'Anda tidak memiliki akses ke fitur ini' }), '<!doctype html>', { msg: 'x' }]) {
      assert.equal(await ambilJadwalHariIni(klien(hasil)), null);
    }
  });
  it('galat lain diteruskan; 4xx tidak diulang, galat server diulang paling banyak dua kali', async () => {
    await assert.rejects(ambilJadwalHariIni(klien(galat(500, {}))));
    assert.equal(ulangiJadwal(0, galat(429, {})), false);
    assert.equal(ulangiJadwal(0, galat(500, {})), true);
    assert.equal(ulangiJadwal(2, galat(500, {})), false);
  });
});

describe('susunJadwal', () => {
  it('jam, mapel dan kelas, absensi, serta tag hanya dari keadaan server', () => {
    const r = susunJadwal(ISI([
      B({ id: 1, keadaan: 'selesai', absensi_sudah_diisi: true }), B({ id: 2 }), B({ id: 3, keadaan: 'akan_datang' }),
      B({ id: 4, keadaan: 'terlewat_boleh_dilengkapi' }), B({ id: 5, keadaan: 'tertutup' }), B({ id: 6, keadaan: 'asing' }),
    ]), '2000-01-01');
    assert.equal(r.sub, '6 sesi, Rab, 16 Des');
    assert.deepEqual(r.baris[0], {
      id: 1, mulai: '07.00', selesai: '09.15', judul: 'Matematika · X-A', absensi: 'Absensi kelas sudah diisi',
      tag: { nada: null, ikon: 'chk', teks: 'Selesai' }, aksi: null, tujuan: null,
    });
    assert.deepEqual(r.baris.map((x) => x.tag?.teks), ['Selesai', 'Sedang berlangsung', 'Akan datang', 'Perlu dilengkapi', 'Tertutup', undefined]);
    assert.equal(r.baris[1].absensi, 'Absensi kelas belum diisi');
  });
  it('tombol Isi absensi hanya pada keadaan yang bisa diisi, absensi belum ada, dan guru tidak izin', () => {
    const r = susunJadwal(ISI([
      B({ id: 1 }), B({ id: 2, keadaan: 'terlewat_boleh_dilengkapi' }), B({ id: 3, izin_guru: true }),
      B({ id: 4, absensi_sudah_diisi: true }), B({ id: 5, keadaan: 'akan_datang' }), B({ id: 6, keadaan: 'selesai' }), B({ id: 7, keadaan: 'tertutup' }),
    ]), '2026-12-16');
    assert.deepEqual(r.baris.map((x) => x.aksi), ['Isi absensi', 'Isi absensi', null, null, null, null, null]);
  });
  it('libur dan hari tanpa sesi: keadaan kosong dengan tanggal panjang', () => {
    const libur = susunJadwal(ISI([], { libur: true, sifat: 'LIBUR' }), '2026-12-16');
    assert.equal(libur.sub, 'Rabu, 16 Desember 2026');
    assert.equal(libur.kosong, 'Hari ini libur.');
    const kosong = susunJadwal({ data: [], hari: null, meta: null }, '2026-12-16');
    assert.equal(kosong.sub, 'Rabu, 16 Desember 2026');
    assert.equal(kosong.kosong, 'Tidak ada jadwal mengajar hari ini.');
  });
});
