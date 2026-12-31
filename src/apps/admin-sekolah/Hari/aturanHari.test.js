import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  TIPE_HARI_LAMA, TIPE_HARI_POLA, adalahBarisLama, badanTambahHari, badanUbahHari, isianUbahHari, pisahkanHari,
  tanggalLamaKeYMD,
} from './aturanHari.js';

// Bidang yang dikenal skema Joi `hariController.js`; bidang lain ditolak 400.
const BIDANG_KONTRAK = ['nama_hari', 'kategori_hari', 'tipe_hari', 'deskripsi_hari', 'is_aktif', 'tanggal_khusus'];

const isian = (ubah = {}) => ({
  nama_hari: 'Senin', kategori_hari: 'KBM', tipe_hari: 'Reguler', deskripsi_hari: '', is_aktif: 'true', ...ubah,
});
const baris = (id, tanggalKhusus, ubah = {}) => ({ id, nama_hari: 'Senin', tanggal_khusus: tanggalKhusus, ...ubah });

describe('badan tambah hari', () => {
  it('tidak pernah memuat tanggal_khusus, walau isian membawanya', () => {
    const badan = badanTambahHari(isian({ tanggal_khusus: '2026-12-25T00:00:00.000Z' }));
    assert.deepEqual(badan, {
      nama_hari: 'Senin', kategori_hari: 'KBM', tipe_hari: 'Reguler', deskripsi_hari: '', is_aktif: true,
    });
    assert.ok(!('tanggal_khusus' in badan));
  });

  it('is_aktif menjadi boolean', () => {
    assert.equal(badanTambahHari(isian({ is_aktif: 'false' })).is_aktif, false);
    assert.equal(badanTambahHari(isian({ is_aktif: true })).is_aktif, true);
  });

  it("tipe 'Libur Khusus' hanya milik baris lama", () => {
    assert.ok(!TIPE_HARI_POLA.includes('Libur Khusus'));
    assert.ok(TIPE_HARI_LAMA.includes('Libur Khusus'));
  });
});

describe('badan ubah hari', () => {
  it('pola mingguan tidak mengirim tanggal_khusus sama sekali (juga bukan null atau kosong)', () => {
    for (const kosong of [null, '', undefined]) {
      assert.ok(!('tanggal_khusus' in badanUbahHari(isian({ tanggal_khusus: kosong }))));
    }
  });

  it('baris lama mengirim ulang nilai tersimpan apa adanya, juga saat kategori KBM atau tipe bukan Libur Khusus', () => {
    const tersimpan = '2026-11-11T17:00:00.000Z';
    for (const ubah of [{ kategori_hari: 'KBM' }, { kategori_hari: 'Libur', tipe_hari: 'Libur Khusus' }]) {
      assert.equal(badanUbahHari(isian({ ...ubah, tanggal_khusus: tersimpan })).tanggal_khusus, tersimpan);
    }
  });

  it('semua bidang termasuk kontrak PUT', () => {
    const badan = badanUbahHari(isian({ tanggal_khusus: '2026-11-12T00:00:00.000Z' }));
    assert.deepEqual(Object.keys(badan).filter((k) => !BIDANG_KONTRAK.includes(k)), []);
  });
});

describe('isian ubah dari jawaban server', () => {
  it('hari nonaktif tetap nonaktif, tidak menjadi kosong', () => {
    assert.equal(isianUbahHari({ is_aktif: false }).is_aktif, false);
    assert.equal(badanUbahHari(isianUbahHari({ is_aktif: false })).is_aktif, false);
  });

  it('tanggal lama disimpan apa adanya; tanpa tanggal menjadi null', () => {
    assert.equal(isianUbahHari({ tanggal_khusus: '2026-11-12T00:00:00.000Z' }).tanggal_khusus, '2026-11-12T00:00:00.000Z');
    assert.equal(isianUbahHari({ tanggal_khusus: null }).tanggal_khusus, null);
    assert.equal(adalahBarisLama(isianUbahHari({})), false);
  });

  it("'Libur Khusus' tanpa tanggal harus dipilih ulang; dengan tanggal dipertahankan", () => {
    assert.equal(isianUbahHari({ tipe_hari: 'Libur Khusus' }).tipe_hari, '');
    assert.equal(
      isianUbahHari({ tipe_hari: 'Libur Khusus', tanggal_khusus: '2026-11-12T00:00:00.000Z' }).tipe_hari,
      'Libur Khusus',
    );
  });
});

describe('tanggal baris lama', () => {
  // Tanggal 12 November sebagaimana ditulis lewat API (UTC) atau tengah malam WIB, WITA, WIT.
  it('dibaca sama dengan server di semua bentuk tersimpan, tidak bergantung zona peramban', () => {
    for (const nilai of [
      '2026-11-12T00:00:00.000Z', '2026-11-11T17:00:00.000Z', '2026-11-11T16:00:00.000Z', '2026-11-11T15:00:00.000Z',
      '2026-11-12',
    ]) assert.equal(tanggalLamaKeYMD(nilai), '2026-11-12', nilai);
  });

  it('batas hitungan: 11.59 UTC masih hari itu, 12.00 UTC sudah hari berikutnya', () => {
    assert.equal(tanggalLamaKeYMD('2026-11-12T11:59:59.999Z'), '2026-11-12');
    assert.equal(tanggalLamaKeYMD('2026-11-12T12:00:00.000Z'), '2026-11-13');
  });

  it('kosong atau sampah menjadi null', () => {
    for (const nilai of [null, '', undefined, 'bukan tanggal']) assert.equal(tanggalLamaKeYMD(nilai), null);
  });
});

describe('memisahkan pola mingguan dari data lama', () => {
  it('pola mempertahankan urutan server; data lama diurutkan menurut tanggal', () => {
    const { pola, lama } = pisahkanHari([
      baris(1, null), baris(2, '2026-12-25T00:00:00.000Z'), baris(3, undefined), baris(4, '2026-11-11T17:00:00.000Z'),
    ]);
    assert.deepEqual(pola.map((h) => h.id), [1, 3]);
    assert.deepEqual(lama.map((h) => h.id), [4, 2]);
  });

  it('daftar kosong', () => {
    assert.deepEqual(pisahkanHari([]), { pola: [], lama: [] });
  });
});
