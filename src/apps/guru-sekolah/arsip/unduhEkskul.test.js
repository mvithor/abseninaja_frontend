// Unduhan rekap ekskul: jalur, nama berkas, satu pembatas bersama dengan rekap mapel, dan galat (kontrak 32.5).
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { adalahJalurUnduhAman } from '../../../utils/berkas.js';
import {
  daftarEkskul, ekskul, EKSKUL_PRAMUKA, galatHttp, muatArsipEkskul, pasang, pasangDokumenTiruan, pdf, TA_LALU,
  tertunda, tunggu,
} from './ujiArsip.js';

let m;
let terunduh;
before(async () => { m = await muatArsipEkskul(); });
beforeEach(() => {
  terunduh = pasangDokumenTiruan();
  m.sesi.penyimpanKunciHasilTidakPasti.bersihkan();
});

async function buka(jawabUnduh, { data, ...opsi } = {}) {
  const h = pasang(m, (url, cfg, ke) => (url.endsWith('/ekskul') ? { data: daftarEkskul(data && { data }) } : jawabUnduh(url, cfg, ke)), {
    props: { sumber: m.sumber.SUMBER_EKSKUL_GURU }, ...opsi,
  });
  await tunggu();
  return h;
}

const blobJson = (status, badan, headers) => galatHttp(status, new Blob([JSON.stringify(badan)]), headers);
const pesanTampil = (h) => h.semua('AlertOtomatis').map((a) => a.props.children);
const JALUR = `/api/v1/guru/arsip/ekskul/${EKSKUL_PRAMUKA.ekskul_id}/sem-ganjil/jurnal`;

describe('unduhan rekap ekskul', () => {
  it('meminta blob pada jalur ekskul, semester, dan jenis tanpa parameter; nama dari server', async () => {
    const h = await buka(() => pdf('attachment; filename="Jurnal_Pramuka_Server.pdf"'));
    h.tombolUnduh()[0].props.onClick();
    await tunggu();

    assert.equal(h.permintaan[1].url, JALUR);
    assert.equal(adalahJalurUnduhAman(JALUR), true);
    assert.equal(h.permintaan[1].cfg.responseType, 'blob');
    assert.equal(h.permintaan[1].cfg.params, undefined);
    assert.deepEqual(terunduh, ['Jurnal_Pramuka_Server.pdf']);
    assert.equal(h.permintaan.length, 2);
  });

  it('nama cadangan aman bila Content-Disposition tidak terbaca atau bukan pdf', async () => {
    const data = [ekskul('e-1', 'genap', 'Seni/Tari "A"')];
    const h = await buka(() => pdf('attachment; filename="jahat.exe"'), { data });
    h.tombolUnduh()[1].props.onClick();
    await tunggu();
    assert.deepEqual(terunduh, ['Absensi_Ekskul_Seni_Tari_A_Genap.pdf']);
  });

  it('satu giliran bersama: rekap mapel menahan ekskul, dan ekskul menahan rekap mapel', async () => {
    const jawaban = tertunda();
    const h = await buka(() => jawaban.janji);
    const { pembatasUnduhArsip } = m.pembatas;

    const tiket = pembatasUnduhArsip.mulai('rekap:x:jurnal');
    assert.ok(h.tombolUnduh().every((t) => t.props.disabled === true));
    h.tombolUnduh()[0].props.onClick();
    assert.equal(h.permintaan.length, 1);
    pembatasUnduhArsip.selesai(tiket);

    h.tombolUnduh()[0].props.onClick();
    await tunggu();
    assert.equal(pembatasUnduhArsip.mulai('rekap:x:jurnal'), null);
    const [berjalan, ...lain] = h.tombolUnduh();
    assert.equal(berjalan.props['aria-label'], 'Mengunduh Jurnal ekskul Pramuka semester Ganjil');
    assert.ok(lain.every((t) => t.props.disabled === true));
    jawaban.selesai(pdf());
    await tunggu();
    assert.equal(pembatasUnduhArsip.berjalan(), null);
  });

  it('429 menjeda tombol semua bagian Arsip lewat Retry-After', async () => {
    const h = await buka(() => blobJson(429, { kode: 'TERLALU_BANYAK_PERMINTAAN', message: 'Terlalu banyak unduhan.' }, { 'retry-after': '30' }));
    h.tombolUnduh()[0].props.onClick();
    await tunggu();

    assert.ok(h.tombolUnduh().every((t) => t.props.disabled === true));
    assert.match(h.teks(), /aktif lagi dalam 30 detik/);
    assert.equal(m.pembatas.pembatasUnduhArsip.mulai('rekap:x:jurnal'), null);
  });

  const kasus = [
    ['404 TIDAK_DITEMUKAN', blobJson(404, { message: 'Rekap tidak ditemukan.', kode: 'TIDAK_DITEMUKAN' }),
      'Rekap tidak ditemukan. Data ekskul mungkin sudah berubah; muat ulang halaman.'],
    ['404 data kosong', blobJson(404, { message: 'Belum ada jurnal.' }), 'Belum ada jurnal.'],
    ['400 batas isi PDF', blobJson(400, { message: 'Jurnal melebihi 900 baris.' }), 'Jurnal melebihi 900 baris.'],
    ['500', blobJson(500, { message: 'Internal Server Error' }), 'Berkas gagal diunduh. Coba lagi.'],
  ];
  for (const [nama, galat, pesan] of kasus) {
    it(`${nama}: pesan menetap menyebut jenis, ekskul, dan semester`, async () => {
      const h = await buka(() => galat);
      h.tombolUnduh()[0].props.onClick();
      await tunggu();
      assert.equal(h.semua('AlertOtomatis')[0].props.durasi, 0);
      assert.deepEqual(pesanTampil(h), [`Jurnal ekskul Pramuka (Ganjil): ${pesan}`]);
    });
  }

  it('ekskul yang sama pada dua semester: pesan hanya pada kartu asalnya', async () => {
    const data = [ekskul('e-1', 'ganjil', 'Pramuka'), ekskul('e-1', 'genap', 'Pramuka')];
    const h = await buka(() => blobJson(404, { message: 'Kosong.' }), { data });
    h.tombolUnduh()[2].props.onClick();
    await tunggu();

    const kartu = h.semua('ChildCard').map((c) => JSON.stringify(c.props.children).includes('Kosong.'));
    assert.deepEqual(kartu, [false, true]);
    assert.equal(pesanTampil(h).length, 1);
  });

  it('ekskul yang sama pada dua semester: hanya tombol pada kartu yang diklik berstatus mengunduh', async () => {
    const jawaban = tertunda();
    const data = [ekskul('e-1', 'ganjil', 'Pramuka'), ekskul('e-1', 'genap', 'Pramuka')];
    const h = await buka(() => jawaban.janji, { data });
    h.tombolUnduh()[0].props.onClick();
    await tunggu();

    const [jurnalGanjil, , jurnalGenap] = h.tombolUnduh();
    assert.equal(jurnalGanjil.props['aria-label'], 'Mengunduh Jurnal ekskul Pramuka semester Ganjil');
    assert.notEqual(jurnalGanjil.props.disabled, true);
    assert.equal(jurnalGenap.props.disabled, true);
    assert.doesNotMatch(jurnalGenap.props['aria-label'], /Mengunduh/);
    jawaban.selesai(pdf());
    await tunggu();
  });

  it('403 menyegarkan persona', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['konteks', 'u-1'], { persona: [{ kode: 'guru_arsip' }] });
    const h = await buka(() => blobJson(403, { msg: 'Akses ditolak' }), { queryClient });
    h.tombolUnduh()[0].props.onClick();
    await tunggu();
    assert.equal(queryClient.getQueryState(['konteks', 'u-1']).isInvalidated, true);
  });

  const peristiwa = {
    'pindah halaman': (h) => h.bongkar(),
    'ganti tahun': (h) => h.pilihanTahun().props.onChange({ target: { value: TA_LALU } }),
    'ganti akun': () => m.sesi.penyimpanKunciHasilTidakPasti.bersihkan(),
  };
  for (const [nama, picu] of Object.entries(peristiwa)) {
    it(`${nama}: jawaban terlambat diabaikan`, async () => {
      const jawaban = tertunda();
      const h = await buka(() => jawaban.janji);
      h.tombolUnduh()[0].props.onClick();
      await tunggu();
      picu(h);
      jawaban.selesai(pdf());
      await tunggu();
      assert.deepEqual(terunduh, []);
    });
  }
});
