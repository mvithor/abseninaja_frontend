import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  TANPA_KUNCI, bolehNilaiAplikasi, kunciDariGalat, pesanDitautkan, pesanTempel, petaTerkunci, pisahTerkunci, ringkasSalin,
  teksTautan,
} from './aturan.js';
import { JEDA_MS, galatSegarkan, segarkanSekali, sisaJeda } from './segarkan.js';

describe('Syarat panel nilai aplikasi', () => {
  it('hanya kelas Abseninaja pada server yang mendukung', () => {
    assert.equal(bolehNilaiAplikasi({ sumber: 'ABSENIN' }, ['nilai_aplikasi']), true);
    assert.equal(bolehNilaiAplikasi({ sumber: 'LAD' }, ['nilai_aplikasi']), false);
    assert.equal(bolehNilaiAplikasi({ sumber: 'ABSENIN' }, ['kehadiran']), false);
    assert.equal(bolehNilaiAplikasi(undefined, undefined), false);
  });
});

describe('Sel terkunci', () => {
  const sel = { tp: [{ tp_id: 12, siswa_ids: [31, 32] }], proyek: [{ proyek_id: 3, siswa_ids: [31] }] };

  it('kunci per sel memakai bentuk kunci isian grid', () => {
    assert.deepEqual([...petaTerkunci(sel, 'tp')], ['31:12', '32:12']);
    assert.deepEqual([...petaTerkunci(sel, 'proyek')], ['31:3']);
    assert.equal(petaTerkunci(undefined, 'tp'), TANPA_KUNCI);
  });

  it('isian pada sel terkunci dipisahkan; tanpa itu objeknya sama', () => {
    const edit = { '31:12': '80', '33:12': '70' };
    assert.deepEqual(pisahTerkunci(edit, petaTerkunci(sel, 'tp')), { bebas: { '33:12': '70' }, jumlah: 1 });
    assert.equal(pisahTerkunci(edit, TANPA_KUNCI).bebas, edit);
  });

  it('indeks galat 409 menunjuk potongan yang ditolak', () => {
    const error = {
      potonganGagal: [{ siswa_id: 1, tp_id: 5 }, { siswa_id: 2, tp_id: 5 }],
      response: { data: { galat: [{ indeks: 1 }, { indeks: 9 }] } },
    };
    assert.deepEqual(kunciDariGalat(error, 'tp_id'), ['2:5']);
  });

  it('hasil tempel menyebut jumlah yang dilewati', () => {
    assert.deepEqual(pesanTempel({ ditempel: 25, dilewati: 5, terpotong: 0 }), {
      jenis: 'warning', teks: '25 sel ditempel. 5 sel dari aplikasi dilewati. Periksa lalu klik Simpan.',
    });
    assert.deepEqual(pesanTempel({ ditempel: 3, dilewati: 0, terpotong: 0 }), { jenis: 'info', teks: '3 sel ditempel. Periksa lalu klik Simpan.' });
    assert.equal(pesanTempel({ ditempel: 0, dilewati: 1, terpotong: 0 }).teks, '0 sel ditempel. 1 sel dari aplikasi dilewati.');
  });
});

describe('Pesan tautan', () => {
  const lm = [{ id: 1, tp: [{ id: 12, kode: 'TP 1.1' }, { id: 13, urutan: 2 }] }];

  it('keterangan tiap peran, tanpa cap lulus, dan SAS menyebut nilai SAS', () => {
    assert.equal(teksTautan(null), 'Belum ditautkan');
    assert.equal(teksTautan({ peran: 'SUMATIF_TP', tp: [{ tp_id: 12 }, { tp_id: 13 }] }, { lm }), 'Masuk nilai TP 1.1, TP 2');
    assert.match(teksTautan({ peran: 'FORMATIF', proyek_id: 4, tp: [] }, { proyek: [{ id: 4, nama: 'Poster' }] }), /proyek "Poster"/);
    assert.match(teksTautan({ peran: 'SAS', tp: [] }), /masuk nilai SAS/);
    assert.doesNotMatch(teksTautan({ peran: 'SAS', tp: [] }), /belum dihitung/);
    ['SUMATIF_TP', 'FORMATIF', 'SAS', 'TIDAK_DIHITUNG'].forEach((peran) => assert.doesNotMatch(teksTautan({ peran, tp: [] }), /lulus/i));
  });

  it('409 struktur bertautan menyebut judul penilaian dan jalan keluarnya', () => {
    const teks = pesanDitautkan({ kode: 'TP_DITAUTKAN', tautan: [{ id: 1, judul: 'Tugas 1' }, { id: 2, judul: null }] });
    assert.match(teks, /"Tugas 1", tanpa judul/);
    assert.match(teks, /Atur tautan/);
    assert.match(pesanDitautkan({ kode: 'LM_DITAUTKAN' }), /Lingkup materi/);
    assert.match(pesanDitautkan({ kode: 'PROYEK_DITAUTKAN' }), /Proyek/);
    assert.equal(pesanDitautkan({ kode: 'LAIN' }), null);
  });

  it('ringkasan salinan: apa yang berubah dan apa yang dilewati', () => {
    assert.deepEqual(ringkasSalin({ tp_tidak_berubah: 3, peringatan: [{ kode: 'SEL_MANUAL_DILEWATI', jumlah: 2 }] }), {
      teks: '2 sel berisi isian sendiri dan tidak diganti.', berubah: false, penting: false,
    });
    const r = ringkasSalin({ tp_disimpan: 6, proyek_disimpan: 1, dilewati: [{ kode: 'MAKS_NOL', jumlah: 3 }] });
    assert.equal(r.berubah, true);
    assert.match(r.teks, /^7 sel diisi dari aplikasi; 3 skor tidak disalin/);
    assert.equal(ringkasSalin(undefined).teks, 'Tidak ada sel yang berubah.');
  });

  it('ringkasan salinan: nilai SAS ikut dihitung diisi, dikosongkan, dan dilepas', () => {
    for (const [kunci, teks] of [
      ['sas_disimpan', '2 sel diisi dari aplikasi.'],
      ['sas_dikosongkan', '2 sel dikosongkan.'],
      ['sas_dilepas', '2 sel tetap berisi dan sekarang bisa diubah.'],
    ]) {
      assert.deepEqual(ringkasSalin({ [kunci]: 2 }), { teks, berubah: true, penting: true }, kunci);
    }
    assert.equal(ringkasSalin({ sas_tidak_berubah: 5 }).berubah, false);
  });
});

describe('Jeda penyegaran per kelas', () => {
  it('panggilan kedua dalam 15 detik tidak dikirim; kelas lain tetap dikirim', async () => {
    let jam = 1_000_000;
    let kiriman = 0;
    const kirim = async () => { kiriman += 1; return { dilewati: false }; };
    const sekarang = () => jam;
    await segarkanSekali({ kunci: 'a:1', kirim, sekarang });
    jam += 5_000;
    assert.deepEqual(await segarkanSekali({ kunci: 'a:1', kirim, sekarang }), { dilewati: true, coba_lagi_detik: 10 });
    await segarkanSekali({ kunci: 'a:2', kirim, sekarang });
    assert.equal(kiriman, 2);
    jam += JEDA_MS;
    await segarkanSekali({ kunci: 'a:1', kirim, sekarang });
    assert.equal(kiriman, 3);
  });

  it('jawaban dilewati memakai sisa jeda server, kegagalan tidak memakan jeda', async () => {
    const sekarang = () => 2_000_000;
    await segarkanSekali({ kunci: 'b:1', kirim: async () => ({ dilewati: true, coba_lagi_detik: 4 }), sekarang });
    assert.equal(sisaJeda('b:1', sekarang()), 4);
    await assert.rejects(segarkanSekali({ kunci: 'b:2', kirim: async () => { throw new Error('x'); }, sekarang }));
    assert.equal(sisaJeda('b:2', sekarang()), 0);
  });

  it('galat: semester tidak aktif dan kelas lepas menghentikan, jaringan putus memuat ulang', () => {
    const galat = (status, kode) => ({ response: { status, data: { kode, msg: 'Pesan' } } });
    assert.equal(galatSegarkan(galat(409, 'SEMESTER_TIDAK_AKTIF')).henti, true);
    assert.deepEqual([galatSegarkan(galat(409, 'KELAS_LEPAS')).henti, galatSegarkan(galat(409, 'KELAS_LEPAS')).muatUlang], [true, true]);
    assert.equal(galatSegarkan(galat(409, 'SINKRON_BERJALAN')).henti, false);
    assert.equal(galatSegarkan({ isAxiosError: true, code: 'ERR_NETWORK' }).muatUlang, true);
  });
});
