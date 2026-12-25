// Murid Perlu Perhatian kepala sekolah hanya baca: penanganan murid ada pada wali kelas dan BK. Ringkasan tanpa cacah
// status, daftar tidak mengirim parameter status, dan berkas dialog dibiarkan untuk layar wali kelas dan BK (Januari).
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { paramPerhatian } from './aturanKepalaSekolah.js';
import { susunHitungan } from './ringkasan/aturanK1.js';

let m;
before(async () => { m = await muatModulUji({ ringkasan: 'src/apps/kepala-sekolah/perhatian/RingkasanHitungan.jsx' }); });

const hitungan = () => susunHitungan({
  total_murid: 10, di_dua_daftar_atau_lebih: 2, tindak_lanjut: { BELUM: 4, DITERUSKAN_WALI_KELAS: 3, DITERUSKAN_BK: 1, SELESAI: 2 },
});

describe('hanya baca', () => {
  it('ringkasan hanya jumlah murid dan murid di dua daftar atau lebih', () => {
    globalThis.__uji = {};
    const pohon = renderDangkal(m.ringkasan.default, { hitungan: hitungan() }).render();
    const teks = teksPohon(pohon);
    assert.match(teks, /Murid perlu perhatian10 murid.*Ada di 2 daftar atau lebih2/);
    assert.doesNotMatch(teks, /ditindaklanjuti|diteruskan|Selesai|%/i);
    assert.equal(cariSemua(pohon, (el) => el.props?.className === 'kh-it').length, 1);
  });

  it('parameter daftar tidak memuat status', () => {
    assert.equal('status' in paramPerhatian({ jenis: 'beruntun', status: 'BELUM' }), false);
  });

  it('kartu Ringkasan dan saran tidak lagi menyuruh mencatat tindak lanjut', () => {
    const baca = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
    for (const rel of ['./ringkasan/KartuPerhatian.jsx', './aturanKepalaSekolah.js']) {
      assert.doesNotMatch(baca(rel), /perlu ditindaklanjuti|catat tindak lanjut/i, rel);
    }
  });

  it('dialog Tindak Lanjut tetap ada tetapi tidak dipakai layar kepala sekolah', () => {
    assert.equal(existsSync(new URL('./DialogTindakLanjut.jsx', import.meta.url)), true);
    const halaman = readFileSync(new URL('../../views/apps/kepala-sekolah/MuridPerluPerhatianPage.jsx', import.meta.url), 'utf8');
    assert.doesNotMatch(halaman, /DialogTindakLanjut|TombolBuka/);
  });
});
