// Satu sumber label jabatan: utils/sekolahSesi.js. jabatan.js hanya membentuk kalimat dari label itu.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { labelJabatanKepala, labelJabatanKepalaKecil } from '../../utils/sekolahSesi.js';
import {
  JABATAN_KECIL_BAWAAN, jabatanKecilDariBentuk, kapital, pesanAksesDitolak, teksDikecualikan,
} from './jabatan.js';

describe('jabatan.js bersumber dari sekolahSesi.js', () => {
  it('bawaan sama dengan label tanpa bentuk pendidikan; tidak ada salinan teks sendiri', () => {
    assert.equal(JABATAN_KECIL_BAWAAN, labelJabatanKepalaKecil(null));
    assert.equal(JABATAN_KECIL_BAWAAN, labelJabatanKepala(undefined).toLowerCase());
    assert.equal(jabatanKecilDariBentuk, labelJabatanKepalaKecil);
  });

  it('MI, MTs, MA menjadi kepala madrasah; bentuk lain dan nilai asing kepala sekolah', () => {
    ['MI', 'MTs', 'MA'].forEach((b) => assert.equal(jabatanKecilDariBentuk(b), 'kepala madrasah', b));
    ['SD', 'SMP', 'SMA', 'SMK', 'MAK', 'mi', '', null, undefined, 7].forEach((b) => assert.equal(jabatanKecilDariBentuk(b), 'kepala sekolah', String(b)));
  });

  it('kalimat mengikuti label dan bawaannya kepala sekolah', () => {
    assert.equal(teksDikecualikan(), 'Kepala sekolah yang juga mengajar tidak diperingkat.');
    assert.equal(teksDikecualikan('kepala madrasah'), 'Kepala madrasah yang juga mengajar tidak diperingkat.');
    assert.equal(pesanAksesDitolak(), 'Akses ditolak. Akun ini tidak terdaftar sebagai kepala sekolah aktif.');
    assert.equal(pesanAksesDitolak('kepala madrasah'), 'Akses ditolak. Akun ini tidak terdaftar sebagai kepala madrasah aktif.');
    assert.equal(kapital(''), '');
  });
});
