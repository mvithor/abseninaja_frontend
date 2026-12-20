// Ringkasan rekap pegawai: null bukan nol, hari libur tanpa angka.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import {
  PESAN_KOSONG_SEBELUM_MULAI, PESAN_KOSONG_TANPA_PEGAWAI, pesanDaftarKosong, susunHadirPegawai, tempatKeteranganRekap,
} from './aturanRekapPegawai.js';

let m;
before(async () => {
  m = await muatModulUji({ r: 'src/apps/kepala-sekolah/RingkasanPegawai.jsx' });
});
const teks = (props) => {
  globalThis.__uji = {};
  const pohon = renderDangkal(m.r.default, { tanggal: '2027-01-25', libur: false, status: '', onStatus: () => {}, ...props }).render();
  return { pohon, isi: cariSemua(pohon, (el) => typeof el.type === 'string').map((el) => teksPohon(el)) };
};

describe('ringkasan pegawai', () => {
  it('hadir termasuk terlambat; bidang yang tidak dikirim tampil "-"', () => {
    assert.deepEqual(susunHadirPegawai({ total: 78, HADIR: 70, TERLAMBAT: 4 }), { hadir: 74, terlambat: 4, total: 78, persen: 94.9 });
    assert.deepEqual(susunHadirPegawai({}), { hadir: null, terlambat: null, total: null, persen: null });
    const { isi } = teks({ ringkasan: { total: 5 } });
    assert.ok(isi.includes('Belum ada data kehadiran'));
    assert.ok(isi.includes('-'));
    assert.ok(!isi.includes('0'));
  });

  it('hari libur: kalimat baku tanpa angka kehadiran', () => {
    const { isi, pohon } = teks({ ringkasan: { total: 78, LIBUR: 78 }, libur: true });
    assert.ok(isi.includes('Tanggal ini hari libur.'));
    assert.ok(!isi.some((t) => /hadir|0%/.test(t)));
    assert.equal(cariSemua(pohon, (el) => el.type === 'button').length, 0);
  });

  it('ketuk angka menyaring status; ketuk lagi melepas', () => {
    const dipilih = [];
    const tombol = (status) => cariSemua(teks({ ringkasan: { total: 2 }, status, onStatus: (s) => dipilih.push(s) }).pohon, (el) => el.type === 'button');
    tombol('')[0].props.onClick();
    tombol('MASUK')[0].props.onClick();
    assert.deepEqual(dipilih, ['MASUK', '']);
  });
});

describe('kalimat presensi baru dicatat tampil sekali', () => {
  const K = 'Presensi pegawai baru dicatat mulai 13 Jul 2026.';
  it('angka hadir kosong: di ringkasan saja', () => {
    for (const ringkasan of [undefined, {}, { total: null, HADIR: null }, { total: 5 }]) {
      assert.deepEqual(tempatKeteranganRekap(K, ringkasan), { ringkasan: K, daftar: null });
    }
  });
  it('ringkasan berangka: pindah ke daftar, tidak di dua tempat', () => {
    assert.deepEqual(tempatKeteranganRekap(K, { total: 3, HADIR: 2 }), { ringkasan: null, daftar: K });
  });
  it('tanpa kalimat: tidak ada tempat', () => {
    assert.deepEqual(tempatKeteranganRekap(null, {}), { ringkasan: null, daftar: null });
  });
  it('keadaan kosong daftar tidak mengulang kalimat ringkasan', () => {
    assert.equal(pesanDaftarKosong(null, true), PESAN_KOSONG_SEBELUM_MULAI);
    assert.equal(pesanDaftarKosong(null, false), PESAN_KOSONG_TANPA_PEGAWAI);
    assert.equal(pesanDaftarKosong(K, true), K);
    assert.doesNotMatch(PESAN_KOSONG_SEBELUM_MULAI, /baru dicatat/);
  });
  it('layar: RingkasanPegawai menampilkan keterangan yang diberikan, tanpa angka', () => {
    const { isi } = teks({ ringkasan: { total: null }, keterangan: K });
    assert.equal(isi.filter((t) => t === K).length, 1);
    assert.ok(isi.includes('-'));
  });
});
