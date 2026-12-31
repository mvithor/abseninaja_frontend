// Uji kerangka desain baru untuk portal Admin Kantin (/dashboard/admin-kantin/*).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import pilihKerangka from '../full/pilihKerangka.js';
import { AKAR_KANTIN, pakaiIsiDesainKantin, pakaiKerangkaKantin } from '../../theme/admin/rute.js';

describe('kerangka desain Admin Kantin', () => {
  it('aktif hanya untuk peran admin kantin pada rute /dashboard/admin-kantin/*', () => {
    const userKantin = { role: 'admin kantin' };
    for (const jalur of [
      AKAR_KANTIN,
      `${AKAR_KANTIN}/`,
      `${AKAR_KANTIN}/kasir`,
      `${AKAR_KANTIN}/menu`,
      `${AKAR_KANTIN}/dompet`,
      `${AKAR_KANTIN}/transaksi`,
      `${AKAR_KANTIN}/pencairan`,
      '/Dashboard/Admin-Kantin/Kasir',
    ]) {
      assert.equal(pakaiKerangkaKantin(jalur, 'admin kantin'), true, jalur);
      assert.equal(pakaiIsiDesainKantin(jalur), true, jalur);
      assert.equal(pilihKerangka(jalur, userKantin), 'kantin', jalur);
    }
  });

  it('tidak mengambil alih peran lain atau halaman di luar /dashboard/admin-kantin', () => {
    for (const role of ['admin sekolah', 'super admin', 'wali siswa', 'pegawai', undefined]) {
      assert.equal(pakaiKerangkaKantin(AKAR_KANTIN, role), false, String(role));
    }
    assert.equal(pilihKerangka('/akun/ganti-password', { role: 'admin kantin' }), null);
    assert.equal(pilihKerangka('/dashboard/admin-sekolah/kantin', { role: 'admin kantin' }), null);
    assert.equal(pakaiIsiDesainKantin('/dashboard/admin-kantin-lain'), false);
  });
});
