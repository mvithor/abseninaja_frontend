// Unduh ZIP perangkat ajar pada Arsip guru (K10): POST satu kali per paket atau pilihan, hanya dokumen yang sudah
// terkirim (rekap PDF tidak masuk ZIP), pembatas yang sama dengan unduhan rekap, dan sembunyi bila rutenya belum ada.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, teksPohon } from '../../../utils/ujiKomponen.js';
import { galatHttp, pasangDokumenTiruan, pdf, tertunda, tunggu } from './ujiArsip.js';
import {
  daftar, dokumen, DOK_KKTP, DOK_MODUL, DOK_PROTA, KKTP, MODUL, muatPerangkat, pasangPerangkat, PROTA, TA_LALU,
  URL_DAFTAR,
} from './ujiArsipPerangkat.js';
import { BATAS_DOKUMEN_ZIP, idZip, pesanGalatZip, ukuranZip, URL_ZIP } from './arsipZip.js';

let m;
let terunduh;
before(async () => { m = await muatPerangkat(); });
beforeEach(() => {
  terunduh = pasangDokumenTiruan();
  m.sesi.penyimpanKunciHasilTidakPasti.bersihkan();
});

const zip = (disposition) => ({
  data: new Blob(['PK'], { type: 'application/zip' }),
  headers: disposition ? { 'content-disposition': disposition } : {},
});
const blobJson = (status, badan, headers) => galatHttp(status, new Blob([JSON.stringify(badan)]), headers);
const pasang = (kirim = () => zip(), opsi) => pasangPerangkat(
  m,
  (url) => (url === URL_DAFTAR ? { data: daftar(opsi) } : pdf()),
  { kirim },
);

const unsur = (h, saring) => cariSemua(h.paket(), saring);
const kotak = (h) => unsur(h, (e) => e.type === 'input' && e.props.type === 'checkbox');
const kotakPaket = (h, siapa) => kotak(h).find((e) => e.props['aria-label'] === `Pilih perangkat ajar ${siapa}`);
const tombolZip = (h) => unsur(h, (e) => e.props.title === 'Unduh semua (ZIP)');
const bilah = (h) => cariSemua(h.pohon(), (e) => e.props.className === 'ga-bulk')[0] ?? null;
const pilihSemua = (h) => cariSemua(h.pohon(), (e) => e.props['aria-label'] === 'Pilih semua berkas yang tampil')[0] ?? null;
const tombolBilah = (h, teks) => cariSemua(bilah(h), (e) => e.type === 'button' && teksPohon(e).includes(teks))[0];
const pesan = (h) => h.catatanGalat().map((c) => teksPohon(c.props.children[1]));
const centang = (h, siapa) => kotakPaket(h, siapa).props.onChange({ target: { checked: true } });

const PAKET_AKIDAH = 'Akidah Akhlak VII A';

describe('aturan ZIP', () => {
  const uraikan = (d) => ({
    dokumen_id: d.dokumen_id, versi: d.versi_terakhir, pdf: d.pdf, word: d.word,
  });

  it('hanya dokumen terkirim yang punya PDF; dokumen tanpa versi atau tanpa PDF dilewati', () => {
    const paket = { dokumen: [
      uraikan(KKTP), uraikan(PROTA),
      uraikan(dokumen('x-belum', { versi_terakhir: null, pdf: null, word: null })),
      uraikan(dokumen('x-tanpa-pdf', { pdf: null })),
    ] };
    assert.deepEqual(idZip(paket), [DOK_KKTP, DOK_PROTA]);
    assert.equal(ukuranZip(paket), 214302 + 49302 + 214302);
  });

  it('batas dokumen mengikuti kontrak', () => assert.equal(BATAS_DOKUMEN_ZIP, 200));

  it('pesan galat per status kontrak; 404 tanpa kode TIDAK_DITEMUKAN berarti rute belum ada', () => {
    const uji = (status, kode, headers) => pesanGalatZip({ status, kode, pesan: null }, headers);
    assert.equal(uji(404, 'BERKAS_TIDAK_DITEMUKAN').belumAda, true);
    assert.match(uji(404, 'BERKAS_TIDAK_DITEMUKAN').pesan, /belum tersedia/);
    assert.equal(uji(404, 'TIDAK_DITEMUKAN').belumAda, false);
    assert.match(uji(404, 'TIDAK_DITEMUKAN').pesan, /tidak ditemukan/);
    assert.match(uji(422, 'ISIAN_TIDAK_SAH').pesan, /Pilihan dokumen/);
    assert.match(uji(409, 'ARSIP_TERLALU_BESAR').pesan, /500 MB/);
    assert.equal(uji(429, 'TERLALU_BANYAK_PERMINTAAN', { 'retry-after': '20' }).jedaDetik, 20);
    assert.equal(uji(503, 'ARSIP_SIBUK', { 'retry-after': '7' }).jedaDetik, 7);
    assert.match(uji(502, 'PENYIMPANAN_GAGAL').pesan, /Penyimpanan/);
  });
});

describe('Unduh semua (ZIP) per paket', () => {
  it('satu POST blob berisi semua id paket itu, berkas semua, nama dari server', async () => {
    const h = pasang(() => zip('attachment; filename="perangkat-ajar-saya.zip"'));
    await tunggu();

    assert.equal(tombolZip(h).length, 2, 'satu tombol per paket (dua semester)');
    const tombol = tombolZip(h).find((t) => t.props['aria-label'] === `Unduh semua perangkat ajar ${PAKET_AKIDAH} (ZIP)`);
    tombol.props.onClick();
    await tunggu();

    assert.equal(h.kiriman.length, 1);
    assert.equal(h.kiriman[0].url, URL_ZIP);
    assert.equal(h.kiriman[0].url, '/api/v1/guru/perangkat-ajar/arsip/zip');
    assert.deepEqual(h.kiriman[0].badan, { dokumen_id: [DOK_KKTP, DOK_PROTA], berkas: 'semua' });
    assert.equal(h.kiriman[0].cfg.responseType, 'blob');
    assert.ok(h.kiriman[0].cfg.timeout >= 600000, 'arsip besar dialirkan, batas waktunya panjang');
    assert.deepEqual(terunduh, ['perangkat-ajar-saya.zip']);
    assert.equal(h.permintaan.length, 1, 'tidak ada GET tambahan');
  });

  it('klik ganda hanya satu permintaan', async () => {
    const jawaban = tertunda();
    const h = pasang(() => jawaban.janji);
    await tunggu();
    tombolZip(h)[0].props.onClick();
    tombolZip(h)[0].props.onClick();
    await tunggu();
    assert.equal(h.kiriman.length, 1);
    assert.equal(tombolZip(h)[0].props['aria-disabled'], true);
    assert.equal(tombolZip(h)[1].props.disabled, true);
    jawaban.selesai(zip());
    await tunggu();
    assert.deepEqual(terunduh, ['perangkat-ajar-saya.zip']);
  });
});

describe('pilih banyak', () => {
  it('centang paket memunculkan bilah dengan jumlah dan perkiraan ukuran; Unduh ZIP mengirim semua id terpilih', async () => {
    const h = pasang();
    await tunggu();
    assert.equal(bilah(h), null);
    assert.match(teksPohon(cariSemua(h.pohon(), (e) => e.props.className === 'ga-top')[0]), /Pilih semua yang tampil \(2\)/);

    pilihSemua(h).props.onChange({ target: { checked: true } });
    assert.match(teksPohon(bilah(h)), /2 berkas dipilih/);
    assert.match(teksPohon(bilah(h)), /sekitar 3,5 MB/);
    assert.ok(kotak(h).every((k) => k.props.checked));

    tombolBilah(h, 'Unduh ZIP').props.onClick();
    await tunggu();
    assert.deepEqual([...h.kiriman[0].badan.dokumen_id].sort(), [DOK_KKTP, DOK_PROTA, DOK_MODUL].sort());
    assert.equal(bilah(h), null, 'pilihan dikosongkan sesudah berhasil');
  });

  it('Batalkan pilihan dan ganti tahun mengosongkan pilihan', async () => {
    const h = pasang();
    await tunggu();
    centang(h, PAKET_AKIDAH);
    assert.match(teksPohon(bilah(h)), /1 berkas dipilih/);
    tombolBilah(h, 'Batalkan pilihan').props.onClick();
    assert.equal(bilah(h), null);

    centang(h, PAKET_AKIDAH);
    h.tahun().onPilih(TA_LALU);
    await tunggu();
    assert.equal(bilah(h), null);
  });

  it(`lebih dari ${BATAS_DOKUMEN_ZIP} dokumen ditolak di layar tanpa permintaan`, async () => {
    const banyak = Array.from({ length: BATAS_DOKUMEN_ZIP + 1 }, (_, i) => dokumen(`d-${i}`));
    const h = pasang(undefined, { dokumen: banyak });
    await tunggu();
    tombolZip(h)[0].props.onClick();
    await tunggu();
    assert.equal(h.kiriman.length, 0);
    assert.match(pesan(h)[0], /Paling banyak 200 dokumen/);
  });

  it('paket tanpa dokumen terkirim tidak punya kotak centang dan tombol ZIP', async () => {
    const kosong = dokumen('d-kosong', { versi_terakhir: null, pdf: null, word: null, status: 'belum_unggah' });
    const h = pasang(undefined, { dokumen: [kosong] });
    await tunggu();
    assert.equal(tombolZip(h).length, 0);
    assert.equal(kotak(h).length, 0);
    assert.equal(pilihSemua(h), null);
    assert.equal(cariSemua(h.pohon(), (e) => e.props.className === 'ga-l zip').length, 0, 'tanpa kolom kotak centang');
  });
});

describe('galat ZIP', () => {
  it('rute belum ada (404 tanpa kode): diberi tahu, kontrol ZIP hilang, unduhan tunggal tetap jalan', async () => {
    const h = pasang(() => blobJson(404, { msg: 'Not Found' }), { dokumen: [KKTP, MODUL] });
    await tunggu();
    tombolZip(h)[0].props.onClick();
    await tunggu();

    assert.match(pesan(h)[0], /Unduh ZIP belum tersedia/);
    assert.equal(tombolZip(h).length, 0);
    assert.equal(kotak(h).length, 0);
    assert.equal(pilihSemua(h), null);
    assert.equal(bilah(h), null);

    h.tombolUnduh()[0].props.onClick();
    await tunggu();
    assert.equal(terunduh.length, 1);
  });

  it('404 TIDAK_DITEMUKAN: pesan, kontrol tetap ada', async () => {
    const h = pasang(() => blobJson(404, { msg: 'Dokumen tidak ditemukan', kode: 'TIDAK_DITEMUKAN' }));
    await tunggu();
    tombolZip(h)[0].props.onClick();
    await tunggu();
    assert.match(pesan(h)[0], /tidak ditemukan/);
    assert.equal(tombolZip(h).length, 2);
  });

  it('429: jeda bersama mengunci tombol ZIP, tanpa permintaan ulang', async () => {
    const h = pasang(() => blobJson(429, { msg: 'Terlalu banyak unduhan.', kode: 'TERLALU_BANYAK_PERMINTAAN' }, { 'retry-after': '30' }));
    await tunggu();
    tombolZip(h)[0].props.onClick();
    await tunggu();
    assert.match(pesan(h)[0], /Tombol unduh aktif lagi/);
    assert.ok(tombolZip(h).every((t) => t.props.disabled === true));
    tombolZip(h)[0].props.onClick();
    await tunggu();
    assert.equal(h.kiriman.length, 1);
  });
});
