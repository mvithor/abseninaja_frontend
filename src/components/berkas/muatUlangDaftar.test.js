import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver, onlineManager } from '@tanstack/react-query';
import {
  KONFIG_DAFTAR_UNGGAH,
  PESAN_MUAT_ULANG,
  ambilKonfigDaftarUnggah,
  buatGalatMuatUlang,
  invalidasiDaftarUnggah,
  muatUlangDaftarLayar,
  muatUlangKueriAktif,
  pesanGalatMuatUlang,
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
    assert.deepEqual(KONFIG_DAFTAR_UNGGAH.menuKantin.kunciDaftar, [['kantin-menu']]);
  });

  it('membedakan layar dengan daftar aktif di halaman dan layar terpisah tanpa daftar aktif', () => {
    assert.equal(KONFIG_DAFTAR_UNGGAH.perangkatAjar.daftarAktifDiHalaman, true);
    assert.equal(KONFIG_DAFTAR_UNGGAH.imporBlankoLad.daftarAktifDiHalaman, true);
    assert.equal(KONFIG_DAFTAR_UNGGAH.menuKantin.daftarAktifDiHalaman, true);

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
      (err) => /Buka daftar murid/.test(pesanGalatMuatUlang(err))
    );
    assert.deepEqual(diinvalidasi, [{ queryKey: ['siswa-paged'], refetchType: 'none' }]);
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

// Klien TanStack asli (tanpa React) dengan kueri aktif lewat QueryObserver, sehingga perilaku
// refetch saat luring, galat, dan kueri nonaktif diuji pada pustaka sungguhan.
const buatKlien = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });

const pasangKueri = async (qc, queryKey, queryFn, opsi = {}) => {
  const pengamat = new QueryObserver(qc, { queryKey, queryFn, ...opsi });
  const lepas = pengamat.subscribe(() => {});
  if (opsi.enabled !== false) {
    await qc.getQueryCache().find({ queryKey, exact: true })?.promise?.catch(() => {});
    await new Promise((r) => setTimeout(r, 0));
  }
  return lepas;
};

const denganLuring = async (fn) => {
  onlineManager.setOnline(false);
  try {
    return await fn();
  } finally {
    onlineManager.setOnline(true);
  }
};

describe('muatUlangKueriAktif dengan klien TanStack asli (M-2, L-f)', () => {
  it('daring: memuat ulang kueri aktif sungguhan dan data bertambah', async () => {
    const qc = buatKlien();
    let panggilan = 0;
    const lepas = await pasangKueri(qc, ['lad', 'kelas'], async () => ++panggilan);
    assert.equal(panggilan, 1);
    await muatUlangKueriAktif(qc, [['lad', 'kelas']]);
    assert.equal(panggilan, 2);
    assert.equal(qc.getQueryData(['lad', 'kelas']), 2);
    lepas();
  });

  it('luring menurut onlineManager: ditolak dengan pesan luring tanpa satu pun permintaan', async () => {
    const qc = buatKlien();
    let panggilan = 0;
    const lepas = await pasangKueri(qc, ['lad', 'kelas'], async () => ++panggilan);
    await denganLuring(async () => {
      await assert.rejects(
        () => muatUlangKueriAktif(qc, [['lad', 'kelas']]),
        (err) => pesanGalatMuatUlang(err) === PESAN_MUAT_ULANG.luring
      );
      // Ditolak sebelum refetch: tidak ada kueri yang dijeda lalu terkirim sendiri saat daring.
      assert.equal(qc.getQueryState(['lad', 'kelas']).fetchStatus, 'idle');
    });
    assert.equal(panggilan, 1);
    lepas();
  });

  it('refetch yang dijeda (TanStack menyelesaikannya tanpa galat) tetap ditolak', async () => {
    const qc = buatKlien();
    let panggilan = 0;
    const lepas = await pasangKueri(qc, ['guru-perangkat-saya'], async () => ++panggilan);
    await denganLuring(async () => {
      // Pemeriksaan awal dilewati agar jalur sesudah refetch yang diuji.
      await assert.rejects(
        () => muatUlangKueriAktif(qc, [['guru-perangkat-saya']], { sedangDaring: () => true }),
        (err) => pesanGalatMuatUlang(err) === PESAN_MUAT_ULANG.luring
      );
      assert.equal(qc.getQueryState(['guru-perangkat-saya']).fetchStatus, 'paused');
    });
    lepas();
  });

  it('galat server: ditolak dengan teks Indonesia tetap, bukan pesan axios mentah', async () => {
    const qc = buatKlien();
    let gagal = false;
    const lepas = await pasangKueri(qc, ['lad', 'kelas'], async () => {
      if (gagal) throw new Error('Request failed with status code 500');
      return 1;
    });
    gagal = true;
    await assert.rejects(
      () => muatUlangKueriAktif(qc, [['lad', 'kelas']]),
      (err) => pesanGalatMuatUlang(err) === PESAN_MUAT_ULANG.gagal && !/Request failed/.test(pesanGalatMuatUlang(err))
    );
    lepas();
  });

  it('tanpa kueri aktif (atau hanya kueri nonaktif): ditolak karena tidak ada yang dimuat ulang', async () => {
    const qc = buatKlien();
    await assert.rejects(
      () => muatUlangKueriAktif(qc, [['lad', 'kelas']]),
      (err) => pesanGalatMuatUlang(err) === PESAN_MUAT_ULANG.tanpaDaftarAktif
    );
    const lepas = await pasangKueri(qc, ['lad', 'kelas'], async () => 1, { enabled: false });
    await assert.rejects(
      () => muatUlangKueriAktif(qc, [['lad', 'kelas']]),
      (err) => pesanGalatMuatUlang(err) === PESAN_MUAT_ULANG.tanpaDaftarAktif
    );
    lepas();
  });

  it('beberapa kunci: cukup satu aktif, tetapi setiap kueri aktif wajib diperbarui', async () => {
    const qc = buatKlien();
    let n = 0;
    const lepas = await pasangKueri(qc, ['perangkat-ajar-riwayat'], async () => ++n);
    await muatUlangKueriAktif(qc, [['guru-perangkat-saya'], ['perangkat-ajar-riwayat']]);
    assert.equal(n, 2);
    lepas();
  });

  it('muatUlangDaftarLayar layar dengan daftar aktif memakai jalur yang sama (luring ditolak)', async () => {
    const qc = buatKlien();
    const lepas = await pasangKueri(qc, ['lad', 'kelas'], async () => 1);
    await muatUlangDaftarLayar(qc, 'imporBlankoLad');
    await denganLuring(async () => {
      await assert.rejects(() => muatUlangDaftarLayar(qc, 'imporBlankoLad'));
    });
    lepas();
  });

  it('muatUlangDaftarLayar layar tanpa daftar aktif dengan kunci tambahan memuat ulang kunci tambahan saja', async () => {
    const qc = buatKlien();
    let n = 0;
    const lepas = await pasangKueri(qc, ['PrestasiSiswa', 'p1'], async () => ++n);
    await muatUlangDaftarLayar(qc, 'prestasiSiswa', [['PrestasiSiswa', 'p1']]);
    assert.equal(n, 2);
    lepas();
  });
});

describe('pesanGalatMuatUlang (L-f)', () => {
  it('hanya menampilkan pesan yang ditandai untuk pengguna', () => {
    assert.equal(pesanGalatMuatUlang(buatGalatMuatUlang('Pesan khusus')), 'Pesan khusus');
    assert.equal(pesanGalatMuatUlang(new Error('Request failed with status code 500')), PESAN_MUAT_ULANG.gagal);
    assert.equal(pesanGalatMuatUlang(new Error('Network Error')), PESAN_MUAT_ULANG.gagal);
    assert.equal(pesanGalatMuatUlang(undefined), PESAN_MUAT_ULANG.gagal);
    assert.equal(pesanGalatMuatUlang({ pesanPengguna: '  ' }), PESAN_MUAT_ULANG.gagal);
  });

  it('teks tetap berbahasa Indonesia tanpa kata ganti orang kedua', () => {
    for (const pesan of Object.values(PESAN_MUAT_ULANG)) {
      assert.doesNotMatch(pesan, /\bAnda\b|Request failed|Network Error/);
    }
  });
});
