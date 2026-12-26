// Teks menunggu, potongan cuplikan, dan contoh balasan pengaduan BK.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BATAS_BALASAN, TEMPLATE_BALASAN, lamaSejak, namaTanpaGelar, potongKata, tungguKartu, tungguRincian,
} from './pengaduanUtil.js';

const KINI = Date.parse('2026-12-15T16:56:00+07:00');
const baru = { status: { kode: 'baru' }, dibuat_pada: '2026-12-15T15:56:00+07:00', diperbarui_pada: '2026-12-15T16:26:00+07:00' };

describe('lamaSejak', () => {
  it('menit, jam, lalu hari; waktu di depan jam perangkat tidak menjadi negatif', () => {
    assert.equal(lamaSejak('2026-12-15T16:50:00+07:00', KINI), '6 menit');
    assert.equal(lamaSejak('2026-12-15T11:56:00+07:00', KINI), '5 jam');
    assert.equal(lamaSejak('2026-12-12T13:56:00+07:00', KINI), '3 hari');
    assert.equal(lamaSejak('2026-12-15T17:30:00+07:00', KINI), '0 menit');
  });
});

describe('tanggal kosong atau tidak sah', () => {
  it('lamaSejak null, bukan NaN atau hitungan sejak 1970', () => {
    for (const iso of [undefined, null, '', 'bukan-tanggal']) assert.equal(lamaSejak(iso, KINI), null);
  });

  it('kartu dan rincian tetap menyebut yang ditunggu tanpa lamanya', () => {
    const tanpa = { status: { kode: 'baru' } };
    assert.equal(tungguKartu({ ...tanpa, jumlah_pesan: 2, menunggu_balasan: true }, KINI), 'Menunggu balasan BK');
    assert.equal(tungguKartu({ ...tanpa, jumlah_pesan: 0 }, KINI), 'Belum dibalas');
    assert.equal(tungguRincian({ ...tanpa, percakapan: [] }, KINI), 'Belum dibalas');
    assert.equal(tungguRincian({ ...tanpa, percakapan: [{ dari: 'pelapor' }] }, KINI), 'Menunggu balasan BK');
  });
});

describe('menunggu balasan', () => {
  it('kartu: belum dibalas, menunggu balasan, atau tidak ada', () => {
    assert.equal(tungguKartu({ ...baru, jumlah_pesan: 0 }, KINI), 'Belum dibalas 1 jam');
    assert.equal(tungguKartu({ ...baru, jumlah_pesan: 2, menunggu_balasan: true }, KINI), 'Menunggu balasan BK 30 menit');
    assert.equal(tungguKartu({ ...baru, jumlah_pesan: 1, menunggu_balasan: false }, KINI), null);
    assert.equal(tungguKartu({ ...baru, status: { kode: 'selesai' }, jumlah_pesan: 0 }, KINI), null);
  });

  it('rincian: dihitung dari pesan terakhir; balasan BK terakhir berarti tidak ada yang ditunggu', () => {
    assert.equal(tungguRincian({ ...baru, percakapan: [] }, KINI), 'Belum dibalas 1 jam');
    const pelapor = { dari: 'pelapor', waktu: '2026-12-15T14:56:00+07:00' };
    assert.equal(tungguRincian({ ...baru, percakapan: [pelapor] }, KINI), 'Menunggu balasan BK 2 jam');
    assert.equal(tungguRincian({ ...baru, percakapan: [pelapor, { dari: 'bk', waktu: pelapor.waktu }] }, KINI), null);
    assert.equal(tungguRincian({ ...baru, status: { kode: 'ditutup' }, percakapan: [] }, KINI), null);
  });
});

describe('teks tampil', () => {
  it('potongKata memotong di batas kata dan membiarkan teks pendek', () => {
    assert.equal(potongKata('pendek saja', 96), 'pendek saja');
    assert.equal(potongKata('satu dua tiga empat', 11), 'satu dua…');
  });

  it('nama tanpa gelar', () => {
    assert.equal(namaTanpaGelar('Rahmat Hidayat, S.Pd.'), 'Rahmat Hidayat');
  });

  it('contoh balasan tanpa kata ganti orang kedua, tanpa em dash, dan muat dalam batas', () => {
    for (const teks of TEMPLATE_BALASAN) {
      assert.doesNotMatch(teks, /\b(anda|kamu)\b|mu\b/i);
      assert.ok(!teks.includes('—'));
      assert.ok(teks.length <= BATAS_BALASAN);
    }
  });
});
