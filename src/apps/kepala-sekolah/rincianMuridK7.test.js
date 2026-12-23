// K7 butir C (lapisan data): rute rincian satu murid, kunci cache, tenggat, dan penyusunan jawaban. Nama murid di berkas ini rekaan.
import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  JALUR, adalahKunciDaftarBernama, ambilRincianMurid, kunciDaftarPerhatian, kunciPerhatian, kunciRincianMurid,
} from './apiKepalaSekolah.js';
import { CAKUPAN, penyimpanTenggat } from './tenggat.js';
import { PESAN_RINCIAN_TIDAK_ADA, susunRincianMurid } from './aturanKepalaSekolah.js';
import { penyimpanKunciHasilTidakPasti } from '../../utils/hasilTidakPasti.js';

afterEach(() => { penyimpanTenggat.bersihkan(); penyimpanKunciHasilTidakPasti.bersihkan(); });

const klienTiruan = (jawab) => {
  const panggilan = [];
  return { panggilan, get: async (jalur, opsi) => { panggilan.push({ jalur, params: opsi?.params, signal: opsi?.signal }); return jawab(jalur, opsi); } };
};
const galatHttp = (status, data, headers) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers } });

const RINCIAN = {
  murid: { siswa_id: 30, nama: 'Murid Rekaan', kelas_id: 5, kelas: 'X-A' },
  kehadiran: {
    dari: '2026-11-17', sampai: '2026-12-16',
    hari: [
      { tanggal: '2026-12-14', status: 'hadir' }, { tanggal: '2026-12-15', status: 'tanpa_keterangan' }, { tanggal: '2026-12-16', status: 'belum_ada_catatan' },
    ],
    ringkasan: { hari_sekolah: 3, hadir: 1, terlambat: 0, sakit: 0, izin: 0, tanpa_keterangan: 1, belum_ada_catatan: 1 },
  },
  tugas: { jatuh_tempo: 3, tidak_dikumpulkan: 2, persen: 66.66666666666667, per_mapel: [{ mapel: 'Matematika', jatuh_tempo: 2, tidak_dikumpulkan: 2 }, { mapel: 'Biologi', jatuh_tempo: 1, tidak_dikumpulkan: 0 }] },
  nilai: { jumlah_mapel_dinilai: 1, di_bawah_kktp: 1, mapel: [{ mapel: 'Biologi', nilai: 50, kktp: 70, di_bawah: true }, { mapel: 'Kimia', nilai: 40, kktp: null, di_bawah: false }] },
  memenuhi_batas: { tanpa_keterangan: true, tugas: false, nilai: true },
  tindak_lanjut: { status: 'BELUM', pada: null, riwayat: [], ada_lebih: false },
  meta: { dari: '2026-11-17', sampai: '2026-12-16', ambang: { tugas_tidak_dikumpulkan_min: 3 }, batas_hari: 400, batas_riwayat_tindak_lanjut: 10, cara_hitung: 'Cara', sumber: 'Sumber', zona: 'Asia/Jakarta' },
};
const jawaban = (ubah = {}) => ({ data: { data: { ...RINCIAN, ...ubah }, meta: RINCIAN.meta } });

describe('rute dan kunci rincian murid', () => {
  it('jalur memakai siswa_id dan akhiran /rincian', () => {
    assert.equal(JALUR.rincianMurid(30), '/api/v1/kepala-sekolah/murid/perlu-perhatian/30/rincian');
  });

  it('kunci memuat pengguna, murid, dan rentang; termasuk kunci bernama (dibuang saat layar dilepas)', () => {
    const k = kunciRincianMurid(7, 30, { dari: '2026-11-01', sampai: '2026-11-30' });
    assert.deepEqual(k.slice(0, 2), ['kepala-sekolah', 7]);
    assert.equal(adalahKunciDaftarBernama(k, 7), true);
    assert.equal(adalahKunciDaftarBernama(k, 8), false);
    assert.notDeepEqual(kunciRincianMurid(7, 30, null), kunciRincianMurid(7, 31, null));
    assert.notDeepEqual(kunciRincianMurid(7, 30, null), kunciRincianMurid(8, 30, null));
    assert.notDeepEqual(kunciRincianMurid(7, 30, null), kunciRincianMurid(7, 30, { dari: '2026-11-01', sampai: '2026-11-30' }));
  });

  it('kunci rincian tidak bentrok dengan kunci daftar tetapi ikut tersegarkan oleh awalan daftar', () => {
    const awal = kunciDaftarPerhatian(7);
    assert.deepEqual(kunciRincianMurid(7, 30, null).slice(0, awal.length), awal);
    assert.notDeepEqual(kunciRincianMurid(7, 30, null), kunciPerhatian(7, { jenis: 'beruntun' }));
  });
});

describe('ambilRincianMurid', () => {
  it('satu GET ke jalur murid itu tanpa parameter bila tanpa rentang; signal diteruskan', async () => {
    const klien = klienTiruan(() => jawaban());
    const pembatal = new AbortController();
    const hasil = await ambilRincianMurid(klien, 30, null, pembatal.signal);
    assert.equal(klien.panggilan.length, 1);
    assert.deepEqual([klien.panggilan[0].jalur, klien.panggilan[0].params, klien.panggilan[0].signal], [JALUR.rincianMurid(30), undefined, pembatal.signal]);
    assert.equal(hasil.data.murid.siswa_id, 30);
  });

  it('rentang dikirim berpasangan atau tidak sama sekali', async () => {
    const klien = klienTiruan(() => jawaban());
    await ambilRincianMurid(klien, 30, { dari: '2026-11-01', sampai: '2026-11-30' });
    await ambilRincianMurid(klien, 30, { dari: '2026-11-01' });
    assert.deepEqual(klien.panggilan.map((p) => p.params), [{ dari: '2026-11-01', sampai: '2026-11-30' }, undefined]);
  });

  it('id bukan bilangan bulat positif ditolak tanpa permintaan', async () => {
    const klien = klienTiruan(() => jawaban());
    for (const id of [null, 'x', 0, -3, 1.5]) await assert.rejects(ambilRincianMurid(klien, id, null));
    assert.equal(klien.panggilan.length, 0);
  });

  it('404 membawa status pada info galat (pesan ramah seragam diputuskan layar)', async () => {
    const klien = klienTiruan(() => { throw galatHttp(404, { msg: 'Not found' }); });
    await assert.rejects(ambilRincianMurid(klien, 30, null), (e) => e.info.status === 404);
  });

  it('503 DASHBOARD_SIBUK dicatat ke cakupan rincian murid saja, bukan tulis dan bukan PMB', async () => {
    const klien = klienTiruan(() => { throw galatHttp(503, { kode: 'DASHBOARD_SIBUK' }, { 'retry-after': '9' }); });
    await assert.rejects(ambilRincianMurid(klien, 30, null));
    assert.equal(penyimpanTenggat.sisaDetik(CAKUPAN.rincianMurid) > 0, true);
    assert.equal(penyimpanTenggat.sisaDetik(CAKUPAN.tulis), 0);
    assert.equal(penyimpanTenggat.sisaDetik(CAKUPAN.pmb), 0);
    // Tenggat berlaku: permintaan berikutnya ditahan tanpa menyentuh server.
    await assert.rejects(ambilRincianMurid(klien, 31, null));
    assert.equal(klien.panggilan.length, 1);
  });

  it('jawaban bukan objek ditolak sebagai bentuk asing', async () => {
    const klien = klienTiruan(() => ({ data: { data: [], meta: {} } }));
    await assert.rejects(ambilRincianMurid(klien, 30, null));
  });
});

describe('susunRincianMurid', () => {
  const hasil = () => susunRincianMurid(jawaban().data);

  it('murid dan kehadiran: hari terlama dulu, belum_ada_catatan terpisah dari tanpa_keterangan', () => {
    const r = hasil();
    assert.deepEqual([r.murid.nama, r.murid.kelas, r.murid.siswaId], ['Murid Rekaan', 'X-A', 30]);
    assert.deepEqual(r.kehadiran.hari.map((h) => h.status), ['hadir', 'tanpa_keterangan', 'belum_ada_catatan']);
    assert.deepEqual([r.kehadiran.ringkasan.tanpaKeterangan, r.kehadiran.ringkasan.belumAdaCatatan, r.kehadiran.ringkasan.hariSekolah], [1, 1, 3]);
  });

  it('hari dengan status asing dibuang dan urutan dipertahankan', () => {
    const r = susunRincianMurid(jawaban({ kehadiran: { ...RINCIAN.kehadiran, hari: [{ tanggal: '2026-12-14', status: 'hadir' }, { tanggal: '2026-12-15', status: 'aneh' }, { tanggal: 'x', status: 'sakit' }] } }).data);
    assert.deepEqual(r.kehadiran.hari.map((h) => h.tanggal), ['2026-12-14']);
  });

  it('tugas dan nilai memakai penyusun yang sama dengan daftar; persen tak bulat dibawa apa adanya', () => {
    const r = hasil();
    assert.equal(r.tugas.persen, 66.66666666666667);
    assert.deepEqual(r.nilai.mapel.map((m) => [m.mapel, m.kktp, m.diBawah]), [['Biologi', 70, true], ['Kimia', null, false]]);
  });

  it('tugas dan nilai null tetap null', () => {
    const r = susunRincianMurid(jawaban({ tugas: null, nilai: null, memenuhi_batas: null }).data);
    assert.deepEqual([r.tugas, r.nilai, r.memenuhi], [null, null, null]);
  });

  it('tindak lanjut: status baku, riwayat paling banyak 10 tanpa nama penulis, ada_lebih', () => {
    const riwayat = Array.from({ length: 12 }, (_v, i) => ({ id: i + 1, status: 'DITERUSKAN_BK', catatan: null, created_at: '2026-12-10T05:00:00.000Z', penulis: 'jangan tampil' }));
    const r = susunRincianMurid(jawaban({ tindak_lanjut: { status: 'DITERUSKAN_BK', pada: '2026-12-10T05:00:00.000Z', riwayat, ada_lebih: true } }).data);
    assert.equal(r.tindakLanjut.riwayat.length, 10);
    assert.equal(r.tindakLanjut.adaLebih, true);
    assert.equal(JSON.stringify(r).includes('jangan tampil'), false);
    assert.deepEqual(Object.keys(r.tindakLanjut.riwayat[0]).sort(), ['catatanLabel', 'kunci', 'statusLabel', 'tanggal']);
  });

  it('tanpa peringkat murid: tidak ada kunci peringkat, urutan, atau skor pada hasil', () => {
    const teks = JSON.stringify(hasil()).toLowerCase();
    ['peringkat', 'rank', 'skor'].forEach((k) => assert.equal(teks.includes(k), false, k));
  });

  it('bentuk rusak: objek kosong tanpa melempar', () => {
    const r = susunRincianMurid(null);
    assert.equal(r.murid.siswaId, null);
    assert.deepEqual(r.kehadiran.hari, []);
    assert.equal(r.tindakLanjut.status, 'BELUM');
  });

  it('pesan 404 ramah dan seragam tanpa menyebut sebabnya', () => {
    assert.match(PESAN_RINCIAN_TIDAK_ADA, /tidak tersedia/);
    assert.doesNotMatch(PESAN_RINCIAN_TIDAK_ADA, /sekolah lain|nonaktif|tanpa kelas|tidak ditemukan/i);
  });
});
