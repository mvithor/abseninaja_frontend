// Unduhan rekap: jalur ber-Bearer lewat pembantu bersama dan nama berkas.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adalahJalurUnduhAman } from '../../../utils/berkas.js';
import { jalurUnduhRekap, namaCadanganRekap, namaDariDisposition } from './arsipRekap.js';
import {
  daftar, muatArsip, OFFERING_MTK, pasang, pasangDokumenTiruan, pdf, tunggu,
} from './ujiArsip.js';

let m;
let terunduh;
before(async () => { m = await muatArsip(); });
beforeEach(() => { terunduh = pasangDokumenTiruan(); });

const dengan = (jawabUnduh) => (url, cfg, ke) => (url.endsWith('/rekap') ? { data: daftar() } : jawabUnduh(url, cfg, ke));

describe('jalur dan nama berkas rekap', () => {
  it('jalur unduhan lolos pagar tanpa pelonggaran; id yang keluar jalur ditolak', () => {
    const jalur = jalurUnduhRekap(OFFERING_MTK.offering_id, 'jurnal');
    assert.equal(jalur, `/api/v1/guru/arsip/rekap/${OFFERING_MTK.offering_id}/jurnal`);
    assert.equal(adalahJalurUnduhAman(jalur), true);
    assert.equal(adalahJalurUnduhAman(jalurUnduhRekap('..', 'jurnal')), false);
    assert.equal(adalahJalurUnduhAman(jalurUnduhRekap('../x', 'jurnal')), false);
  });

  it('Content-Disposition dipakai bila terbaca dan berakhiran .pdf, selain itu null', () => {
    const baca = (nilai) => namaDariDisposition({ 'content-disposition': nilai });
    assert.equal(baca('attachment; filename="Jurnal_Mapel_Matematika_Ganjil.pdf"'), 'Jurnal_Mapel_Matematika_Ganjil.pdf');
    assert.equal(baca('attachment; filename=rekap.PDF'), 'rekap.PDF');
    assert.equal(baca("attachment; filename=\"a.pdf\"; filename*=UTF-8''Nilai%20Seni.pdf"), 'Nilai Seni.pdf');
    assert.equal(baca('attachment; filename="../../etc/a.pdf"'), 'etc_a.pdf');
    assert.equal(baca('attachment; filename="pasang.exe"'), null);
    assert.equal(baca('attachment; filename="halaman.pdf.html"'), null);
    assert.equal(baca('attachment; filename=""'), null);
    assert.equal(baca('attachment'), null);
    assert.equal(namaDariDisposition(undefined), null);
  });

  it('nama cadangan dari jenis, mapel, kelas, dan semester, dibersihkan', () => {
    assert.equal(
      namaCadanganRekap('nilai', { nama_mapel: 'Seni/Budaya "A"', nama_kelas: 'XI 1', semester: 'genap' }),
      'Nilai_Seni_Budaya_A_XI_1_Genap.pdf',
    );
  });
});

describe('tombol unduh', () => {
  it('meminta blob pada jalur offering dan jenisnya, memakai nama dari server', async () => {
    const h = pasang(m, dengan(() => pdf('attachment; filename="Absensi_Server.pdf"')));
    await tunggu();

    h.tombolUnduh()[1].props.onClick();
    await tunggu();

    assert.equal(h.permintaan[1].url, `/api/v1/guru/arsip/rekap/${OFFERING_MTK.offering_id}/absensi`);
    assert.equal(h.permintaan[1].cfg.responseType, 'blob');
    assert.deepEqual(terunduh, ['Absensi_Server.pdf']);
    assert.equal(h.permintaan.length, 2);
  });

  it('tanpa Content-Disposition terbaca memakai nama cadangan', async () => {
    const h = pasang(m, dengan(() => pdf()));
    await tunggu();

    h.tombolUnduh()[0].props.onClick();
    await tunggu();

    assert.deepEqual(terunduh, ['Jurnal_Matematika_XI-1_Ganjil.pdf']);
  });
});
