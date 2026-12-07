// Galat unduhan: badan JSON di dalam Blob, jeda Retry-After, dan pesan yang menetap.
import { before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  daftar, galatHttp, muatArsip, pasang, pasangDokumenTiruan, pdf, tunggu,
} from './ujiArsip.js';
import { renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
let terunduh;
before(async () => { m = await muatArsip(); });
beforeEach(() => {
  terunduh = pasangDokumenTiruan();
  m.sesi.penyimpanKunciHasilTidakPasti.bersihkan();
});

const blobJson = (status, badan, headers) => galatHttp(status, new Blob([JSON.stringify(badan)]), headers);

async function unduhGagal(galat) {
  const h = pasang(m, (url, _cfg, ke) => {
    if (url.endsWith('/rekap')) return { data: daftar() };
    return ke === 2 ? galat : pdf();
  });
  await tunggu();
  h.tombolUnduh()[0].props.onClick();
  await tunggu();
  return h;
}

const pesanTampil = (h) => h.semua('AlertOtomatis').map((a) => a.props.children);

describe('pesan galat unduhan', () => {
  const kasus = [
    ['404 TIDAK_DITEMUKAN', blobJson(404, { message: 'Rekap tidak ditemukan.', kode: 'TIDAK_DITEMUKAN' }),
      /Rekap tidak ditemukan\. Penugasan mungkin sudah berubah/],
    ['404 data kosong', blobJson(404, { message: 'Tidak ada jurnal pada rentang ini.' }),
      /: Tidak ada jurnal pada rentang ini\.$/],
    ['400 jurnal terlalu panjang', blobJson(400, { message: 'Jurnal melebihi 700 baris.' }), /Jurnal melebihi 700 baris\./],
    ['403', blobJson(403, { msg: 'Pegawai tidak aktif.' }), /Pegawai tidak aktif\./],
    ['500 teks bawaan', blobJson(500, { msg: 'Internal Server Error' }), /Berkas gagal diunduh\. Coba lagi\./],
    ['503 tanpa ARSIP_SIBUK tidak menjeda', blobJson(503, { message: 'Layanan sedang dipelihara.' }, { 'retry-after': '30' }),
      /: Layanan sedang dipelihara\.$/],
    ['jaringan', new Error('Network Error'), /Gagal terhubung ke server/],
    ['batas waktu', Object.assign(new Error('timeout'), { code: 'ECONNABORTED' }), /melebihi batas waktu/],
  ];

  for (const [nama, galat, pola] of kasus) {
    it(`${nama}: pesan menetap menyebut rekapnya dan tombol lain aktif lagi`, async () => {
      const h = await unduhGagal(galat);
      const [alert] = h.semua('AlertOtomatis');
      assert.equal(alert.props.durasi, 0);
      assert.equal(alert.props.severity, 'error');
      assert.match(alert.props.children, /^Jurnal Matematika kelas XI-1 \(Ganjil\): /);
      assert.match(alert.props.children, pola);
      assert.equal(h.tombolUnduh()[1].props.disabled, false);
      assert.equal(terunduh.length, 0);
    });
  }

  it('pesan hilang saat ditutup, dan saat unduhan berikutnya dimulai', async () => {
    const h = await unduhGagal(blobJson(400, { message: 'Satu.' }));
    h.semua('AlertOtomatis')[0].props.onTutup();
    assert.deepEqual(pesanTampil(h), []);

    const h2 = await unduhGagal(blobJson(400, { message: 'Dua.' }));
    assert.equal(pesanTampil(h2).length, 1);
    h2.tombolUnduh()[1].props.onClick();
    assert.deepEqual(pesanTampil(h2), []);
    await tunggu();
    assert.equal(terunduh.length, 1);
  });
});

describe('jeda Retry-After', () => {
  const kasus = [
    ['429', blobJson(429, { kode: 'TERLALU_BANYAK_PERMINTAAN', message: 'Terlalu banyak unduhan.' }, { 'retry-after': '40' }), 40],
    ['503 ARSIP_SIBUK', blobJson(503, { kode: 'ARSIP_SIBUK', message: 'Arsip sedang sibuk.' }, { 'retry-after': '5' }), 5],
  ];

  for (const [nama, galat, detik] of kasus) {
    it(`${nama}: semua tombol dijeda ${detik} detik, tanpa ulang otomatis, bertahan saat halaman dibuka lagi`, async (t) => {
      mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000_000 });
      t.after(() => mock.timers.reset());
      const h = await unduhGagal(galat);

      assert.ok(h.tombolUnduh().every((b) => b.props.disabled === true));
      assert.match(h.teks(), new RegExp(`aktif lagi dalam ${detik} detik`));
      assert.match(pesanTampil(h)[0], new RegExp(`aktif lagi setelah ${detik} detik`));
      h.tombolUnduh()[0].props.onClick();
      assert.equal(h.permintaan.length, 2);
      h.bongkar();

      const lagi = pasang(m, () => ({ data: daftar() }));
      await tunggu();
      assert.ok(lagi.tombolUnduh().every((b) => b.props.disabled === true));

      mock.timers.tick((detik - 1) * 1000);
      assert.equal(lagi.tombolUnduh()[0].props.disabled, true);
      mock.timers.tick(1000);
      assert.equal(lagi.tombolUnduh()[0].props.disabled, false);
      assert.doesNotMatch(lagi.teks(), /dijeda/);
      assert.equal(lagi.permintaan.length, 1, 'tidak ada unduhan otomatis');
    });
  }

  it('jeda yang habis di antara render dan efek tidak meninggalkan tombol terkunci', (t) => {
    mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000_000 });
    t.after(() => mock.timers.reset());
    const { pembatasUnduhArsip } = m.pembatas;
    const tiket = pembatasUnduhArsip.mulai('rekap:x');
    pembatasUnduhArsip.tunda(tiket, 5);
    pembatasUnduhArsip.selesai(tiket);
    mock.timers.tick(4995);

    // Render masih melihat sisa 5 ms; waktu lewat batas jeda sebelum efek berjalan.
    // Hanya keluaran render terakhir yang dinilai, tanpa render ulang dari luar.
    let lompat = true;
    let hasil = null;
    const hook = renderDangkal(() => {
      hasil = m.unduh.default();
      if (lompat) { lompat = false; mock.timers.tick(10); }
      return null;
    });
    assert.equal(hasil.sisaJeda, 0);
    assert.equal(hasil.dikunci, false);
    hook.bongkar();
  });

  it('429 tanpa Retry-After memakai jeda 5 detik', async () => {
    const h = await unduhGagal(blobJson(429, { kode: 'TERLALU_BANYAK_PERMINTAAN', message: 'Sabar.' }));
    assert.match(h.teks(), /aktif lagi dalam 5 detik/);
  });
});
