// Sambungan data presensi dengan QueryClient dan pengamat TanStack NYATA, klien HTTP tiruan. Setiap uji punya
// kontrol positif: pengamat yang sama diberi masukan yang seharusnya memicu pemanggilan, dan pemanggilan itu terlihat.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  kunciHariIni, kunciJamKerja, kunciPengaturan, kunciRekap, kunciRiwayatPegawai, kunciRiwayatSaya,
} from './apiPresensiPegawai.js';
import {
  opsiHariIni, opsiJamKerja, opsiPengaturan, opsiRekap, opsiRiwayatPegawai, opsiRiwayatSaya,
} from './kueriPresensi.js';
import { buatPenjagaKirim, presensiMasuk, presensiPulang, terapkanHasilPresensi } from './alurPresensi.js';

const hariIni = (ekstra = {}) => ({ tanggal: '2026-12-12', zona: 'Asia/Jakarta', keadaan: 'BISA_MASUK', status: null, tanda: [], ...ekstra });
const rekap = (n) => ({
  tanggal: '2026-12-12', zona: 'Asia/Jakarta', ringkasan: { total: n },
  daftar: Array.from({ length: n }, (_, i) => ({ pegawai_id: i + 1, nama: `Pegawai ${i + 1}`, kategori: 'Guru', status: 'HADIR' })),
});

function klienTiruan(jawab) {
  const catatan = [];
  const buat = (metode) => async (url, ...sisa) => {
    catatan.push({ metode, url, sisa });
    const nilai = jawab(metode, url, ...sisa);
    if (nilai instanceof Error) throw nilai;
    return { status: 200, data: { data: nilai } };
  };
  return { catatan, get: buat('get'), post: buat('post'), put: buat('put'), delete: buat('delete') };
}
const klienBawaan = () => klienTiruan((metode, url) => {
  if (url.endsWith('/hari-ini') || url.endsWith('/masuk') || url.endsWith('/pulang')) return hariIni();
  if (url.endsWith('/riwayat')) return { bulan: '2026-12', zona: 'Asia/Jakarta', daftar: [], catatan: 'x' };
  if (url.endsWith('/kehadiran-pegawai')) return rekap(40);
  if (url.endsWith('/jam-kerja')) return [];
  return {};
});
const dibuat = [];
// Pewaktu pembuangan cache (gcTime) menahan proses uji; semua klien dikosongkan di akhir.
const klienKueri = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  dibuat.push(qc);
  return qc;
};
after(() => dibuat.forEach((qc) => qc.clear()));
// Pengamat nyata: berlangganan, menunggu hasil, lalu berhenti. Cache segar langsung terpakai tanpa panggilan.
const muat = (qc, opsi) => new Promise((selesai, gagal) => {
  const pengamat = new QueryObserver(qc, opsi);
  let lepas = () => {};
  const tuntas = (hasil) => {
    if (hasil.isFetching || !(hasil.isSuccess || hasil.isError)) return false;
    lepas();
    if (hasil.isError) gagal(hasil.error); else selesai(hasil.data);
    return true;
  };
  const sudah = pengamat.getCurrentResult();
  lepas = pengamat.subscribe((hasil) => { tuntas(hasil); });
  if (!sudah.isFetching && (sudah.isSuccess || sudah.isError)) tuntas(sudah);
});

describe('kunci kueri memuat pengguna dan semua parameter', () => {
  it('tiap kunci berbeda bila pengguna atau parameter berbeda', () => {
    const kunci = [
      kunciHariIni(1), kunciHariIni(2),
      kunciRiwayatSaya(1, '2026-12'), kunciRiwayatSaya(1, '2026-11'), kunciRiwayatSaya(2, '2026-12'),
      kunciRekap(1, '2026-12-12'), kunciRekap(1, '2026-12-11'), kunciRekap(2, '2026-12-12'),
      kunciRiwayatPegawai(1, 7, '2026-11-12', '2026-12-12'), kunciRiwayatPegawai(1, 8, '2026-11-12', '2026-12-12'),
      kunciRiwayatPegawai(1, 7, '2026-11-13', '2026-12-12'), kunciRiwayatPegawai(1, 7, '2026-11-12', '2026-12-11'),
      kunciRiwayatPegawai(2, 7, '2026-11-12', '2026-12-12'),
      kunciPengaturan(1), kunciPengaturan(2), kunciJamKerja(1), kunciJamKerja(2),
    ].map((k) => JSON.stringify(k));
    assert.equal(new Set(kunci).size, kunci.length);
    for (const k of [kunciHariIni(5), kunciRiwayatSaya(5, 'b'), kunciRekap(5, 't'), kunciRiwayatPegawai(5, 1, 'd', 's'), kunciPengaturan(5), kunciJamKerja(5)]) {
      assert.ok(k.includes(5), JSON.stringify(k));
    }
  });

  it('tidak ada dua fungsi pengambil berbeda yang berbagi kunci (lintas semua opsi)', () => {
    const klien = klienBawaan();
    const semua = [
      opsiHariIni(klien, 1), opsiRiwayatSaya(klien, 1, '2026-12'), opsiRekap(klien, 1, '2026-12-12'),
      opsiRiwayatPegawai(klien, 1, { pegawaiId: 7, dari: '2026-11-12', sampai: '2026-12-12' }), opsiPengaturan(klien, 1), opsiJamKerja(klien, 1),
    ];
    const kunci = semua.map((o) => JSON.stringify(o.queryKey));
    assert.equal(new Set(kunci).size, kunci.length);
    for (const o of semua) assert.equal(Object.hasOwn(o, 'refetchInterval'), false);
  });

  it('data pengguna lain tidak terbaca: dua pengguna, dua pemanggilan; satu pengguna, satu pemanggilan', async () => {
    const klien = klienBawaan();
    const qc = klienKueri();
    await muat(qc, opsiHariIni(klien, 1));
    await muat(qc, opsiHariIni(klien, 1));
    assert.equal(klien.catatan.length, 1, 'pengguna sama memakai cache segar');
    await muat(qc, opsiHariIni(klien, 2));
    assert.equal(klien.catatan.length, 2, 'kontrol positif: pengguna lain memanggil server sendiri');
  });
});

describe('tanpa N+1', () => {
  it('rekap 40 pegawai = satu panggilan; riwayat pegawai hanya saat dibuka untuk satu pegawai', async () => {
    const klien = klienBawaan();
    const qc = klienKueri();
    const data = await muat(qc, opsiRekap(klien, 1, '2026-12-12'));
    assert.equal(data.daftar.length, 40);
    assert.equal(klien.catatan.length, 1);
    assert.equal(klien.catatan.filter((c) => c.url.includes('/riwayat')).length, 0);
    await muat(qc, opsiRiwayatPegawai(klien, 1, { pegawaiId: 7, dari: '2026-11-12', sampai: '2026-12-12' }));
    assert.equal(klien.catatan.length, 2);
    assert.deepEqual(klien.catatan[1].sisa[0].params, { pegawai_id: 7, dari: '2026-11-12', sampai: '2026-12-12' });
  });

  it('ganti bulan memakai cache: satu panggilan per bulan', async () => {
    const klien = klienBawaan();
    const qc = klienKueri();
    await muat(qc, opsiRiwayatSaya(klien, 1, '2026-12'));
    await muat(qc, opsiRiwayatSaya(klien, 1, '2026-11'));
    await muat(qc, opsiRiwayatSaya(klien, 1, '2026-12'));
    await muat(qc, opsiRiwayatSaya(klien, 1, '2026-11'));
    assert.equal(klien.catatan.length, 2);
  });

  it('dua pengamat berkunci sama berbagi satu panggilan', async () => {
    const klien = klienBawaan();
    const qc = klienKueri();
    const [a, b] = [new QueryObserver(qc, opsiHariIni(klien, 1)), new QueryObserver(qc, opsiHariIni(klien, 1))];
    const dilepas = [a.subscribe(() => {}), b.subscribe(() => {})];
    try {
      await new Promise((r) => { setTimeout(r, 20); });
      assert.equal(klien.catatan.length, 1);
    } finally {
      dilepas.forEach((l) => l());
    }
  });
});

describe('sesudah Masuk atau Pulang', () => {
  it('hasil dipasang dari jawaban tanpa memanggil hari-ini lagi; hanya riwayat bulan itu ditandai usang', async () => {
    const klien = klienBawaan();
    const qc = klienKueri();
    await muat(qc, opsiHariIni(klien, 1));
    await muat(qc, opsiRiwayatSaya(klien, 1, '2026-12'));
    await muat(qc, opsiRiwayatSaya(klien, 1, '2026-11'));
    const sebelum = klien.catatan.length;
    terapkanHasilPresensi(qc, 1, hariIni({ keadaan: 'SUDAH_MASUK', status: 'HADIR', masuk_at: '2026-12-12T00:05:00Z' }));
    assert.equal(qc.getQueryData(kunciHariIni(1)).keadaan, 'SUDAH_MASUK');
    assert.equal(qc.getQueryState(kunciRiwayatSaya(1, '2026-12')).isInvalidated, true);
    assert.equal(qc.getQueryState(kunciRiwayatSaya(1, '2026-11')).isInvalidated, false, 'bulan lain tidak disentuh');
    assert.equal(klien.catatan.length, sebelum, 'tanpa permintaan tambahan');
  });

  it('riwayat bulan itu dimuat ulang bila sedang diamati (kontrol positif)', async () => {
    const klien = klienBawaan();
    const qc = klienKueri();
    const pengamat = new QueryObserver(qc, opsiRiwayatSaya(klien, 1, '2026-12'));
    const lepas = pengamat.subscribe(() => {});
    try {
      await new Promise((r) => { setTimeout(r, 20); });
      assert.equal(klien.catatan.length, 1);
      terapkanHasilPresensi(qc, 1, hariIni({ keadaan: 'SUDAH_MASUK' }));
      await new Promise((r) => { setTimeout(r, 20); });
      assert.equal(klien.catatan.length, 2);
    } finally {
      lepas();
    }
  });
});

describe('alur Masuk', () => {
  const geoBerhasil = (coords) => ({ getCurrentPosition: (ok) => ok({ coords }) });
  const geoGagal = (code) => ({ getCurrentPosition: (_, gagal) => gagal({ code }) });

  it('lokasi berhasil: tiga angka terkirim, tanpa keterangan tanpa lokasi', async () => {
    const klien = klienBawaan();
    const { alasanTanpaLokasi } = await presensiMasuk({ klien, geo: geoBerhasil({ latitude: -6.2, longitude: 106.8, accuracy: 9, altitude: 7 }) });
    assert.deepEqual(klien.catatan[0].sisa[0], { lintang: -6.2, bujur: 106.8, akurasi: 9 });
    assert.equal(klien.catatan[0].url, '/api/v1/presensi-pegawai/masuk');
    assert.equal(alasanTanpaLokasi, null);
  });

  it('ditolak, tidak tersedia, habis waktu, atau koordinat tidak sah: BADAN KOSONG tetap terkirim dengan alasannya', async () => {
    for (const [geo, alasan] of [
      [geoGagal(1), 'DITOLAK'], [geoGagal(2), 'TIDAK_TERSEDIA'], [geoGagal(3), 'HABIS_WAKTU'], [undefined, 'TIDAK_TERSEDIA'],
      [geoBerhasil({ latitude: 91, longitude: 0, accuracy: 5 }), 'TIDAK_TERSEDIA'],
    ]) {
      const klien = klienBawaan();
      const hasil = await presensiMasuk({ klien, geo });
      assert.deepEqual(klien.catatan[0].sisa[0], {}, alasan);
      assert.equal(klien.catatan[0].metode, 'post');
      assert.equal(hasil.alasanTanpaLokasi, alasan);
    }
  });

  it('koordinat tidak tertinggal di cache kueri sesudah presensi', async () => {
    const klien = klienBawaan();
    const qc = klienKueri();
    const { data } = await presensiMasuk({ klien, geo: geoBerhasil({ latitude: -6.123456, longitude: 106.654321, accuracy: 11 }) });
    terapkanHasilPresensi(qc, 1, data);
    const isiCache = JSON.stringify(qc.getQueryCache().getAll().map((q) => q.state.data));
    assert.doesNotMatch(isiCache, /6\.123456|106\.654321/);
  });

  it('Pulang juga mengirim lintang, bujur, dan akurasi; tanpa lokasi badannya kosong dan alasannya dilaporkan', async () => {
    const klien = klienBawaan();
    const { alasanTanpaLokasi } = await presensiPulang({ klien, geo: geoBerhasil({ latitude: -6.2, longitude: 106.8, accuracy: 9 }) });
    assert.deepEqual(klien.catatan[0], {
      metode: 'post', url: '/api/v1/presensi-pegawai/pulang', sisa: [{ lintang: -6.2, bujur: 106.8, akurasi: 9 }],
    });
    assert.equal(alasanTanpaLokasi, null);
    const ditolak = klienBawaan();
    assert.equal((await presensiPulang({ klien: ditolak, geo: geoGagal(1) })).alasanTanpaLokasi, 'DITOLAK');
    assert.deepEqual(ditolak.catatan[0].sisa[0], {});
  });

  it('penolakan lokasi tidak diulang tanpa lokasi; alasan dan akurasi ikut galat tanpa koordinat', async () => {
    const tolak = (status, kode) => () => Object.assign(new Error('http'), { response: { status, data: { kode } } });
    for (const kode of ['LOKASI_WAJIB', 'LOKASI_TIDAK_AKURAT', 'DI_LUAR_AREA']) {
      for (const kirim of [presensiMasuk, presensiPulang]) {
        const klien = klienTiruan(tolak(409, kode));
        await assert.rejects(kirim({ klien, geo: geoBerhasil({ latitude: -6.2, longitude: 106.8, accuracy: 250 }) }), (g) => {
          assert.deepEqual(g.lokasi, { alasan: null, akurasi: 250 });
          return g.response.data.kode === kode;
        });
        assert.equal(klien.catatan.length, 1, `${kode}: hanya satu permintaan`);
      }
    }
  });

  it('server lama yang menolak badan di /pulang: dikirim sekali lagi tanpa badan', async () => {
    const klien = klienTiruan((metode, url, badan) => (Object.keys(badan ?? {}).length
      ? Object.assign(new Error('http'), { response: { status: 400, data: { kode: 'MASUKAN_TIDAK_SAH' } } })
      : { keadaan: 'SELESAI' }));
    const geo = geoBerhasil({ latitude: -6.2, longitude: 106.8, accuracy: 9 });
    const { data, alasanTanpaLokasi } = await presensiPulang({ klien, geo, hariIni: { keadaan: 'SUDAH_MASUK' } });
    assert.equal(data.keadaan, 'SELESAI');
    assert.equal(alasanTanpaLokasi, null);
    assert.deepEqual(klien.catatan.map((c) => Object.keys(c.sisa[0]).length), [3, 0]);
    const lain = klienTiruan(() => Object.assign(new Error('http'), { response: { status: 400, data: {} } }));
    await assert.rejects(presensiPulang({ klien: lain, geo, hariIni: { keadaan: 'SUDAH_MASUK' } }));
    assert.equal(lain.catatan.length, 1);
  });

  const geoBaik = geoBerhasil({ latitude: -6.2, longitude: 106.8, accuracy: 9 });
  const badanDitolak = () => Object.assign(new Error('http'), { response: { status: 400, data: { kode: 'MASUKAN_TIDAK_SAH' } } });

  it('server baru (hari-ini membawa boleh_pulang atau waktu_server), atau tidak diketahui: 400 tidak diulang', async () => {
    for (const hariIni of [{ boleh_pulang: true }, { waktu_server: '2026-12-16T08:00:00Z' }, { boleh_pulang: false }, undefined]) {
      const klien = klienTiruan(badanDitolak);
      await assert.rejects(presensiPulang({ klien, geo: geoBaik, hariIni }), (g) => g.response.status === 400);
      assert.equal(klien.catatan.length, 1, JSON.stringify(hariIni));
    }
  });

  it('sesi berganti sesudah percobaan pertama: tidak dikirim ulang', async () => {
    let sah = true;
    const klien = klienTiruan(() => { sah = false; return badanDitolak(); });
    await assert.rejects(presensiPulang({ klien, geo: geoBaik, hariIni: {}, masihSah: () => sah }), (g) => !g.response);
    assert.equal(klien.catatan.length, 1);
  });

  it('kirim ulang yang ditolak tidak membawa keterangan lokasi percobaan pertama', async () => {
    const klien = klienTiruan((metode, url, badan) => (Object.keys(badan ?? {}).length
      ? badanDitolak()
      : Object.assign(new Error('http'), { response: { status: 409, data: { kode: 'LOKASI_WAJIB' } } })));
    await assert.rejects(presensiPulang({ klien, geo: geoBaik, hariIni: {} }), (g) => {
      assert.deepEqual(g.lokasi, { alasan: null, akurasi: null });
      return g.response.data.kode === 'LOKASI_WAJIB';
    });
    assert.equal(klien.catatan.length, 2);
  });

  it('galat server dilempar apa adanya untuk dibaca layar', async () => {
    const klien = klienTiruan(() => Object.assign(new Error('http'), { response: { status: 409, data: { msg: 'Hari ini libur.', kode: 'LIBUR' } } }));
    await assert.rejects(presensiMasuk({ klien, geo: geoGagal(1) }), (g) => g.response.data.kode === 'LIBUR');
  });
});

describe('penjaga klik ganda', () => {
  it('klik kedua selama pekerjaan berjalan dilewati; sesudah selesai dapat dipakai lagi', async () => {
    const penjaga = buatPenjagaKirim();
    let panggilan = 0;
    let selesaikan;
    const pekerjaan = () => new Promise((r) => { panggilan += 1; selesaikan = r; });
    const pertama = penjaga.jalankan(pekerjaan);
    assert.equal(penjaga.sibuk, true);
    const kedua = await penjaga.jalankan(async () => { panggilan += 1; return 'kedua'; });
    assert.equal(kedua.dilewati, true);
    assert.equal(panggilan, 1);
    selesaikan('ok');
    assert.deepEqual(await pertama, { dilewati: false, hasil: 'ok' });
    assert.equal(penjaga.sibuk, false);
    const ketiga = penjaga.jalankan(async () => { panggilan += 1; return 'lagi'; });
    assert.equal((await ketiga).dilewati, false);
    assert.equal(panggilan, 2);
  });

  it('galat melepas penjaga', async () => {
    const penjaga = buatPenjagaKirim();
    await assert.rejects(penjaga.jalankan(async () => { throw new Error('x'); }));
    assert.equal(penjaga.sibuk, false);
  });
});
