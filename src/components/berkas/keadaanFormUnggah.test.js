import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { apakahKirimTerkunci, turunkanKunciKirim } from './keadaanFormUnggah.js';

describe('apakahKirimTerkunci', () => {
  it('mengunci tombol saat sedang mengirim dan tetap terkunci sesudah berhasil hingga pindah halaman', () => {
    assert.equal(apakahKirimTerkunci({ sedangMengirim: false, sudahBerhasil: false }), false);
    assert.equal(apakahKirimTerkunci({ sedangMengirim: true, sudahBerhasil: false }), true);
    assert.equal(apakahKirimTerkunci({ sedangMengirim: false, sudahBerhasil: true }), true);
    assert.equal(apakahKirimTerkunci({ sedangMengirim: true, sudahBerhasil: true }), true);
  });

  it('mengunci tombol utama saat hasilTidakPasti hingga pengguna selesai memeriksa', () => {
    assert.equal(
      apakahKirimTerkunci({
        sedangMengirim: false,
        sudahBerhasil: false,
        hasilTidakPasti: true,
        sudahPeriksaHasilTidakPasti: false,
      }),
      true
    );
    assert.equal(
      apakahKirimTerkunci({
        sedangMengirim: false,
        sudahBerhasil: false,
        hasilTidakPasti: true,
        sudahPeriksaHasilTidakPasti: true,
      }),
      false
    );
  });
});

describe('turunkanKunciKirim', () => {
  it('membuka isian dan tombol sebelum ada kiriman', () => {
    assert.deepEqual(turunkanKunciKirim({ mutasi: { isPending: false, isSuccess: false } }), {
      prosesAtauSelesai: false,
      isianTerkunci: false,
      terkunciHasilTidakPasti: false,
      tombolSimpanTerkunci: false,
    });
  });

  it('mengunci isian dan tombol selama unggahan berjalan (M-3)', () => {
    const kunci = turunkanKunciKirim({ mutasi: { isPending: true, isSuccess: false } });
    assert.equal(kunci.isianTerkunci, true);
    assert.equal(kunci.tombolSimpanTerkunci, true);
    assert.equal(kunci.prosesAtauSelesai, true);
  });

  it('tetap mengunci isian dan tombol sesudah berhasil hingga pindah halaman (M-3, H2)', () => {
    const kunci = turunkanKunciKirim({ mutasi: { isPending: false, isSuccess: true } });
    assert.equal(kunci.isianTerkunci, true);
    assert.equal(kunci.tombolSimpanTerkunci, true);
    assert.equal(kunci.prosesAtauSelesai, true);
  });

  it('hasil belum pasti mengunci tombol, tetapi isian tetap bisa diperbaiki', () => {
    const kunci = turunkanKunciKirim({
      mutasi: { isPending: false, isSuccess: false },
      galatUnggah: { hasilTidakPasti: true },
    });
    assert.equal(kunci.tombolSimpanTerkunci, true);
    assert.equal(kunci.terkunciHasilTidakPasti, true);
    assert.equal(kunci.isianTerkunci, false);
    assert.equal(kunci.prosesAtauSelesai, false);
  });

  it('galat biasa tidak mengunci apa pun', () => {
    const kunci = turunkanKunciKirim({
      mutasi: { isPending: false, isSuccess: false },
      galatUnggah: { hasilTidakPasti: false, pesan: 'Gagal' },
    });
    assert.equal(kunci.tombolSimpanTerkunci, false);
    assert.equal(kunci.isianTerkunci, false);
  });
});
