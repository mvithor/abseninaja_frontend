import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  KONFIG_DAFTAR_UNGGAH,
  ambilKonfigDaftarUnggah,
  invalidasiDaftarUnggah,
  muatUlangDaftarLayar,
  muatUlangKueriAktif,
  tentukanAksiHasilTidakPasti,
} from './muatUlangDaftar.js';

describe('KONFIG_DAFTAR_UNGGAH (H3)', () => {
  it('memetakan kunci daftar sebenarnya untuk setiap layar impor, prestasi, ekskul, perangkat ajar, dan LAD', () => {
    assert.deepEqual(KONFIG_DAFTAR_UNGGAH.imporSiswa.kunciDaftar, [['siswa-paged']]);
    assert.deepEqual(KONFIG_DAFTAR_UNGGAH.imporWaliSiswa.kunciDaftar, [['waliSiswa-filter']]);
    assert.deepEqual(KONFIG_DAFTAR_UNGGAH.imporPegawaiGuru.kunciDaftar, [['pegawaiGuru']]);
    assert.deepEqual(KONFIG_DAFTAR_UNGGAH.imporPegawaiStaf.kunciDaftar, [['pegawaiStaf']]);
    assert.deepEqual(KONFIG_DAFTAR_UNGGAH.imporAlumni.kunciDaftar, [['alumni']]);
    assert.deepEqual(KONFIG_DAFTAR_UNGGAH.prestasiSiswa.kunciDaftar, [['prestasiSiswa']]);
    assert.deepEqual(KONFIG_DAFTAR_UNGGAH.prestasiMadrasah.kunciDaftar, [['prestasiMadrasah']]);
    assert.deepEqual(KONFIG_DAFTAR_UNGGAH.ekskul.kunciDaftar, [['ekskul']]);
    assert.deepEqual(KONFIG_DAFTAR_UNGGAH.perangkatAjar.kunciDaftar, [
      ['guru-perangkat-saya'],
      ['perangkat-ajar-riwayat'],
    ]);
    assert.deepEqual(KONFIG_DAFTAR_UNGGAH.imporBlankoLad.kunciDaftar, [['lad', 'kelas']]);
  });

  it('membedakan layar dengan daftar aktif di halaman dan layar terpisah tanpa daftar aktif', () => {
    assert.equal(KONFIG_DAFTAR_UNGGAH.perangkatAjar.daftarAktifDiHalaman, true);
    assert.equal(KONFIG_DAFTAR_UNGGAH.imporBlankoLad.daftarAktifDiHalaman, true);

    const tanpaDaftarAktif = [
      'imporSiswa',
      'imporWaliSiswa',
      'imporPegawaiGuru',
      'imporPegawaiStaf',
      'imporAlumni',
      'prestasiSiswa',
      'prestasiMadrasah',
      'ekskul',
    ];
    for (const nama of tanpaDaftarAktif) {
      const konfig = ambilKonfigDaftarUnggah(nama);
      assert.equal(konfig.daftarAktifDiHalaman, false, `${nama} tidak punya daftar aktif`);
      assert.ok(konfig.ruteDaftar && konfig.ruteDaftar.startsWith('/dashboard/'), `${nama} wajib punya ruteDaftar`);
    }
  });
});

describe('invalidasiDaftarUnggah dan muatUlangDaftarLayar', () => {
  it('invalidasiDaftarUnggah menginvalidasi kunci daftar yang benar beserta kunci tambahan', async () => {
    const dipanggil = [];
    const qc = {
      invalidateQueries: async (opsi) => {
        dipanggil.push(opsi.queryKey);
      },
    };

    await invalidasiDaftarUnggah(qc, 'imporSiswa');
    await invalidasiDaftarUnggah(qc, 'imporWaliSiswa');
    await invalidasiDaftarUnggah(qc, 'imporPegawaiGuru');
    await invalidasiDaftarUnggah(qc, 'imporPegawaiStaf');
    await invalidasiDaftarUnggah(qc, 'prestasiSiswa', [['PrestasiSiswa', 'id-1']]);

    assert.deepEqual(dipanggil, [
      ['siswa-paged'],
      ['waliSiswa-filter'],
      ['pegawaiGuru'],
      ['pegawaiStaf'],
      ['prestasiSiswa'],
      ['PrestasiSiswa', 'id-1'],
    ]);
  });

  it('muatUlangKueriAktif memanggil refetchQueries dengan throwOnError: true dan melempar galat bila gagal', async () => {
    const panggilan = [];
    const qcGagal = {
      invalidateQueries: async (opsi) => {
        panggilan.push({ metode: 'invalidate', opsi });
      },
      refetchQueries: async (filter, opsi) => {
        panggilan.push({ metode: 'refetch', filter, opsi });
        throw new Error('Luring');
      },
    };

    await assert.rejects(
      () => muatUlangKueriAktif(qcGagal, [['guru-perangkat-saya']]),
      /Luring/
    );
    assert.deepEqual(panggilan[0], {
      metode: 'invalidate',
      opsi: { queryKey: ['guru-perangkat-saya'], refetchType: 'none' },
    });
    assert.deepEqual(panggilan[1], {
      metode: 'refetch',
      filter: { queryKey: ['guru-perangkat-saya'], type: 'active' },
      opsi: { throwOnError: true },
    });
  });

  it('muatUlangDaftarLayar menolak bila dipanggil untuk halaman tanpa daftar aktif tanpa kunci tambahan', async () => {
    const diinvalidasi = [];
    const qc = {
      invalidateQueries: async (opsi) => {
        diinvalidasi.push(opsi);
      },
      refetchQueries: async () => {
        throw new Error('tidak boleh dipanggil');
      },
    };

    await assert.rejects(
      () => muatUlangDaftarLayar(qc, 'imporSiswa'),
      /Buka daftar siswa/
    );
    assert.deepEqual(diinvalidasi, [{ queryKey: ['siswa-paged'], refetchType: 'none' }]);
  });

  it('muatUlangDaftarLayar menjalankan refetchQueries aktif untuk layar dengan daftar aktif', async () => {
    const direfetch = [];
    const qc = {
      invalidateQueries: async () => {},
      refetchQueries: async (filter, opsi) => {
        direfetch.push({ filter, opsi });
      },
    };

    await muatUlangDaftarLayar(qc, 'imporBlankoLad');
    assert.deepEqual(direfetch, [
      {
        filter: { queryKey: ['lad', 'kelas'], type: 'active' },
        opsi: { throwOnError: true },
      },
    ]);
  });
});

describe('tentukanAksiHasilTidakPasti', () => {
  it('di halaman tanpa daftar aktif: tidak pernah mengklaim sudah dimuat ulang dan tidak membuka Kirim Ulang', () => {
    const aksi = tentukanAksiHasilTidakPasti({
      daftarAktifDiHalaman: false,
      sudahMuatUlang: true,
      adaGalatMuatUlang: false,
      adaOnPeriksaDaftar: true,
      adaOnMuatUlang: true,
      adaOnCobaLagi: true,
    });
    assert.deepEqual(aksi, {
      tampilTombolBukaDaftar: true,
      tampilTombolMuatUlang: false,
      tampilTombolKirimUlang: false,
      klaimSudahMuatUlang: false,
    });
  });

  it('di halaman dengan daftar aktif: Kirim Ulang tidak terbuka bila belum muat ulang atau bila muat ulang gagal', () => {
    const sebelum = tentukanAksiHasilTidakPasti({
      daftarAktifDiHalaman: true,
      sudahMuatUlang: false,
      adaGalatMuatUlang: false,
      adaOnMuatUlang: true,
      adaOnCobaLagi: true,
    });
    assert.equal(sebelum.tampilTombolMuatUlang, true);
    assert.equal(sebelum.tampilTombolKirimUlang, false);
    assert.equal(sebelum.klaimSudahMuatUlang, false);

    const gagal = tentukanAksiHasilTidakPasti({
      daftarAktifDiHalaman: true,
      sudahMuatUlang: true,
      adaGalatMuatUlang: true,
      adaOnMuatUlang: true,
      adaOnCobaLagi: true,
    });
    assert.equal(gagal.tampilTombolKirimUlang, false);
    assert.equal(gagal.klaimSudahMuatUlang, false);

    const sukses = tentukanAksiHasilTidakPasti({
      daftarAktifDiHalaman: true,
      sudahMuatUlang: true,
      adaGalatMuatUlang: false,
      adaOnMuatUlang: true,
      adaOnCobaLagi: true,
    });
    assert.equal(sukses.tampilTombolKirimUlang, true);
    assert.equal(sukses.klaimSudahMuatUlang, true);
  });
});
