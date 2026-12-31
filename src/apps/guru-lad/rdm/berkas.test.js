import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  butirSetuju, halanganUnduh, lengkapiPeta, pesanBerkas, ringkasBanding, susunKonfirmasi, tambahBerkas, tindakanBaris,
} from './berkas.js';

const berkas = (name, size = 10) => ({ name, size });

describe('pemilihan berkas', () => {
  it('menolak bukan xlsx, terlalu besar, dan lebih dari dua', () => {
    assert.equal(tambahBerkas([], [berkas('a.xls')]).valid, false);
    assert.equal(tambahBerkas([], [berkas('a.xlsx', 2 * 1024 * 1024 + 1)]).valid, false);
    assert.equal(tambahBerkas([berkas('a.xlsx'), berkas('b.xlsx')], [berkas('c.xlsx')]).valid, false);
  });

  it('bisa satu per satu, dan nama yang sama menggantikan yang lama', () => {
    const baru = berkas('a.XLSX', 11);
    const hasil = tambahBerkas([berkas('a.XLSX'), berkas('b.xlsx')], [baru]);
    assert.deepEqual(hasil.daftar.map((f) => f.name), ['b.xlsx', 'a.XLSX']);
    assert.equal(hasil.daftar[1], baru);
  });
});

describe('pilihan murid', () => {
  const belum = [{ siswa_id: 1 }, { siswa_id: 2 }, { siswa_id: 3 }];
  const baris = (keadaan, siswaId, lain, kunci = 'k1') => ({
    kunci, keadaan, siswa_id: siswaId, boleh_pilih_lain: lain,
  });

  it('hanya menawarkan yang diizinkan server', () => {
    assert.deepEqual(tindakanBaris(baris('COCOK', 1, false), belum, {}), { setuju: null, daftar: [], lewati: false });
    assert.deepEqual(tindakanBaris(baris('BERTENTANGAN', null, false), belum, {}), { setuju: null, daftar: [], lewati: true });
    // NISN milik murid lain: hanya setuju atau lewati.
    assert.deepEqual(tindakanBaris(baris('PERLU_KONFIRMASI', 1, false), belum, {}), { setuju: 1, daftar: [], lewati: true });
    assert.deepEqual(tindakanBaris(baris('PERLU_KONFIRMASI', 1, true), belum, {}), { setuju: 1, daftar: [2, 3], lewati: true });
    assert.deepEqual(tindakanBaris(baris('TIDAK_ADA', null, true), belum, {}), { setuju: null, daftar: [1, 2, 3], lewati: true });
    // Baris ganda di templat: hanya lewati.
    assert.deepEqual(tindakanBaris(baris('TIDAK_ADA', null, false), belum, {}), { setuju: null, daftar: [], lewati: true });
  });

  it('satu murid tidak ditawarkan untuk dua baris', () => {
    assert.deepEqual(tindakanBaris(baris('PERLU_KONFIRMASI', 1, true), belum, { k2: 1, k3: 2 }), { setuju: null, daftar: [3], lewati: true });
  });

  it('konfirmasi hanya memuat pilihan guru', () => {
    assert.deepEqual(susunKonfirmasi({}), []);
    assert.deepEqual(susunKonfirmasi({ b: null, a: 4 }), [{ kunci: 'a', siswa_id: 4 }, { kunci: 'b', siswa_id: null }]);
  });
});

describe('hasil perbandingan', () => {
  const hasil = (jenis, sesuai = true, sama = 32) => ({ berkas: jenis.map((j) => ({ jenis: j })), sesuai, sama });

  it('menyebut jenis yang belum dibandingkan', () => {
    assert.equal(ringkasBanding(hasil(['SUMATIF'])), 'Nilai Sumatif sama: 32 murid tanpa perbedaan. SAS belum dibandingkan.');
    assert.equal(ringkasBanding(hasil(['SAS'])), 'Nilai SAS sama: 32 murid tanpa perbedaan. Sumatif belum dibandingkan.');
    assert.equal(ringkasBanding(hasil(['SAS', 'SUMATIF'])), 'Nilai Sumatif dan SAS sama: 32 murid tanpa perbedaan.');
  });

  it('`sama` dihitung per murid, juga saat ada yang berbeda', () => {
    assert.equal(ringkasBanding(hasil(['SUMATIF'], false, 31)), '31 murid tanpa perbedaan. Ada yang perlu diperiksa. SAS belum dibandingkan.');
  });
});

describe('persetujuan dan tombol unduh', () => {
  const pratinjau = (pesan, ids = [1]) => ({
    perlu_setuju: ['NILAI_KOSONG'],
    masalah: [{ kode: 'NILAI_KOSONG', tingkat: 'perlu_setuju', pesan, siswa_ids: ids }],
    murid: [{ keadaan: 'COCOK' }],
  });

  it('centang lama gugur bila isi masalahnya berubah', () => {
    const lama = butirSetuju(pratinjau('2 murid belum punya nilai', [1, 2]))[0].kunci;
    const baru = pratinjau('2 murid belum punya nilai', [1, 3]);
    assert.ok(halanganUnduh({ pratinjau: baru, usang: false, adaDraf: false, centang: new Set([lama]) }));
  });

  it('boleh hanya bila pratinjau baru, tanpa draf, tanpa halangan, dan semua dicentang', () => {
    const p = pratinjau('x');
    const centang = new Set([butirSetuju(p)[0].kunci]);
    const boleh = { pratinjau: p, usang: false, adaDraf: false, centang };
    assert.equal(halanganUnduh(boleh), '');
    assert.ok(halanganUnduh({ ...boleh, usang: true }));
    assert.ok(halanganUnduh({ ...boleh, adaDraf: true }));
    assert.ok(halanganUnduh({ ...boleh, pratinjau: { ...p, masalah: [...p.masalah, { tingkat: 'menghalangi' }] } }));
    assert.ok(halanganUnduh({ ...boleh, pratinjau: { ...p, murid: [{ keadaan: 'TIDAK_ADA' }] } }));
  });

  it('pemeriksaan yang gagal tidak menyuruh menunggu', () => {
    const p = pratinjau('x');
    const usang = { pratinjau: p, usang: true, adaDraf: false, centang: new Set() };
    assert.match(halanganUnduh(usang), /^Tunggu/);
    assert.match(halanganUnduh({ ...usang, gagal: true }), /^Pemeriksaan terakhir gagal.*Periksa lagi/);
  });

  it('`boleh_diisi: false` dari server menahan unduhan', () => {
    const p = { boleh_diisi: false, masalah: [], murid: [], perlu_setuju: [] };
    assert.ok(halanganUnduh({ pratinjau: p, usang: false, adaDraf: false, centang: new Set() }));
  });

  it('peta murid dilengkapi dari pratinjau tanpa menimpa yang sudah ada', () => {
    const peta = new Map([[1, { siswa_id: 1, nama: 'Lama', nisn: '1' }]]);
    const lengkap = lengkapiPeta(peta, {
      murid: [{ siswa_id: 1, nama: 'Lain', nisn: '9' }, { siswa_id: 2, nama: 'Dari baris', nisn: '2' }, { siswa_id: null, nama: null }],
      murid_belum_berpasangan: [{ siswa_id: 3, nama: 'Belum berpasangan', nisn: null }],
    });
    assert.deepEqual([...lengkap].map(([id, m]) => [id, m.nama]), [[1, 'Lama'], [3, 'Belum berpasangan'], [2, 'Dari baris']]);
    assert.equal(lengkapiPeta(peta, undefined), peta);
  });

  it('pesan penolakan diambil dari server, dengan cadangan', () => {
    assert.equal(pesanBerkas({ response: { data: { msg: 'Berkas ini bukan Excel (.xlsx).' } } }, 'x'), 'Berkas ini bukan Excel (.xlsx).');
    assert.equal(pesanBerkas({}, 'cadangan'), 'cadangan');
  });

  it('indeks dari server menyebut nama berkas yang bermasalah', () => {
    const lama = 'Templat ini untuk Kurikulum 2013 atau dari RDM versi lama. Yang didukung sekarang templat Sumatif dan SAS dari RDM versi 4.';
    const galat = (indeks) => ({ response: { data: { kode: 'TEMPLAT_LAMA', msg: lama, indeks } } });
    const nama = ['sumatif.xlsx', 'sas.xlsx'];
    assert.equal(pesanBerkas(galat(1), 'x', nama), `sas.xlsx: ${lama}`);
    assert.equal(pesanBerkas(galat(0), 'x', nama), `sumatif.xlsx: ${lama}`);
    assert.equal(pesanBerkas(galat(undefined), 'x', nama), lama);
    assert.equal(pesanBerkas(galat(5), 'x', nama), lama);
  });

  it('LEMBAR_KOSONG menghalangi unduhan walau tanpa persetujuan', () => {
    const p = { masalah: [{ kode: 'LEMBAR_KOSONG', tingkat: 'menghalangi', pesan: 'x' }], murid: [], perlu_setuju: [] };
    assert.ok(halanganUnduh({ pratinjau: p, usang: false, adaDraf: false, centang: new Set() }));
  });
});
