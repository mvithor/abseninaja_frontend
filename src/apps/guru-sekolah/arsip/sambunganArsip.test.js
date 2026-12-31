// Sambungan halaman Arsip guru dengan hook sungguhan: unduhan rekap (satu berjalan, jeda server, tanpa ulang otomatis)
// dan jumlah permintaan yang tetap. Gerbang persona guru.arsip diuji di `portals/aksesRuteArsip.test.js`.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { teksPohon } from '../../../utils/ujiKomponen.js';
import {
  daftar as daftarRekap, ekskul, galatHttp, offering, pasangDokumenTiruan, pdf, tertunda, tunggu,
} from './ujiArsip.js';
import {
  daftar, dokumen, muatPerangkat, pasangPerangkat, TA_AKTIF, URL_DAFTAR, URL_EKSKUL, URL_REKAP,
} from './ujiArsipPerangkat.js';

let m;
let terunduh;
before(async () => { m = await muatPerangkat(); });
beforeEach(() => {
  terunduh = pasangDokumenTiruan();
  // Pembatas unduhan hidup di luar halaman dan terikat sesi masuk: sesi baru membebaskannya.
  m.sesi.penyimpanKunciHasilTidakPasti.bersihkan();
});

const TAHUN = [{ id: TA_AKTIF, nama: '2026/2027', is_aktif: true }];
const badan = (data) => ({ data: daftarRekap({ tahun_ajaran: TAHUN, tahun_ajaran_dipilih: TA_AKTIF, data }) });

function buka({ offerings = [offering('o-1', 'ganjil', 'IPA', 'X-1')], ekskulnya = [], unduh = () => pdf(), dokumennya } = {}) {
  return pasangPerangkat(m, () => ({ data: daftar(dokumennya ? { dokumen: dokumennya } : { dokumen: [] }) }), {
    rekap: (url) => {
      if (url === URL_REKAP) return badan(offerings);
      if (url === URL_EKSKUL) return badan(ekskulnya);
      return unduh(url);
    },
  });
}
const unduhan = (h) => h.semuaPermintaan.filter((u) => u.startsWith(`${URL_REKAP}/`));

describe('halaman Arsip: permintaan', () => {
  it('tetap tiga GET berapa pun jumlah barisnya, semuanya rute yang boleh untuk guru.arsip', async () => {
    const h = buka({
      offerings: Array.from({ length: 30 }, (_, i) => offering(`o-${i}`, 'ganjil', `Mapel ${i}`, 'X-1')),
      ekskulnya: Array.from({ length: 10 }, (_, i) => ekskul(`e-${i}`, 'ganjil', `Ekskul ${i}`)),
      dokumennya: Array.from({ length: 40 }, (_, i) => dokumen(`d-${i}`, { mapel: { id: i, nama: `Mapel ${i}` } })),
    });
    await tunggu();

    assert.equal(h.tombolRekap().length, 8, 'delapan baris pertama');
    assert.deepEqual([...h.semuaPermintaan].sort(), [URL_EKSKUL, URL_DAFTAR, URL_REKAP].sort());
  });
});

describe('halaman Arsip: unduhan rekap', () => {
  it('klik ganda dan baris lain selagi berjalan tidak mengirim permintaan kedua', async () => {
    const jawaban = tertunda();
    const h = buka({ unduh: () => jawaban.janji });
    await tunggu();

    h.tombolRekap()[0].props.onClick();
    h.tombolRekap()[0].props.onClick();
    h.tombolRekap()[1].props.onClick();
    await tunggu();
    assert.deepEqual(unduhan(h), [`${URL_REKAP}/o-1/jurnal`]);
    assert.equal(h.tombolRekap()[0].props['aria-disabled'], true);
    assert.equal(h.tombolRekap()[1].props.disabled, true);

    jawaban.selesai(pdf());
    await tunggu();
    assert.equal(terunduh.length, 1);
    assert.ok(h.tombolRekap().every((b) => b.props.disabled === false));
  });

  // 503 hanya berjeda bila server menyebut `ARSIP_SIBUK` (lihat `galatUnduhArsip`).
  for (const [status, kode] of [[429, undefined], [503, 'ARSIP_SIBUK']]) {
    it(`${status}: hitung mundur dari Retry-After, tombol dikunci, tanpa ulang otomatis`, async () => {
      const h = buka({
        unduh: () => galatHttp(status, new Blob([JSON.stringify({ msg: 'Sedang sibuk.', kode })]), { 'retry-after': '30' }),
      });
      await tunggu();

      h.tombolRekap()[0].props.onClick();
      await tunggu();
      const teks = h.catatan().map(teksPohon).join(' | ');
      assert.match(teks, /Unduhan dijeda, aktif lagi dalam (29|30) detik\./);
      assert.ok(h.tombolRekap().every((b) => b.props.disabled === true));

      h.tombolRekap()[0].props.onClick();
      h.tombolRekap()[1].props.onClick();
      await tunggu();
      assert.equal(unduhan(h).length, 1, 'tidak ada ulang otomatis maupun klik selama jeda');
      assert.equal(terunduh.length, 0);
      h.bongkar();
    });
  }
});
