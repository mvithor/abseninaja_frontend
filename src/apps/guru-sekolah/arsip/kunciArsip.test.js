// Satu unduhan pada satu waktu, bersama untuk semua bagian di bawah /api/v1/guru/arsip.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buatPembatasUnduh } from './pembatasUnduhArsip.js';
import {
  daftar, muatArsip, pasang, pasangDokumenTiruan, pdf, tertunda, tunggu,
} from './ujiArsip.js';

let m;
let terunduh;
before(async () => { m = await muatArsip(); });
beforeEach(() => {
  terunduh = pasangDokumenTiruan();
  m.sesi.penyimpanKunciHasilTidakPasti.bersihkan();
});

describe('pembatas unduhan', () => {
  const buat = () => {
    const waktu = { kini: 1000, sesi: 1 };
    const p = buatPembatasUnduh({ sesi: () => waktu.sesi, langgananSesi: () => () => {}, sekarang: () => waktu.kini });
    return { p, waktu };
  };

  it('hanya satu pemegang; tiket lama tidak melepas giliran baru', () => {
    const { p } = buat();
    const a = p.mulai('rekap:a');
    assert.equal(p.mulai('ekskul:b'), null);
    p.selesai(a);
    const b = p.mulai('ekskul:b');
    p.selesai(a);
    assert.equal(p.berjalan(), 'ekskul:b');
    p.selesai(b);
    assert.equal(p.berjalan(), null);
  });

  it('jeda menolak giliran sampai waktunya lewat', () => {
    const { p, waktu } = buat();
    const a = p.mulai('rekap:a');
    p.tunda(a, 5);
    p.selesai(a);
    assert.equal(p.mulai('rekap:a'), null);
    waktu.kini += 5000;
    assert.ok(p.mulai('rekap:a'));
  });

  it('jeda baru yang lebih pendek tidak memangkas jeda yang sedang berjalan', () => {
    const { p, waktu } = buat();
    const b = p.mulai('rekap:b');
    p.tunda(b, 40);
    p.tunda(b, 5);
    assert.equal(p.jedaSampai(), 1000 + 40_000);
    waktu.kini += 10_000;
    p.tunda(b, 60);
    assert.equal(p.jedaSampai(), 11_000 + 60_000, 'jeda yang lebih panjang tetap memperpanjang');
  });

  it('ganti sesi membebaskan giliran dan jeda; tiket sesi lama tidak memasang jeda', () => {
    const { p, waktu } = buat();
    const a = p.mulai('rekap:a');
    p.tunda(a, 60);
    waktu.sesi += 1;
    assert.equal(p.berjalan(), null);
    assert.equal(p.jedaSampai(), 0);
    p.tunda(a, 60);
    assert.equal(p.jedaSampai(), 0);
  });
});

describe('tombol selama unduhan berjalan', () => {
  it('klik ganda satu permintaan; tombol lain nonaktif; indikator hanya pada tombol yang berjalan', async () => {
    const jawaban = tertunda();
    const h = pasang(m, (url) => (url.endsWith('/rekap') ? { data: daftar() } : jawaban.janji));
    await tunggu();

    const jurnal = h.tombolUnduh()[0];
    jurnal.props.onClick();
    jurnal.props.onClick();
    h.tombolUnduh()[1].props.onClick();
    await tunggu();
    assert.equal(h.permintaan.length, 2);

    const [berjalan, ...lain] = h.tombolUnduh();
    assert.equal(berjalan.props.disabled, false, 'fokus papan ketik tidak hilang');
    assert.equal(berjalan.props['aria-disabled'], true);
    assert.equal(h.teksTombol(berjalan), 'Mengunduh Jurnal');
    assert.match(berjalan.props['aria-label'], /^Mengunduh Jurnal Matematika kelas XI-1/);
    assert.equal(berjalan.props.startIcon.type.name, 'CircularProgress');
    assert.ok(lain.every((t) => t.props.disabled === true && t.props.startIcon.type.name !== 'CircularProgress'));

    jawaban.selesai(pdf());
    await tunggu();
    assert.equal(terunduh.length, 1);
    assert.deepEqual(h.tombolUnduh().map((t) => t.props.disabled), [false, false, true, false, false, false]);
  });

  it('giliran yang dipegang bagian lain menonaktifkan semua tombol rekap', async () => {
    const h = pasang(m, () => ({ data: daftar() }));
    await tunggu();

    const tiket = m.pembatas.pembatasUnduhArsip.mulai('ekskul:x');
    assert.ok(h.tombolUnduh().every((t) => t.props.disabled === true));
    m.pembatas.pembatasUnduhArsip.selesai(tiket);
    assert.equal(h.tombolUnduh()[0].props.disabled, false);
  });
});
