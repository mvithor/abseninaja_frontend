// Penyegaran kehadiran kelas dari Abseninaja (operasional.MD 28.5 dan 28.12.8): kapan dipanggil, kapan dipanggil sekali
// lagi, kapan sinkron paksa dijalankan, dan galat yang tidak pernah menjadi lingkaran.
import test from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { bolehSegarkan, buatPenyegar } from './segarkan.js';
import { kunciSinkron, opsiSinkron, sinkronPaksa } from '../sinkron/sinkron.js';

const hasil = (ubah = {}) => ({
  dilewati: false, disegarkan_pada: '2027-01-04T08:00:00+07:00', pertemuan_dibuat: 0, disimpan: 0, dihapus: 0, murid_belum_tersalin: 0, ...ubah,
});
const lewati = (detik) => ({ dilewati: true, coba_lagi_detik: detik });
const galat = (status, kode, headers = {}, msg = 'pesan server') => Object.assign(new Error('x'), {
  isAxiosError: true, response: { status, headers, data: { msg, ...(kode ? { kode } : {}) } },
});
const putus = () => Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK' });

/** Penyegar dengan jawaban berurutan (jawaban terakhir berulang); mencatat panggilan. */
function pasang(jawaban, opsi = {}) {
  const c = {
    kirim: 0, jeda: [], muatUlang: 0, sinkron: 0, akses: 0, sesi: 1, dibuka: true,
  };
  const p = buatPenyegar({
    kirim: async () => {
      c.kirim += 1;
      const ini = jawaban[Math.min(c.kirim - 1, jawaban.length - 1)];
      await opsi.saatKirim?.(c);
      if (ini instanceof Error) throw ini;
      return ini;
    },
    sinkronPaksa: async () => { c.sinkron += 1; return opsi.sinkron ? opsi.sinkron(c) : { terhubung: true }; },
    muatUlang: () => { c.muatUlang += 1; },
    aksesBerubah: () => { c.akses += 1; },
    sesi: () => c.sesi,
    masihDibuka: () => c.dibuka,
    jeda: async (detik) => { c.jeda.push(detik); await opsi.saatJeda?.(c); },
  });
  return { p, c, catatan: () => p.keadaan().catatan?.teks ?? '' };
}

test('hanya kelas Abseninaja tersambung pada server yang menyatakan kehadiran', () => {
  const kelas = { jenis: 'NYATA', sumber: 'ABSENIN', sambungan: { lepas_pada: null } };
  assert.equal(bolehSegarkan(kelas, ['sinkron', 'kehadiran']), true);
  assert.equal(bolehSegarkan(kelas, ['sinkron']), false);
  assert.equal(bolehSegarkan(kelas, undefined), false, 'backend lama');
  assert.equal(bolehSegarkan({ ...kelas, sumber: 'LAD' }, ['kehadiran']), false);
  assert.equal(bolehSegarkan({ ...kelas, jenis: 'KASUS' }, ['kehadiran']), false);
  assert.equal(bolehSegarkan({ ...kelas, sambungan: { lepas_pada: '2027-01-10T06:00:00+07:00' } }, ['kehadiran']), false);
  assert.equal(bolehSegarkan(undefined, ['kehadiran']), false);
});

test('tanpa perubahan: satu panggilan, tidak memuat ulang, waktu penyegaran dicatat', async () => {
  const { p, c } = pasang([hasil()]);
  await p.jalankan();
  assert.equal(c.kirim, 1);
  assert.equal(c.muatUlang, 0);
  assert.equal(c.sinkron, 0);
  assert.deepEqual(p.keadaan(), { memuat: false, catatan: null, disegarkanPada: '2027-01-04T08:00:00+07:00', henti: false });
});

test('ada yang disalin atau dihapus: data kelas dimuat ulang', async () => {
  for (const ubah of [{ disimpan: 3 }, { dihapus: 1 }, { pertemuan_dibuat: 1 }]) {
    const { p, c } = pasang([hasil(ubah)]);
    await p.jalankan();
    assert.equal(c.muatUlang, 1, JSON.stringify(ubah));
  }
});

test('panggilan yang bertumpuk menjadi satu permintaan', async () => {
  let lepas;
  const { p, c } = pasang([hasil()], { saatKirim: () => new Promise((s) => { lepas = s; }) });
  const satu = p.jalankan();
  assert.equal(p.keadaan().memuat, true);
  p.jalankan();
  p.jalankan();
  lepas();
  await satu;
  assert.equal(c.kirim, 1);
  assert.equal(p.keadaan().memuat, false);
});

test('dilewati: dipanggil sekali lagi sesudah coba_lagi_detik, lalu data dimuat ulang', async () => {
  const { p, c } = pasang([lewati(9), hasil()]);
  await p.jalankan();
  assert.equal(c.kirim, 2);
  assert.deepEqual(c.jeda, [9]);
  assert.equal(c.muatUlang, 1, 'penyegaran lain mungkin sudah menyalin');
});

test('dilewati terus: berhenti sesudah panggilan kedua', async () => {
  const { p, c, catatan } = pasang([lewati(9)]);
  await p.jalankan();
  assert.equal(c.kirim, 2);
  assert.deepEqual(c.jeda, [9]);
  assert.equal(c.muatUlang, 1);
  assert.match(catatan(), /baru saja diperbarui.*Perbarui kehadiran/);
});

test('coba_lagi_detik yang tidak wajar dibatasi', async () => {
  const kecil = pasang([lewati(0), hasil()]);
  await kecil.p.jalankan();
  const besar = pasang([lewati(9999), hasil()]);
  await besar.p.jalankan();
  const kosong = pasang([lewati(undefined), hasil()]);
  await kosong.p.jalankan();
  assert.deepEqual([kecil.c.jeda, besar.c.jeda, kosong.c.jeda], [[1], [60], [15]]);
});

test('ganti akun atau pindah kelas selagi menunggu: tidak dikirim lagi dan tidak menyentuh apa pun', async () => {
  for (const ganti of [(c) => { c.sesi += 1; }, (c) => { c.dibuka = false; }]) {
    const { p, c } = pasang([lewati(5), hasil({ disimpan: 2 })], { saatJeda: ganti });
    await p.jalankan();
    assert.equal(c.kirim, 1);
    assert.equal(c.muatUlang, 0);
    assert.equal(p.keadaan().memuat, false);
  }
});

test('jawaban atau galat yang terlambat sesudah ganti akun atau pindah kelas diabaikan', async () => {
  for (const jawab of [hasil({ disimpan: 2, murid_belum_tersalin: 3 }), galat(409, 'KELAS_LEPAS'), galat(403), putus()]) {
    for (const ganti of [(c) => { c.sesi += 1; }, (c) => { c.dibuka = false; }]) {
      const { p, c } = pasang([jawab], { saatKirim: ganti });
      await p.jalankan();
      assert.deepEqual([c.muatUlang, c.sinkron, c.akses], [0, 0, 0]);
      assert.deepEqual(p.keadaan(), { memuat: false, catatan: null, disegarkanPada: null, henti: false });
    }
  }
});

test('kembali ke kelas yang sama: penyegar masih dapat dipakai', async () => {
  const { p, c } = pasang([hasil()], { saatKirim: (x) => { x.dibuka = x.kirim > 1; } });
  await p.jalankan();
  c.dibuka = true;
  await p.jalankan();
  assert.equal(c.kirim, 2);
  assert.equal(p.keadaan().disegarkanPada, '2027-01-04T08:00:00+07:00');
});

test('murid belum tersalin: sinkron paksa sekali saja, juga pada penyegaran berikutnya', async () => {
  const { p, c, catatan } = pasang([hasil({ murid_belum_tersalin: 2 })]);
  await p.jalankan();
  assert.equal(c.sinkron, 1);
  assert.match(catatan(), /2 murid.*belum tersalin.*sudah diperbarui dari Abseninaja/);
  await p.jalankan();
  await p.jalankan();
  assert.equal(c.sinkron, 1);
  assert.equal(c.kirim, 3, 'tanpa panggilan tambahan sesudah sinkron');
  assert.match(catatan(), /Perbarui dari Abseninaja/);
});

test('sinkron paksa yang gagal diberitahukan tanpa diulang', async () => {
  const { p, c, catatan } = pasang([hasil({ murid_belum_tersalin: 1 })], { sinkron: () => Promise.reject(putus()) });
  await p.jalankan();
  assert.equal(c.sinkron, 1);
  assert.match(catatan(), /Pembaruan dari Abseninaja gagal/);
});

test('sinkron lain yang sedang berjalan tidak menghabiskan jatah sinkron paksa', async () => {
  const { p, c } = pasang([hasil({ murid_belum_tersalin: 1 })], { sinkron: (x) => (x.sinkron === 1 ? { berjalan: true } : { terhubung: true }) });
  await p.jalankan();
  await p.jalankan();
  await p.jalankan();
  assert.equal(c.sinkron, 2);
});

test('peringatan server ditampilkan', async () => {
  const { p, catatan } = pasang([hasil({ peringatan: [{ kode: 'ISI_MELEBIHI_BATAS', pesan: 'Pertemuan melebihi batas', jumlah: 4 }] })]);
  await p.jalankan();
  assert.match(catatan(), /Pertemuan melebihi batas \(4\)/);
});

test('KELAS_LEPAS: data dimuat ulang dan sinkron paksa dijalankan sekali', async () => {
  const { p, c, catatan } = pasang([galat(409, 'KELAS_LEPAS')]);
  await p.jalankan();
  assert.deepEqual([c.kirim, c.sinkron, c.muatUlang], [1, 1, 1]);
  assert.match(catatan(), /pesan server/);
  await p.jalankan();
  assert.equal(c.sinkron, 1);
});

test('galat tetap menghentikan penyegaran kelas ini: tidak dipanggil lagi saat fokus', async () => {
  const kasus = [
    [galat(409, 'SEMESTER_TIDAK_AKTIF'), /semester.*aktif/i, 0],
    [galat(409, 'KELAS_MANUAL'), /pesan server/, 0],
    [galat(409, undefined, {}, 'Kelas kasus tidak dapat diubah'), /Kelas kasus tidak dapat diubah/, 0],
    [galat(422, 'ISIAN_TIDAK_SAH'), /pesan server/, 0],
    [galat(404, 'TIDAK_DITEMUKAN'), /belum tersedia di server ini/, 0],
    [galat(403, undefined, {}, 'Akses ditolak'), /Akses ditolak/, 1],
  ];
  for (const [e, pola, akses] of kasus) {
    const { p, c, catatan } = pasang([e]);
    await p.jalankan();
    await p.jalankan();
    assert.equal(c.kirim, 1, String(pola));
    assert.equal(c.sinkron, 0);
    assert.equal(c.akses, akses);
    assert.equal(p.keadaan().henti, true);
    assert.match(catatan(), pola);
  }
});

test('SINKRON_BERJALAN: menunggu Retry-After lalu memuat ulang, tanpa mengirim ulang', async () => {
  const { p, c, catatan } = pasang([galat(409, 'SINKRON_BERJALAN', { 'retry-after': '10' })]);
  await p.jalankan();
  assert.equal(c.kirim, 1);
  assert.deepEqual(c.jeda, [10]);
  assert.equal(c.muatUlang, 1);
  assert.equal(p.keadaan().henti, false);
  assert.match(catatan(), /sedang berjalan/);
});

test('antrean penuh, 5xx, dan putus jaringan: ditampilkan sekali; percobaan berikutnya hanya saat dipicu lagi', async () => {
  for (const [e, pola, muat] of [[galat(429, 'TERLALU_BANYAK_PERMINTAAN'), /Server sedang sibuk/, 0],
    [galat(500, undefined, {}, 'Internal Server Error'), /Server belum dapat memprosesnya/, 1], [putus(), /Tidak dapat terhubung/, 1]]) {
    const { p, c, catatan } = pasang([e, hasil()]);
    await p.jalankan();
    assert.equal(c.kirim, 1);
    assert.equal(c.muatUlang, muat);
    assert.match(catatan(), pola);
    await p.jalankan();
    assert.equal(c.kirim, 2);
    assert.equal(p.keadaan().catatan, null, 'keberhasilan menghapus pesan lama');
  }
});

test('jawaban 200 yang bukan bentuk kontrak tidak dianggap berhasil', async () => {
  const { p, c, catatan } = pasang(['<!doctype html>']);
  await p.jalankan();
  assert.equal(c.kirim, 1);
  assert.equal(p.keadaan().disegarkanPada, null);
  assert.match(catatan(), /tidak dikenali/);
});

test('pendengar diberi tahu dan dapat berhenti berlangganan', async () => {
  const { p } = pasang([hasil()]);
  let kali = 0;
  const berhenti = p.langgan(() => { kali += 1; });
  await p.jalankan();
  assert.ok(kali >= 2);
  berhenti();
  const sebelum = kali;
  await p.jalankan();
  assert.equal(kali, sebelum);
});

// ---------------------------------------------------------------- tab ditinggalkan dan pemicu otomatis

/** Penyegar dengan jeda sungguhan (dapat dibatalkan) dan jam tiruan. */
function pasangJam(jawaban) {
  const c = { kirim: 0, muatUlang: 0, kini: 1_000_000 };
  const p = buatPenyegar({
    kirim: async () => {
      c.kirim += 1;
      const ini = jawaban[Math.min(c.kirim - 1, jawaban.length - 1)];
      if (ini instanceof Error) throw ini;
      return ini;
    },
    sinkronPaksa: async () => ({ terhubung: true }),
    muatUlang: () => { c.muatUlang += 1; },
    sesi: () => 1,
    sekarang: () => c.kini,
  });
  return { p, c };
}
const sebentar = () => new Promise((s) => { setTimeout(s, 0); });
/** Jeda yang tidak dibatalkan akan menunggu 15 detik; uji gagal jauh sebelum itu. */
const harusSelesai = (janji) => Promise.race([
  janji.then(() => 'selesai'),
  new Promise((s) => { setTimeout(s, 500, 'masih menunggu').unref(); }),
]);

for (const [nama, jawab] of [['dilewati', lewati(15)], ['SINKRON_BERJALAN', galat(409, 'SINKRON_BERJALAN', { 'retry-after': '15' })]]) {
  test(`${nama}: tab ditinggalkan selagi menunggu membatalkan jeda, panggilan kedua, dan muat ulang`, async () => {
    const { p, c } = pasangJam([jawab, hasil()]);
    const janji = p.jalankan();
    await sebentar();
    p.tinggalkan();
    assert.equal(await harusSelesai(janji), 'selesai');
    assert.deepEqual([c.kirim, c.muatUlang], [1, 0]);
    assert.deepEqual([p.keadaan().memuat, p.keadaan().catatan], [false, null]);
    // Kembali: pemicu otomatis tidak ditahan jeda minimal, dan data yang belum sempat dimuat ulang dimuat sekarang.
    await p.jalankan({ otomatis: true });
    assert.deepEqual([c.kirim, c.muatUlang], [2, 1]);
  });
}

test('tab ditinggalkan selagi permintaan terkirim: jawaban dilewati tidak ditunggu dan tidak dikirim lagi', async () => {
  let lepas;
  const { p, c } = pasang([lewati(9), hasil()], { saatKirim: () => new Promise((s) => { lepas = s; }) });
  const janji = p.jalankan();
  p.tinggalkan();
  lepas();
  await janji;
  assert.deepEqual([c.kirim, c.jeda, c.muatUlang], [1, [], 0]);
});

test('kembali sebelum jawaban tiba: putaran diteruskan seperti biasa', async () => {
  const tunda = [];
  const { p, c } = pasang([lewati(9), hasil()], { saatKirim: () => new Promise((s) => { tunda.push(s); }) });
  const janji = p.jalankan();
  p.tinggalkan();
  p.jalankan({ otomatis: true });
  tunda[0]();
  await sebentar();
  tunda[1]();
  await janji;
  assert.deepEqual([c.kirim, c.jeda, c.muatUlang], [2, [9], 1]);
});

test('pemicu otomatis ditahan 10 detik sesudah putaran sebelumnya; tombol dan tab yang dibuka tidak', async () => {
  const { p, c } = pasangJam([hasil()]);
  await p.jalankan({ otomatis: true });
  assert.equal(c.kirim, 1, 'putaran pertama tidak ditahan');
  c.kini += 9_999;
  await p.jalankan({ otomatis: true });
  assert.equal(c.kirim, 1);
  assert.equal(p.keadaan().memuat, false);
  c.kini += 1;
  await p.jalankan({ otomatis: true });
  assert.equal(c.kirim, 2);
  await p.jalankan();
  assert.equal(c.kirim, 3);
});

test('jeda 10 detik juga berlaku sesudah putaran yang gagal, dihitung dari selesainya', async () => {
  const { p, c } = pasangJam([putus(), hasil()]);
  await p.jalankan();
  await p.jalankan({ otomatis: true });
  assert.equal(c.kirim, 1);
  c.kini += 10_000;
  await p.jalankan({ otomatis: true });
  assert.equal(c.kirim, 2);
});

// ---------------------------------------------------------------- sinkron paksa memakai kueri sinkron yang sama

function alatSinkron(kirim) {
  return {
    qc: new QueryClient(), userId: 7, kirim, sesi: () => 1,
  };
}

test('sinkron paksa mengirim paksa true', async () => {
  const kiriman = [];
  const alat = alatSinkron(async (paksa) => { kiriman.push(paksa); return { terhubung: true, dilewati: false }; });
  await sinkronPaksa(alat);
  assert.deepEqual(kiriman, [true]);
  alat.qc.clear();
});

test('sinkron biasa yang sedang berjalan ditunggu dulu, lalu paksaannya tetap dikirim', async () => {
  const kiriman = [];
  const tunda = [];
  const alat = alatSinkron((paksa) => {
    kiriman.push(paksa);
    return new Promise((s) => { tunda.push(() => s({ terhubung: true, dilewati: !paksa })); });
  });
  const pengamat = new QueryObserver(alat.qc, opsiSinkron(alat));
  const berhenti = pengamat.subscribe(() => {});
  const janji = sinkronPaksa(alat);
  await new Promise((s) => { setTimeout(s, 0); });
  assert.deepEqual(kiriman, [false]);
  tunda[0]();
  await new Promise((s) => { setTimeout(s, 0); });
  assert.deepEqual(kiriman, [false, true]);
  tunda[1]();
  assert.equal((await janji).dilewati, false);
  assert.equal(alat.qc.getQueryData(kunciSinkron(7)).dilewati, false);
  berhenti();
  alat.qc.clear();
});

test('akun keluar atau berganti selagi sinkron pertama ditunggu: sinkron paksa tidak dikirim dan cache tidak ditulis', async () => {
  for (const jawabanPertama of ['berhasil', 'gagal']) {
    const kiriman = [];
    const tunda = [];
    let sesi = 1;
    const alat = {
      ...alatSinkron((paksa) => {
        kiriman.push(paksa);
        return new Promise((selesai, tolak) => {
          tunda.push(() => (jawabanPertama === 'gagal' && !paksa ? tolak(putus()) : selesai({ terhubung: true, dilewati: false })));
        });
      }),
      sesi: () => sesi,
    };
    const pertama = alat.qc.fetchQuery(opsiSinkron(alat)).catch(() => {});
    const janji = sinkronPaksa(alat);
    await new Promise((s) => { setTimeout(s, 0); });
    // Keluar: cache dikosongkan dan nomor sesi naik (useLogout).
    alat.qc.clear();
    sesi += 1;
    tunda[0]();
    await new Promise((s) => { setTimeout(s, 0); });
    tunda[1]?.();
    assert.equal(await janji, null, jawabanPertama);
    await pertama;
    assert.deepEqual(kiriman, [false], jawabanPertama);
    assert.equal(alat.qc.getQueryData(kunciSinkron(7)), undefined, jawabanPertama);
    assert.equal(alat.qc.getQueryCache().getAll().length, 0, jawabanPertama);
    alat.qc.clear();
  }
});
