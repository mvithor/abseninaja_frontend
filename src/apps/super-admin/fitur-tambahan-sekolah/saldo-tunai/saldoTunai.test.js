// Pengembalian saldo tunai murid aktif saat kantin mati: siapa yang boleh tampil, apa yang dikirim, satu kiriman per klik,
// dan hasil yang dilaporkan persis menurut jawaban server.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { InfiniteQueryObserver, MutationObserver, QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  bacaDaftarTunai, bacaHalamanRiwayat, bacaSaklarKantin, cariMurid, hasilGalat, hasilPeriksa, hasilTercatat, pastikanKuitansiBaru,
  pesanGalatDaftar, periksaIsian, teksSaldoBerubah, susunBadan, susunRiwayat, terapkanHasil, totalSaldo,
} from './saldoTunai.js';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

const ANI = Object.freeze({
  siswa_id: '6f0c2c3e-0000-4000-8000-000000000001', sekolah_id: 12, nama_sekolah: 'MTs Contoh', nis: '1001',
  nama_siswa: 'Ani', status: 'aktif', dompet_id: 1, saldo: 25000,
});
const BUDI = Object.freeze({ ...ANI, siswa_id: '6f0c2c3e-0000-4000-8000-000000000002', nis: '1002', nama_siswa: 'Budi', dompet_id: 2, saldo: 7500 });
const ALUMNI = Object.freeze({ ...ANI, siswa_id: '6f0c2c3e-0000-4000-8000-000000000003', nama_siswa: 'Cici', status: 'alumni' });
const SEKOLAH_LAIN = Object.freeze({ ...ANI, siswa_id: '6f0c2c3e-0000-4000-8000-000000000004', nama_siswa: 'Dodi', sekolah_id: 99 });
const KIRIMAN = Object.freeze({
  nomor: 1, dikirimPada: Date.parse('2026-12-29T23:04:00.000Z'), siswaId: ANI.siswa_id, sekolahId: 12, nama: 'Ani', nisn: '1001',
  kuitansi: 'KW-1', nominal: 25000,
});

const SERAHKAN_ANI = 'Tercatat. Serahkan Rp 25.000 tunai kepada Ani.NISN: 1001. Nomor kuitansi: KW-1.';
/** Hanya hasil tercatat yang boleh menyuruh menyerahkan uang. */
const MENYURUH_SERAHKAN = /(^|\. )Serahkan/;

const galatHttp = (status, data) => Object.assign(new Error(`status ${status}`), { response: { status, data } });
const putus = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
/** Baris GET /pengembalian-saldo untuk kiriman Ani, dan bungkus jawabannya. */
const CATATAN_ANI = Object.freeze({
  id: 71, siswa: { nama: 'Ani', nis: '1001' },
  siswa_id: ANI.siswa_id, sekolah_id: 12, status: 'SELESAI', tahap_pg: 'TUNAI_SEKOLAH', referensi_eksternal: 'KW-1', nominal: 25000,
  diputuskan_oleh: 7, diputuskan_pada: '2026-12-29T23:05:00.000Z',
});
const riwayat = (items, total = items.length) => ({ data: { items, pagination: { page: 1, limit: 100, total } } });
/** Baris yang sama, dicatat saat uji berjalan: layar membandingkannya dengan waktu kiriman. */
const catatanKini = (beda = {}) => ({ ...CATATAN_ANI, diputuskan_pada: new Date().toISOString(), ...beda });
const tercatat = (nominal = 25000, beda = {}) => ({ data: { pengembalian: { ...CATATAN_ANI, nominal, ...beda }, dompet: { saldo: 0 } } });
const TERCATAT_BUDI = tercatat(7500, { id: 72, siswa_id: BUDI.siswa_id });

describe('daftar dari server', () => {
  it('hanya murid aktif milik sekolah yang dibuka', () => {
    assert.deepEqual(bacaDaftarTunai({ items: [ANI, ALUMNI, SEKOLAH_LAIN, BUDI] }, 12), [ANI, BUDI]);
    assert.deepEqual(bacaDaftarTunai({ items: [] }, 12), []);
  });

  it('server lama (hanya alumni atau pindah): galat, bukan "kosong"', () => {
    const ambil = () => bacaDaftarTunai({ items: [ALUMNI, { ...ALUMNI, status: 'mutasi_keluar' }] }, 12);
    assert.throws(ambil, (g) => /belum mendukung/.test(pesanGalatDaftar(g)));
  });

  it('jawaban atau saldo yang tidak terbaca: galat, bukan "kosong"', () => {
    for (const data of [undefined, null, {}, { items: null }, '<html>']) assert.throws(() => bacaDaftarTunai(data, 12), /tidak terbaca/);
    for (const saldo of [undefined, null, 0, -1, 1.5, '25000']) {
      assert.throws(() => bacaDaftarTunai({ items: [{ ...ANI, saldo }] }, 12), /tidak terbaca/, String(saldo));
    }
  });

  it('cari nama atau NISN, dan total', () => {
    assert.deepEqual(cariMurid([ANI, BUDI], ' bud '), [BUDI]);
    assert.deepEqual(cariMurid([ANI, { ...BUDI, nis: null }], '1001'), [ANI]);
    assert.equal(cariMurid([ANI, BUDI], '  ').length, 2);
    assert.equal(totalSaldo([ANI, BUDI]), 32500);
  });
});

describe('isian dan badan permintaan', () => {
  it('bukti wajib 3 sampai 100 sesudah dipangkas; catatan paling banyak 500', () => {
    for (const bukti of ['', '   ', ' ab ', 'x'.repeat(101)]) assert.ok(periksaIsian({ bukti, catatan: '' }).bukti, `"${bukti}"`);
    for (const bukti of ['abc', '  abc  ', ` ${'x'.repeat(100)} `]) assert.deepEqual(periksaIsian({ bukti, catatan: '' }), {});
    assert.ok(periksaIsian({ bukti: 'abc', catatan: 'x'.repeat(501) }).catatan);
    assert.deepEqual(periksaIsian({ bukti: 'abc', catatan: ` ${'x'.repeat(500)} ` }), {});
  });

  it('badan membawa saldo yang dikonfirmasi; catatan hanya bila diisi', () => {
    assert.deepEqual(susunBadan({ siswaId: 'a', sekolahId: 12, nominal: 25000, bukti: ' KW-1 ', catatan: '  ' }), {
      siswa_id: 'a', sekolah_id: 12, saldo_dikonfirmasi: 25000, bukti_penyerahan: 'KW-1',
    });
    assert.deepEqual(susunBadan({ siswaId: 'a', sekolahId: 12, nominal: 1, bukti: 'KW-1', catatan: ' ok ' }), {
      siswa_id: 'a', sekolah_id: 12, saldo_dikonfirmasi: 1, bukti_penyerahan: 'KW-1', catatan: 'ok',
    });
  });
});

describe('hasil pencatatan', () => {
  it('tercatat: menyuruh menyerahkan nominal menurut server, lengkap dengan nama, NISN, dan nomor kuitansi; menetap', () => {
    const h = hasilTercatat(tercatat(), KIRIMAN);
    assert.equal(h.judul + h.teks, SERAHKAN_ANI);
    assert.deepEqual([h.jenis, h.menetap, h.warna], ['tercatat', true, 'success']);
    const beda = hasilTercatat(tercatat(30000), KIRIMAN);
    assert.deepEqual([beda.jenis, beda.menetap, beda.warna], ['tercatat', true, 'warning']);
    assert.match(beda.judul, /Serahkan Rp 30\.000 tunai/);
    assert.match(beda.teks, /berbeda dari Rp 25\.000 yang dikonfirmasi/);
  });

  it('2xx yang bukan pencatatan kiriman ini, atau tanpa nominal yang terbaca: belum pasti, bukan berhasil', () => {
    for (const badan of [
      undefined, '<html>', {}, { data: {} }, tercatat('25000'), tercatat(25000, { status: 'GAGAL' }),
      tercatat(25000, { siswa_id: BUDI.siswa_id }), tercatat(25000, { sekolah_id: 99 }), tercatat(25000, { referensi_eksternal: 'KW-9' }), tercatat(25000, { id: undefined }),
    ]) assert.equal(hasilTercatat(badan, KIRIMAN).jenis, 'belum_pasti');
  });

  it('putus, batas waktu, 408, dan 5xx: belum pasti, tanpa kata gagal dan tanpa pesan server', () => {
    const batasWaktu = Object.assign(new Error('timeout'), { code: 'ECONNABORTED' });
    for (const galat of [putus(), batasWaktu, galatHttp(408), galatHttp(500, { msg: 'Terjadi kesalahan pada server.' }), galatHttp(504)]) {
      const h = hasilGalat(galat, KIRIMAN);
      assert.deepEqual([h.jenis, h.menetap, h.tutup], ['belum_pasti', true, true]);
      assert.equal(h.judul, 'Hasil belum pasti. Jangan serahkan uang dulu.');
      assert.match(h.teks, /nomor kuitansi KW-1.*Periksa pencatatan/);
      assert.equal(h.kiriman, KIRIMAN);
      assert.doesNotMatch(h.teks, /gagal|belum tercatat|Terjadi kesalahan/i);
      assert.doesNotMatch(`${h.judul} ${h.teks}`, MENYURUH_SERAHKAN);
    }
  });

  it('penolakan memakai msg server, atau cadangan bila tidak ada', () => {
    for (const [status, kode, tutup] of [
      [409, 'PENGEMBALIAN_SUDAH_DIAJUKAN', true], [409, 'KONFLIK_DATA', undefined],
      [409, 'IDEMPOTENCY_KONFLIK', undefined], [422, 'MURID_MASIH_AKTIF', true], [422, 'DOMPET_NONAKTIF', true],
      [422, 'PENGEMBALIAN_TIDAK_SAH', true], [422, 'PARAMETER_TIDAK_VALID', undefined], [400, undefined, undefined],
    ]) {
      const h = hasilGalat(galatHttp(status, { kode, msg: 'Kalimat server.' }), KIRIMAN);
      assert.match(h.teks, /^Ani: Kalimat server\. .*belum tercatat\. Jangan serahkan uang\./, kode);
      assert.doesNotMatch(h.teks, MENYURUH_SERAHKAN, kode);
      assert.deepEqual([h.jenis, h.tutup], ['ditolak', tutup], kode);
      const cadangan = hasilGalat(galatHttp(status, { kode }), KIRIMAN).teks;
      assert.doesNotMatch(cadangan, /undefined|null|\bAnda\b|\u2014/, kode);
    }
    assert.equal(hasilGalat(galatHttp(422, { kode: 'MURID_MASIH_AKTIF' }), KIRIMAN).segarkanSaklar, true);
  });

  it('SALDO_BERUBAH: kalimat sendiri tanpa msg server, dengan saldo terbaru bila diketahui', () => {
    const h = hasilGalat(galatHttp(409, { kode: 'SALDO_BERUBAH', msg: 'Muat ulang daftar sebelum mencatat.' }), KIRIMAN);
    const lanjutan = 'Pengembalian ini belum tercatat. Jangan serahkan uang. Periksa nominalnya, lalu konfirmasi lagi.';
    assert.deepEqual([h.jenis, h.periksaUlang, h.teks], ['ditolak', true, `Ani: Saldo berubah dari Rp 25.000. ${lanjutan}`]);
    assert.equal(teksSaldoBerubah(KIRIMAN, 12345), `Ani: Saldo berubah dari Rp 25.000 menjadi Rp 12.345. ${lanjutan}`);
    for (const saldo of [undefined, null, 0, 25000]) assert.equal(teksSaldoBerubah(KIRIMAN, saldo), h.teks, String(saldo));
  });

  it('SALDO_KOSONG: jangan serahkan uang, kemungkinan sudah dicatat petugas lain, bukan "belum tercatat", dan menunjuk riwayat', () => {
    const { teks } = hasilGalat(galatHttp(422, { kode: 'SALDO_KOSONG', msg: 'Saldo dompet murid sudah Rp0.' }), KIRIMAN);
    assert.match(teks, /Saldo dompet murid sudah Rp 0\. Jangan serahkan uang\. .*sudah dicatat petugas lain/);
    assert.match(teks, /Lihat "Riwayat pengembalian tunai"\./);
    assert.doesNotMatch(teks, /belum tercatat/i);
  });

  it('SISWA_TIDAK_DITEMUKAN memakai kata murid, bukan kalimat server', () => {
    const h = hasilGalat(galatHttp(404, { kode: 'SISWA_TIDAK_DITEMUKAN', msg: 'Siswa tidak ditemukan.' }), KIRIMAN);
    assert.equal(h.teks, 'Ani: Murid tidak ditemukan. Pengembalian ini belum tercatat. Jangan serahkan uang.');
    assert.equal(h.tutup, true);
  });

  it('hasil menetap disimpan per kiriman: kiriman berikutnya untuk murid yang sama tidak menggusurnya', () => {
    const kedua = { ...KIRIMAN, nomor: 2, kuitansi: 'KW-2' };
    const pasti1 = hasilGalat(putus(), KIRIMAN);
    const pasti2 = hasilGalat(putus(), kedua);
    const kosong = hasilGalat(galatHttp(422, { kode: 'SALDO_KOSONG' }), { ...KIRIMAN, nomor: 3 });
    const ani1 = hasilTercatat(tercatat(), KIRIMAN);
    const ani2 = hasilTercatat(tercatat(25000, { id: 73, referensi_eksternal: 'KW-2' }), kedua);
    const tambah = (daftar, baru) => terapkanHasil({ hasil: daftar, tuntas: [] }, baru).hasil;
    assert.deepEqual(tambah([pasti1], pasti2), [pasti2, pasti1]);
    assert.deepEqual(tambah([pasti1], ani2), [ani2, pasti1]);
    assert.deepEqual(tambah([ani1], ani2), [ani2, ani1]);
    assert.deepEqual(tambah([ani1], pasti2), [pasti2, ani1]);
    assert.deepEqual(tambah([pasti2, pasti1], ani1), [ani1, pasti2], 'hasil baru kiriman yang sama menggantikan');
    assert.deepEqual(tambah([pasti1], kosong), [kosong, pasti1]);
    assert.deepEqual(tambah([kosong, pasti1], pasti2), [pasti2, pasti1], 'penolakan tidak menetap');
  });

  it('sekali tercatat: semua yang belum pasti untuk murid dan nomor kuitansi itu selesai; murid atau nomor lain tidak', () => {
    const pasti = (nomor, beda = {}) => hasilGalat(putus(), { ...KIRIMAN, nomor, ...beda });
    const terlihat = hasilPeriksa(riwayat([]), { ...KIRIMAN, nomor: 2 }, 7);
    const lain = [pasti(3, { kuitansi: 'KW-2' }), pasti(4, { siswaId: BUDI.siswa_id })];
    const ani = hasilTercatat(tercatat(), { ...KIRIMAN, nomor: 5 });
    assert.deepEqual(terapkanHasil({ hasil: [pasti(1), terlihat, ...lain], tuntas: [] }, ani), {
      hasil: [ani, ...lain], tuntas: [{ idTercatat: 71, siswaId: ANI.siswa_id, kuitansi: 'KW-1' }],
    });
  });

  it('catatan server yang sudah tuntas tidak menyuruh menyerahkan uang lagi, baik kartunya masih tampil maupun sudah ditutup', () => {
    const ani = hasilTercatat(tercatat(), KIRIMAN);
    const { tuntas } = terapkanHasil({ hasil: [], tuntas: [] }, ani);
    const kedua = { ...KIRIMAN, nomor: 2 };
    for (const susulan of [hasilPeriksa(riwayat([CATATAN_ANI]), kedua, 7), hasilTercatat(tercatat(), kedua), hasilGalat(putus(), kedua)]) {
      assert.deepEqual(terapkanHasil({ hasil: [ani], tuntas }, susulan), { hasil: [ani], tuntas });
      const { hasil: [ulangan, ...sisa], tuntas: tetap } = terapkanHasil({ hasil: [], tuntas }, susulan);
      assert.deepEqual([ulangan.jenis, ulangan.kiriman, sisa, tetap], ['sudah_tuntas', undefined, [], tuntas]);
      assert.equal(ulangan.judul, 'Sudah tercatat sebelumnya. Jangan serahkan uang lagi.');
      assert.doesNotMatch(`${ulangan.judul} ${ulangan.teks}`, MENYURUH_SERAHKAN);
    }
    const budi = hasilTercatat(TERCATAT_BUDI, { ...KIRIMAN, nomor: 3, siswaId: BUDI.siswa_id, nama: 'Budi', nominal: 7500 });
    assert.deepEqual(terapkanHasil({ hasil: [], tuntas }, budi).hasil, [budi], 'nomor kuitansi sama milik murid lain');
    const kosong = hasilGalat(galatHttp(422, { kode: 'SALDO_KOSONG' }), kedua);
    assert.deepEqual(terapkanHasil({ hasil: [], tuntas }, kosong).hasil, [kosong], 'penolakan tetap terbaca');
  });

  it('periksa, ketemu: serahkan bila belum, jangan dua kali', () => {
    for (const userId of [7, '7']) {
      const h = hasilPeriksa(riwayat([CATATAN_ANI], 500), KIRIMAN, userId);
      assert.deepEqual([h.jenis, h.menetap, h.warna, h.kiriman, h.idTercatat], ['tercatat', true, 'success', undefined, 71]);
      assert.equal(h.judul, 'Sudah tercatat. Serahkan Rp 25.000 tunai kepada Ani bila belum diserahkan.');
      assert.match(h.teks, /NISN: 1001\. Nomor kuitansi: KW-1\. Tercatat 30 Des 2026.* WIB\. Jangan serahkan dua kali\./);
    }
  });

  it('nomor kuitansi yang hanya berbeda huruf besar kecil atau spasi: catatan yang sama, dengan syarat petugas dan nominal tetap', () => {
    for (const nomor of ['kw-1', ' KW-1  ']) {
      const baris = { ...CATATAN_ANI, referensi_eksternal: nomor };
      assert.equal(hasilPeriksa(riwayat([baris]), KIRIMAN, 7).jenis, 'tercatat', nomor);
      for (const beda of [{ diputuskan_oleh: 8 }, { nominal: 1 }]) {
        assert.equal(hasilPeriksa(riwayat([{ ...baris, ...beda }]), KIRIMAN, 7).jenis, 'petugas_lain', nomor);
      }
    }
    const berspasi = { ...KIRIMAN, kuitansi: 'KW  001 a' };
    assert.equal(hasilPeriksa(riwayat([{ ...CATATAN_ANI, referensi_eksternal: 'kw 001 A' }]), berspasi, 7).jenis, 'tercatat');
    assert.equal(hasilPeriksa(riwayat([{ ...CATATAN_ANI, referensi_eksternal: 'kw001a' }]), berspasi, 7).jenis, 'belum_terlihat', 'spasi tetap berarti');
    // Kartu belum pasti dan penjaga satu perintah memakai banding yang sama.
    const kecil = { ...KIRIMAN, nomor: 2, kuitansi: 'kw-1' };
    const keadaan = terapkanHasil({ hasil: [hasilGalat(putus(), KIRIMAN)], tuntas: [] }, hasilTercatat(tercatat(25000, { referensi_eksternal: 'kw-1' }), kecil));
    assert.deepEqual(keadaan.hasil.map(({ jenis }) => jenis), ['tercatat']);
    assert.equal(terapkanHasil({ ...keadaan, hasil: [] }, hasilGalat(putus(), KIRIMAN)).hasil[0].jenis, 'sudah_tuntas');
  });

  it('periksa, nomor kuitansi sama tetapi petugas atau nominal lain: sudah dicatat petugas lain, jangan serahkan uang', () => {
    for (const beda of [{ diputuskan_oleh: 8 }, { diputuskan_oleh: null }, { nominal: 30000 }, { nominal: '25000' }]) {
      const h = hasilPeriksa(riwayat([{ ...CATATAN_ANI, ...beda }]), KIRIMAN, 7);
      assert.deepEqual([h.jenis, h.menetap, h.kiriman], ['petugas_lain', true, undefined], JSON.stringify(beda));
      assert.equal(h.judul, 'Sudah dicatat petugas lain. Jangan serahkan uang.');
      assert.doesNotMatch(`${h.judul} ${h.teks}`, MENYURUH_SERAHKAN);
    }
  });

  it('periksa, id user sendiri tidak diketahui: belum pasti, tidak pernah menyuruh menyerahkan uang', () => {
    for (const userId of [undefined, null, '', 'u-7', 0]) {
      for (const oleh of [7, null, 0]) {
        const h = hasilPeriksa(riwayat([{ ...CATATAN_ANI, diputuskan_oleh: oleh }]), KIRIMAN, userId);
        assert.deepEqual([h.jenis, h.kiriman], ['belum_pasti', KIRIMAN], String(userId));
        assert.match(h.teks, /akun yang sedang masuk tidak dikenali/);
      }
      assert.equal(hasilPeriksa(riwayat([]), KIRIMAN, userId).jenis, 'belum_terlihat');
    }
  });

  it('periksa, catatan yang jelas lebih lama daripada kiriman bukan buktinya; selisih jam kecil ditoleransi', () => {
    const pada = (menit) => ({ ...CATATAN_ANI, diputuskan_pada: new Date(KIRIMAN.dikirimPada + menit * 60000).toISOString() });
    const lama = hasilPeriksa(riwayat([pada(-6)]), KIRIMAN, 7);
    assert.deepEqual([lama.jenis, lama.kiriman], ['belum_pasti', KIRIMAN]);
    assert.match(lama.teks, /lebih lama daripada kiriman ini .*bukan bukti kiriman ini/);
    assert.doesNotMatch(`${lama.judul} ${lama.teks}`, MENYURUH_SERAHKAN);
    for (const menit of [-4, 0, 600]) assert.equal(hasilPeriksa(riwayat([pada(menit)]), KIRIMAN, 7).jenis, 'tercatat', String(menit));
    assert.equal(hasilPeriksa(riwayat([pada(-6), pada(1)]), KIRIMAN, 7).jenis, 'tercatat');
    for (const waktu of [null, 'x']) {
      const h = hasilPeriksa(riwayat([{ ...CATATAN_ANI, diputuskan_pada: waktu }]), KIRIMAN, 7);
      assert.equal(h.jenis, 'belum_pasti');
      assert.match(h.teks, /Waktu pencatatannya tidak terbaca/);
    }
  });

  it('periksa, baris yang tidak sama persis bukan catatannya; "belum terlihat" hanya bila semua baris termuat, dan tidak final', () => {
    for (const beda of [
      { siswa_id: BUDI.siswa_id }, { sekolah_id: 99 }, { tahap_pg: 'SELESAI_MANUAL' }, { status: 'GAGAL' },
      { referensi_eksternal: 'KW-10' }, { referensi_eksternal: null },
    ]) {
      const items = [{ ...CATATAN_ANI, ...beda }];
      const h = hasilPeriksa(riwayat(items), KIRIMAN, 7);
      assert.deepEqual([h.jenis, h.menetap, h.kiriman], ['belum_terlihat', true, KIRIMAN], JSON.stringify(beda));
      assert.equal(h.judul, 'Belum terlihat tercatat. Jangan serahkan uang kepada Ani.');
      assert.match(h.teks, /mungkin masih berjalan\. Periksa lagi sebelum mengulang\./);
      assert.equal(hasilPeriksa(riwayat(items, 2), KIRIMAN, 7).jenis, 'belum_pasti', 'masih ada halaman lain');
    }
    assert.equal(hasilPeriksa(riwayat([]), KIRIMAN, 7).jenis, 'belum_terlihat');
  });

  it('periksa, jawaban tidak terbaca: tetap belum pasti', () => {
    for (const badan of [undefined, '<html>', {}, { data: { items: [] } }, riwayat([{ ...CATATAN_ANI, id: null }])]) {
      const h = hasilPeriksa(badan, KIRIMAN, 7);
      assert.equal(h.jenis, 'belum_pasti');
      assert.match(h.judul, /Jangan serahkan uang/);
    }
  });
});

describe('nomor kuitansi sebelum dikirim', () => {
  /** Memeriksa halaman-halaman server; halaman di luar daftar gagal. @returns teks penolakan, atau null bila lolos. */
  const periksaHalaman = async (...halaman) => {
    const diminta = [];
    const teks = await pastikanKuitansiBaru(async (ke) => {
      diminta.push(ke);
      if (halaman.length < ke) throw putus();
      return halaman[ke - 1];
    }, KIRIMAN).then(() => null, (galat) => hasilGalat(galat, KIRIMAN).teks);
    return { teks, diminta };
  };
  const alasan = async (badan) => (await periksaHalaman(badan)).teks;
  const transfer = (jumlah) => Array.from({ length: jumlah }, () => ({ ...CATATAN_ANI, tahap_pg: 'SELESAI_MANUAL', kode_bank: '014' }));

  it('belum pernah tercatat untuk murid itu di sekolah itu: lolos', async () => {
    assert.equal(await alasan(riwayat([])), null);
    for (const beda of [
      { referensi_eksternal: 'KW-10' }, { siswa_id: BUDI.siswa_id }, { sekolah_id: 99 }, { tahap_pg: 'SELESAI_MANUAL', kode_bank: '014' },
    ]) assert.equal(await alasan(riwayat([{ ...CATATAN_ANI, ...beda }])), null, JSON.stringify(beda));
  });

  it('sudah tercatat, menurut kolom mana pun yang dipakai server: ditolak dengan waktunya', async () => {
    for (const beda of [{}, { referensi_eksternal: null, bukti_manual: 'KW-1' }, { tahap_pg: null, kode_bank: 'TUNAI_SEKOLAH' }, { status: 'GAGAL' }]) {
      const teks = await alasan(riwayat([{ ...CATATAN_ANI, ...beda }], 500));
      assert.match(teks, /KW-1 sudah tercatat untuk Ani pada 30 Des 2026.* WIB\. .*belum dikirim\. Jangan serahkan uang\./, JSON.stringify(beda));
    }
  });

  it('hanya berbeda huruf besar kecil atau spasi: tetap ditolak, dan menyebut nomor yang sudah tercatat', async () => {
    for (const beda of [{ referensi_eksternal: 'kw-1' }, { referensi_eksternal: null, bukti_manual: ' Kw-1 ' }, { referensi_eksternal: 'LAIN', bukti_manual: 'kw-1' }]) {
      assert.match(await alasan(riwayat([{ ...CATATAN_ANI, ...beda }])), /Nomor kuitansi +kw-1 +sudah tercatat untuk Ani/i, JSON.stringify(beda));
    }
  });

  it('jawaban tidak terbaca atau tidak lengkap: gagal diperiksa, bukan "belum pernah"', async () => {
    for (const badan of [undefined, '<html>', {}, { data: { items: [] } }, riwayat([], 1)]) {
      assert.match(await alasan(badan), /gagal diperiksa\. Coba lagi\. .*belum dikirim\. Jangan serahkan uang\./);
    }
  });

  it('lebih dari satu halaman: diperiksa sampai lengkap, berhenti saat ketemu, dan ditolak bila satu halaman gagal', async () => {
    const penuh = riwayat(transfer(100), 201);
    assert.deepEqual(await periksaHalaman(penuh, penuh, riwayat(transfer(1), 201)), { teks: null, diminta: [1, 2, 3] });
    const ketemu = await periksaHalaman(penuh, riwayat([CATATAN_ANI, ...transfer(99)], 201), penuh);
    assert.match(ketemu.teks, /KW-1 sudah tercatat/);
    assert.deepEqual(ketemu.diminta, [1, 2]);
    for (const [halaman, diminta] of [[[penuh, penuh], [1, 2, 3]], [[penuh, riwayat([], 201), penuh], [1, 2]]]) {
      const gagal = await periksaHalaman(...halaman);
      assert.match(gagal.teks, /gagal diperiksa\. Coba lagi\./);
      assert.deepEqual(gagal.diminta, diminta);
    }
  });

  it('batas 10 halaman: tepat 1.000 masih diperiksa, lebih dari itu ditolak dengan alasan yang jelas', async () => {
    const halaman = (total) => Array.from({ length: 10 }, () => riwayat(transfer(100), total));
    assert.deepEqual(await periksaHalaman(...halaman(1000)), { teks: null, diminta: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] });
    const lebih = await periksaHalaman(...halaman(1001));
    assert.match(lebih.teks, /lebih dari 1\.000 pengembalian .*Mencoba lagi tidak membantu.*belum dikirim\. Jangan serahkan uang\./);
    assert.deepEqual(lebih.diminta, [1], 'tidak menghabiskan permintaan untuk hasil yang pasti tidak lengkap');
  });
});

let m;
before(async () => {
  m = await muatModulUji(
    {
      layar: 'src/apps/super-admin/fitur-tambahan-sekolah/saldo-tunai/PengembalianSaldoTunai.jsx',
      riwayat: 'src/apps/super-admin/fitur-tambahan-sekolah/saldo-tunai/RiwayatPengembalianTunai.jsx',
      halaman: 'src/views/apps/super-admin/fitur-tambahan-sekolah/FiturTambahanEdit.jsx',
      sesi: 'src/utils/cacheSesi.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.get(...a), post: (...a) => globalThis.__uji.post(...a) };',
      },
    },
  );
});
const pembersih = [];
after(() => pembersih.forEach((fn) => fn()));

const tunggu = () => new Promise((selesai) => { setTimeout(selesai, 15); });

/** Layar dengan kueri dan mutasi TanStack sungguhan; hanya klien HTTP yang ditiru. `server` dapat diganti di tengah uji. */
function pasang(props = {}, { items = [ANI, BUDI], ambil = null } = {}) {
  // Simpanan kiriman hidup di luar komponen: tiap uji mulai dengan sesi baru.
  m.sesi.naikkanGenerasiSesi();
  const qc = new QueryClient();
  const server = { items, get: ambil, riwayat: async () => ({ data: riwayat([]) }), post: async () => ({ data: tercatat() }) };
  const get = [];
  const periksa = [];
  const post = [];
  const usang = [];
  const asli = qc.invalidateQueries.bind(qc);
  qc.invalidateQueries = (saringan) => { usang.push(saringan.queryKey[0]); return asli(saringan); };
  let kueri;
  let mutasi;
  globalThis.__uji = {
    queryClient: qc,
    state: { user: { userId: 7 }, customizer: {} },
    get: async (...a) => {
      if (a[0].endsWith('/pengembalian-saldo')) { periksa.push(a); return server.riwayat(a[1].params.page); }
      get.push(a);
      return server.get ? server.get() : { data: { data: { biaya_transfer: 2500, items: server.items } } };
    },
    post: (...a) => { post.push(a); return server.post(...a); },
    useQuery: (opsi) => {
      const lengkap = { ...opsi, retry: false };
      if (!kueri) {
        kueri = new QueryObserver(qc, lengkap);
        pembersih.push(kueri.subscribe(() => {}), () => qc.clear());
      } else kueri.setOptions(lengkap);
      return kueri.getCurrentResult();
    },
    useMutation: (opsi) => {
      mutasi ??= new MutationObserver(qc, opsi);
      mutasi.setOptions(opsi);
      return { mutate: (v) => { mutasi.mutate(v).catch(() => {}); }, isPending: mutasi.getCurrentResult().isPending };
    },
  };
  let layar = renderDangkal(m.layar.default, { sekolahId: 12, saklar: 'mati', versiSaklar: 'a', ...props });
  const pohon = () => layar.render();
  const dialog = () => cariNama(pohon(), 'DialogPengembalianTunai')?.props;
  const s = {
    server, get, periksa, post, usang, pohon, dialog,
    tinggalkan: () => { layar.bongkar(); kueri.destroy(); kueri = undefined; mutasi = undefined; },
    bukaLagi: (baru = {}) => {
      layar = renderDangkal(m.layar.default, { sekolahId: 12, saklar: 'mati', versiSaklar: 'a', ...props, ...baru });
      return tunggu();
    },
    ubahProps: (baru) => layar.render({ sekolahId: 12, saklar: 'mati', versiSaklar: 'a', ...props, ...baru }),
    tabel: () => cariNama(pohon(), 'TabelSaldoTunai')?.props.murid,
    peringatan: () => cariSemua(pohon(), (el, n) => n === 'Alert' && el.props.onClose).map((el) => [el.props.severity, teksPohon(el)]),
    buka: async (murid = ANI) => {
      cariNama(pohon(), 'TabelSaldoTunai').props.onCatat(murid);
      pohon();
      await tunggu();
      return dialog();
    },
    setujui: () => { dialog().onSetujui(true); return dialog(); },
    kirim: async () => {
      s.setujui().onKirim({ bukti: 'KW-1', catatan: '' });
      await tunggu();
    },
  };
  return s;
}
const siapkan = async (...argumen) => {
  const s = pasang(...argumen);
  await tunggu();
  return s;
};

describe('layar: kapan tampil', () => {
  it('kantin menyala: tidak ada bagian dan tidak ada GET', async () => {
    const s = await siapkan({ saklar: 'menyala' });
    assert.equal(s.pohon(), null);
    assert.equal(s.get.length, 0);
  });

  it('kantin mati: satu GET berisi jenis dan sekolah; murid lain disaring', async () => {
    const s = await siapkan({}, { items: [ANI, ALUMNI, SEKOLAH_LAIN] });
    assert.deepEqual(s.tabel(), [ANI]);
    assert.equal(s.get.length, 1);
    assert.equal(s.get[0][0], '/api/v1/super-admin/kantin/pengembalian-saldo/tunai-kecil');
    assert.deepEqual(s.get[0][1].params, { jenis: 'aktif_kantin_mati', sekolah_id: 12 });
  });

  it('saklar dinyalakan lalu dimatikan lagi: bagian hilang, lalu daftar diambil ulang', async () => {
    const s = await siapkan();
    assert.equal(s.ubahProps({ saklar: 'menyala', versiSaklar: 'b' }), null);
    s.server.items = [BUDI];
    s.ubahProps({ saklar: 'mati', versiSaklar: 'c' });
    assert.equal(s.tabel(), undefined, 'daftar lama tidak dipakai');
    await tunggu();
    assert.deepEqual(s.tabel(), [BUDI]);
    assert.equal(s.get.length, 2);
  });

  it('kosong dan galat dibedakan; galat punya tombol coba lagi', async () => {
    const kosong = await siapkan({}, { items: [] });
    assert.match(teksPohon(kosong.pohon()), /Tidak ada saldo murid yang perlu dikembalikan di sekolah ini\./);
    const s = await siapkan({}, { ambil: () => { throw putus(); } });
    assert.doesNotMatch(teksPohon(s.pohon()), /Tidak ada saldo/);
    const galat = cariSemua(s.pohon(), (el, n) => n === 'Alert' && el.props.severity === 'error')[0];
    s.server.get = null;
    galat.props.action.props.onClick();
    await tunggu();
    assert.deepEqual(s.tabel(), [ANI, BUDI]);
  });

  it('tanpa baris kantin: daftar tetap diminta, bagian tampil hanya bila ada murid aktif bersaldo atau daftarnya gagal', async () => {
    const ada = await siapkan({ saklar: 'tanpa_baris' });
    assert.deepEqual(ada.tabel(), [ANI, BUDI]);
    await ada.buka();
    ada.server.items = [];
    await ada.kirim();
    assert.equal(ada.post.length, 1);
    assert.equal(cariNama(ada.pohon(), 'ParentCard'), null);
    assert.equal(ada.peringatan().length, 1, 'hasil tetap tampil');
    const gagal = await siapkan({ saklar: 'tanpa_baris' }, { ambil: () => { throw putus(); } });
    const galat = cariSemua(gagal.pohon(), (el, n) => n === 'Alert' && el.props.severity === 'error')[0];
    assert.match(teksPohon(galat), /gagal dimuat/);
    let jawab;
    gagal.server.get = () => new Promise((selesai) => { jawab = selesai; });
    galat.props.action.props.onClick();
    await tunggu();
    assert.ok(cariNama(gagal.pohon(), 'ParentCard'), 'tetap tampil selama dicoba lagi');
    jawab({ data: { data: { items: [ANI] } } });
    await tunggu();
    assert.deepEqual(gagal.tabel(), [ANI]);
    const kosong = await siapkan({ saklar: 'tanpa_baris' }, { items: [] });
    assert.deepEqual([kosong.pohon(), kosong.get.length], [null, 1]);
    const tidakTahu = await siapkan({ saklar: null });
    assert.deepEqual([tidakTahu.pohon(), tidakTahu.get.length], [null, 0]);
  });

  it('halaman saklar: mengikuti data server, dan dipasang ulang per sekolah', () => {
    const render = (id, jawaban) => {
      globalThis.__uji = {
        queryClient: new QueryClient(), params: { id }, state: { user: {} },
        useQuery: () => ({ isLoading: false, isError: false, error: null, ...jawaban }),
        useMutation: () => ({ mutate: () => {}, isPending: false }),
      };
      const pohon = renderDangkal(m.halaman.default, {}).render();
      adaRiwayat = cariNama(pohon, 'RiwayatPengembalianTunai')?.props.sekolahId;
      return cariNama(pohon, 'PengembalianSaldoTunai');
    };
    let adaRiwayat;
    const kantin = (enabled) => ({ data: { data: [{ fitur_key: 'kantin', enabled, updated_at: 'x' }] } });
    const mandiri = galatHttp(409, { kode: 'SEKOLAH_MANDIRI' });
    assert.equal(render('12', kantin(false)).props.saklar, 'mati');
    assert.equal(adaRiwayat, 12, 'riwayat: mati');
    assert.equal(render('12', kantin(true)).props.saklar, 'menyala');
    assert.equal(adaRiwayat, 12, 'riwayat: menyala');
    assert.equal(render('12', { data: { data: [] } }).props.saklar, 'tanpa_baris');
    assert.equal(adaRiwayat, 12, 'riwayat: tanpa_baris');
    assert.equal(render('12', { data: undefined }).props.saklar, null);
    assert.equal(render('12', { data: undefined, isError: true, error: mandiri }).props.saklar, null);
    assert.equal(adaRiwayat, undefined, 'sekolah mandiri: tanpa riwayat');
    assert.equal(bacaSaklarKantin([], true), null);
    assert.notEqual(render('12', kantin(false)).key, render('99', kantin(false)).key);
  });
});

describe('layar: mencatat pengembalian', () => {
  it('dialog memakai saldo terbaru, bukan saldo di tabel', async () => {
    const s = await siapkan();
    s.server.items = [{ ...ANI, saldo: 40000 }, BUDI];
    const d = await s.buka();
    assert.deepEqual([d.tahap, d.murid.saldo], ['siap', 40000]);
    d.onKirim({ bukti: 'KW-1', catatan: '' });
    await tunggu();
    assert.equal(s.post.length, 0, 'belum disetujui');
    await s.kirim();
    assert.equal(s.post[0][1].saldo_dikonfirmasi, 40000);
  });

  it('murid sudah tidak di daftar atau pemeriksaan gagal: tidak dapat dikirim', async () => {
    const s = await siapkan();
    s.server.items = [BUDI];
    const d = await s.buka();
    assert.deepEqual([d.tahap, d.murid], ['siap', null]);
    assert.ok(s.usang.includes('fitur-sekolah'));
    await s.kirim();
    const t = await siapkan();
    t.server.get = () => { throw putus(); };
    assert.equal((await t.buka()).tahap, 'gagal');
    await t.kirim();
    assert.equal(s.post.length + t.post.length, 0);
  });

  it('badan POST tepat, klik ganda satu POST, dan hasil menyebut nama serta nominal; daftar disegarkan', async () => {
    const s = await siapkan();
    await s.buka();
    const { onKirim } = s.setujui();
    // Dipangkas, selain itu persis seperti diketik.
    onKirim({ bukti: ' KW-1 ', catatan: '' });
    onKirim({ bukti: ' KW-1 ', catatan: '' });
    s.server.items = [BUDI];
    await tunggu();
    assert.equal(s.post.length, 1);
    assert.deepEqual(s.post[0].slice(0, 2), [
      '/api/v1/super-admin/kantin/pengembalian-saldo/tunai-kecil',
      { siswa_id: ANI.siswa_id, sekolah_id: 12, saldo_dikonfirmasi: 25000, bukti_penyerahan: 'KW-1' },
    ]);
    assert.deepEqual(s.peringatan(), [['success', SERAHKAN_ANI]]);
    assert.equal(s.dialog(), undefined);
    assert.deepEqual(s.tabel(), [BUDI]);
  });

  it('nominal jawaban berbeda: peringatan yang bertahan sesudah murid lain dicatat', async () => {
    const s = await siapkan();
    s.server.post = async () => ({ data: tercatat(30000) });
    await s.buka();
    await s.kirim();
    assert.match(s.peringatan()[0][1], /Serahkan Rp 30\.000 tunai kepada Ani\..*berbeda dari Rp 25\.000/);
    s.server.post = async () => ({ data: TERCATAT_BUDI });
    await s.buka(BUDI);
    await s.kirim();
    assert.deepEqual(s.peringatan().map(([warna]) => warna), ['success', 'warning']);
  });

  it('hasil belum pasti: satu POST tanpa ulang otomatis, peringatan menetap, daftar disegarkan', async () => {
    const s = await siapkan();
    s.server.post = async () => { throw putus(); };
    await s.buka();
    const sebelum = s.get.length;
    await s.kirim();
    assert.equal(s.post.length, 1);
    assert.match(s.peringatan()[0][1], /belum pasti/i);
    assert.equal(s.periksa.length, 1, 'hanya pemeriksaan nomor kuitansi sebelum POST');
    assert.equal(s.get.length, sebelum + 1);
    // Peringatan tetap ada walau kantin dinyalakan kembali.
    s.ubahProps({ saklar: 'menyala' });
    assert.equal(s.peringatan().length, 1);
    assert.equal(s.tabel(), undefined);
  });

  it('selagi mengirim: dialog sibuk dan tetap menampilkan murid yang dikirim', async () => {
    const s = await siapkan();
    let jawab;
    s.server.post = () => new Promise((selesai) => { jawab = selesai; });
    await s.buka();
    await s.kirim();
    s.server.items = [BUDI];
    await globalThis.__uji.queryClient.refetchQueries();
    assert.deepEqual([s.dialog().sibuk, s.dialog().murid.nama_siswa], [true, 'Ani']);
    s.ubahProps({ saklar: 'menyala' });
    assert.equal(s.dialog().sibuk, true, 'tidak hilang sebelum ada jawaban');
    jawab({ data: tercatat() });
    await tunggu();
    assert.equal(s.dialog(), undefined);
    assert.equal(s.peringatan()[0][0], 'success');
  });

  it('nomor kuitansi diperiksa dulu: sudah tercatat atau gagal diperiksa, tidak ada POST dan dialog menjelaskan', async () => {
    const s = await siapkan();
    await s.buka();
    s.server.riwayat = async () => ({ data: riwayat([CATATAN_ANI]) });
    await s.kirim();
    assert.deepEqual(s.periksa.map(([url, opsi]) => [url, opsi.params]), [
      ['/api/v1/super-admin/kantin/pengembalian-saldo', { siswa_id: ANI.siswa_id, sekolah_id: 12, page: 1, limit: 100 }],
    ]);
    assert.match(s.dialog().galat, /KW-1 sudah tercatat untuk Ani/);
    assert.equal(s.dialog().sibuk, false);
    s.server.riwayat = async () => { throw putus(); };
    await s.kirim();
    assert.match(s.dialog().galat, /gagal diperiksa\. Coba lagi\./);
    assert.deepEqual([s.post.length, s.peringatan()], [0, []]);
    s.server.riwayat = async () => ({ data: riwayat([]) });
    await s.kirim();
    assert.deepEqual([s.post.length, s.peringatan()], [1, [['success', SERAHKAN_ANI]]]);
  });

  it('riwayat 101 baris: halaman kedua diperiksa, lalu dikirim', async () => {
    const s = await siapkan();
    await s.buka();
    const transfer = Array.from({ length: 101 }, (_, i) => ({ ...CATATAN_ANI, id: 100 + i, tahap_pg: 'SELESAI_MANUAL' }));
    s.server.riwayat = async (page) => ({ data: riwayat(page === 1 ? transfer.slice(0, 100) : transfer.slice(100), 101) });
    await s.kirim();
    assert.deepEqual(s.periksa.map(([, opsi]) => [opsi.params.page, opsi.params.siswa_id]), [[1, ANI.siswa_id], [2, ANI.siswa_id]]);
    assert.deepEqual([s.post.length, s.peringatan()], [1, [['success', SERAHKAN_ANI]]]);
  });

  it('halaman ditinggalkan selagi nomor kuitansi diperiksa: penolakannya menunggu di halaman', async () => {
    const s = await siapkan();
    await s.buka();
    let jawab;
    s.server.riwayat = () => new Promise((selesai) => { jawab = selesai; });
    await s.kirim();
    s.tinggalkan();
    jawab({ data: riwayat([CATATAN_ANI]) });
    await tunggu();
    await s.bukaLagi();
    assert.equal(s.post.length, 0);
    assert.match(s.peringatan()[0][1], /sudah tercatat .*belum dikirim\. Jangan serahkan uang\./);
  });

  it('konflik: dialog tetap terbuka dengan pesan dan dapat dikirim lagi; MURID_MASIH_AKTIF menyegarkan saklar', async () => {
    const s = await siapkan();
    s.server.post = async () => { throw galatHttp(409, { kode: 'KONFLIK_DATA', msg: 'Sedang diproses.' }); };
    await s.buka();
    await s.kirim();
    assert.match(s.dialog().galat, /Sedang diproses\./);
    assert.ok(!s.usang.includes('fitur-sekolah'));
    s.server.post = async () => { throw galatHttp(422, { kode: 'MURID_MASIH_AKTIF', msg: 'Kantin menyala.' }); };
    await s.kirim();
    assert.equal(s.post.length, 2);
    assert.equal(s.dialog(), undefined);
    assert.ok(s.usang.includes('fitur-sekolah'));
    assert.match(s.peringatan()[0][1], /Kantin menyala\./);
  });

  it('sesi berganti: konfirmasi tidak terkirim, dan jawaban sesi lama tidak tampil atau menyentuh cache', async () => {
    const s = await siapkan();
    await s.buka();
    m.sesi.naikkanGenerasiSesi();
    await s.kirim();
    assert.equal(s.post.length, 0);
    assert.equal(s.dialog(), undefined);
    let jawab;
    s.server.post = () => new Promise((selesai) => { jawab = selesai; });
    await s.buka();
    await s.kirim();
    assert.equal(s.post[0][2].sesiMasihSama(), true);
    m.sesi.naikkanGenerasiSesi();
    assert.equal(s.post[0][2].sesiMasihSama(), false);
    jawab({ data: tercatat() });
    await tunggu();
    assert.deepEqual([s.peringatan(), s.usang, s.dialog()], [[], [], undefined]);
  });

  it('SALDO_BERUBAH: tidak ada yang tercatat, saldo dimuat ulang, dan nominal harus dikonfirmasi lagi', async () => {
    const s = await siapkan();
    await s.buka();
    s.server.post = async () => { throw galatHttp(409, { kode: 'SALDO_BERUBAH', msg: 'Saldo murid berubah.' }); };
    s.server.items = [{ ...ANI, saldo: 20000 }, BUDI];
    const sebelum = s.get.length;
    await s.kirim();
    const d = s.dialog();
    assert.deepEqual([d.tahap, d.murid.saldo, d.disetujui, d.sibuk], ['siap', 20000, false, false]);
    assert.match(d.galat, /^Ani: Saldo berubah dari Rp 25\.000 menjadi Rp 20\.000\. .*belum tercatat\. Jangan serahkan uang\..*konfirmasi lagi\.$/);
    assert.equal(s.get.length, sebelum + 1);
    d.onKirim({ bukti: 'KW-1', catatan: '' });
    await tunggu();
    assert.equal(s.post.length, 1);
    s.server.post = async () => ({ data: tercatat(20000) });
    await s.kirim();
    assert.equal(s.post[1][1].saldo_dikonfirmasi, 20000);
    assert.equal(s.peringatan()[0][0], 'success');
  });

  it('SALDO_BERUBAH dengan saldo yang tetap sama pun meminta konfirmasi lagi', async () => {
    const s = await siapkan();
    await s.buka();
    s.server.post = async () => { throw galatHttp(409, { kode: 'SALDO_BERUBAH' }); };
    await s.kirim();
    assert.deepEqual([s.dialog().murid.saldo, s.dialog().disetujui], [25000, false]);
  });

  it('refetch sesudah konfirmasi: kiriman tertahan selama berjalan dan bila gagal', async () => {
    const s = await siapkan();
    await s.buka();
    const { onKirim } = s.setujui();
    let jawab;
    s.server.get = () => new Promise((_selesai, tolak) => { jawab = tolak; });
    globalThis.__uji.queryClient.refetchQueries();
    // Tombol dari render sebelum refetch dimulai pun tidak mengirim.
    onKirim({ bukti: 'KW-1', catatan: '' });
    assert.equal(s.dialog().memeriksaUlang, true);
    s.dialog().onKirim({ bukti: 'KW-1', catatan: '' });
    jawab(putus());
    await tunggu();
    assert.equal(s.dialog().tahap, 'gagal');
    s.dialog().onKirim({ bukti: 'KW-1', catatan: '' });
    onKirim({ bukti: 'KW-1', catatan: '' });
    await tunggu();
    assert.equal(s.post.length, 0);
  });

  it('refetch selesai dengan saldo baru sebelum layar digambar ulang: tombol lama tidak mengirim', async () => {
    const s = await siapkan();
    await s.buka();
    const { onKirim } = s.setujui();
    s.server.items = [{ ...ANI, saldo: 40000 }, BUDI];
    await globalThis.__uji.queryClient.refetchQueries();
    onKirim({ bukti: 'KW-1', catatan: '' });
    await tunggu();
    assert.equal(s.post.length, 0);
  });

  it('refetch sesudah konfirmasi: centang gugur bila murid hilang atau datanya berubah, dan tidak hidup lagi', async () => {
    const segarkan = async (s, items) => {
      s.server.items = items;
      await globalThis.__uji.queryClient.refetchQueries();
      return s.dialog();
    };
    for (const sementara of [[BUDI], [{ ...ANI, saldo: 1 }], [{ ...ANI, nama_siswa: 'Lain' }], [{ ...ANI, dompet_id: 9 }]]) {
      const s = await siapkan();
      await s.buka();
      assert.equal(s.setujui().disetujui, true);
      assert.equal((await segarkan(s, [ANI, BUDI])).disetujui, true, 'data sama: tetap disetujui');
      assert.equal((await segarkan(s, sementara)).disetujui, false);
      assert.equal((await segarkan(s, [ANI, BUDI])).disetujui, false);
      s.dialog().onKirim({ bukti: 'KW-1', catatan: '' });
      await tunggu();
      assert.equal(s.post.length, 0);
    }
  });

  it('dialog yang ditutup selagi memeriksa tidak terbuka lagi', async () => {
    const s = await siapkan();
    cariNama(s.pohon(), 'TabelSaldoTunai').props.onCatat(ANI);
    assert.equal(s.dialog().tahap, 'memeriksa');
    s.dialog().onTutup();
    await tunggu();
    assert.equal(s.dialog(), undefined);
  });
});

describe('periksa pencatatan', () => {
  const tombol = (s) => cariSemua(s.pohon(), (el, n) => n === 'Button' && /^(Periksa pencatatan|Memeriksa\.\.\.)$/.test(teksPohon(el)))[0]?.props;
  const setelah504 = async () => {
    const s = await siapkan();
    s.server.post = async () => { throw galatHttp(504); };
    await s.buka();
    await s.kirim();
    s.periksa.length = 0;
    return s;
  };

  it('klik ganda satu GET dengan parameter yang benar; ketemu: serahkan bila belum, tombol hilang', async () => {
    const s = await setelah504();
    s.server.riwayat = async () => ({ data: riwayat([catatanKini()]) });
    const { onClick } = tombol(s);
    onClick();
    onClick();
    assert.equal(tombol(s).disabled, true);
    assert.deepEqual(s.peringatan(), [], 'tidak dapat ditutup selagi diperiksa');
    await tunggu();
    assert.equal(s.periksa.length, 1);
    assert.deepEqual([s.periksa[0][0], s.periksa[0][1].params], [
      '/api/v1/super-admin/kantin/pengembalian-saldo', { siswa_id: ANI.siswa_id, sekolah_id: 12, page: 1, limit: 100 },
    ]);
    assert.match(s.peringatan()[0][1], /^Sudah tercatat\. Serahkan Rp 25\.000 tunai kepada Ani bila belum diserahkan\./);
    assert.equal(tombol(s), undefined);
  });

  it('gagal: tetap belum pasti dan dapat diperiksa lagi; tidak ketemu: belum terlihat, dan tetap dapat diperiksa sesudah kiriman berikutnya', async () => {
    const s = await setelah504();
    s.server.riwayat = async () => { throw putus(); };
    tombol(s).onClick();
    await tunggu();
    assert.match(s.peringatan()[0][1], /belum pasti\. Jangan serahkan uang dulu\.Pemeriksaan gagal\./);
    assert.equal(s.periksa.length, 1, 'tanpa ulang otomatis');
    s.server.riwayat = async () => ({ data: riwayat([]) });
    tombol(s).onClick();
    await tunggu();
    assert.match(s.peringatan()[0][1], /^Belum terlihat tercatat\. Jangan serahkan uang kepada Ani\./);
    s.server.post = async () => ({ data: tercatat() });
    assert.ok(tombol(s), 'masih dapat diperiksa');
  });

  it('percobaan pertama 504, percobaan kedua tercatat: kartu lama selesai, dan tidak ada perintah kedua sesudah kartunya ditutup', async () => {
    const s = await setelah504();
    const { onClick: periksaLama } = tombol(s);
    s.server.post = async () => ({ data: tercatat() });
    await s.buka();
    await s.kirim();
    assert.deepEqual(s.peringatan(), [['success', SERAHKAN_ANI]]);
    assert.equal(tombol(s), undefined);
    cariSemua(s.pohon(), (el, n) => n === 'Alert' && el.props.onClose)[0].props.onClose();
    // Tombol dari render lama pun tidak menghidupkannya kembali.
    s.server.riwayat = async () => ({ data: riwayat([catatanKini()]) });
    periksaLama();
    await tunggu();
    assert.deepEqual(s.peringatan(), []);
  });

  it('kiriman kedua dijawab sesudah catatannya dipastikan dan ditutup: tidak menyuruh menyerahkan uang lagi, juga setelah halaman dibuka lagi', async () => {
    for (const akhir of ['selesai', 'tolak']) {
      const s = await setelah504();
      const jawaban = {};
      s.server.post = () => new Promise((selesai, tolak) => { Object.assign(jawaban, { selesai, tolak }); });
      await s.buka();
      await s.kirim();
      s.server.riwayat = async () => ({ data: riwayat([catatanKini()]) });
      tombol(s).onClick();
      await tunggu();
      assert.match(s.peringatan()[0][1], /^Sudah tercatat\. Serahkan/);
      cariSemua(s.pohon(), (el, n) => n === 'Alert' && el.props.onClose)[0].props.onClose();
      s.tinggalkan();
      jawaban[akhir](akhir === 'selesai' ? { data: tercatat() } : galatHttp(504));
      await tunggu();
      await s.bukaLagi();
      assert.deepEqual(s.peringatan().map(([warna, teks]) => [warna, /Jangan serahkan uang lagi/.test(teks)]), [['info', true]], akhir);
      assert.equal(tombol(s), undefined);
    }
  });

  it('dicatat petugas lain, atau id user tidak diketahui: tidak menyuruh menyerahkan uang', async () => {
    const s = await setelah504();
    globalThis.__uji.state = { user: { userId: null }, customizer: {} };
    s.server.riwayat = async () => ({ data: riwayat([catatanKini()]) });
    tombol(s).onClick();
    await tunggu();
    assert.match(s.peringatan()[0][1], /^Hasil belum pasti\. Jangan serahkan uang dulu\..*tidak dikenali/);
    globalThis.__uji.state = { user: { userId: 8 }, customizer: {} };
    tombol(s).onClick();
    await tunggu();
    assert.match(s.peringatan()[0][1], /^Sudah dicatat petugas lain\. Jangan serahkan uang\./);
    assert.equal(tombol(s), undefined);
  });

  it('dua kiriman belum pasti untuk murid yang sama: keduanya tetap ada dan diperiksa sendiri-sendiri', async () => {
    const s = await setelah504();
    await s.buka();
    s.setujui().onKirim({ bukti: 'KW-2', catatan: '' });
    await tunggu();
    assert.deepEqual(s.peringatan().map(([, teks]) => teks.match(/KW-\d/)[0]), ['KW-2', 'KW-1']);
    s.server.riwayat = async () => ({ data: riwayat([catatanKini()]) });
    cariSemua(s.pohon(), (el, n) => n === 'Button' && teksPohon(el) === 'Periksa pencatatan')[1].props.onClick();
    await tunggu();
    assert.deepEqual(s.peringatan().map(([warna, teks]) => [warna, teks.match(/KW-\d/)[0]]), [['success', 'KW-1'], ['warning', 'KW-2']]);
  });

  it('SALDO_KOSONG sesudah belum pasti: peringatan dan tombol periksa tetap ada', async () => {
    const s = await setelah504();
    s.server.post = async () => { throw galatHttp(422, { kode: 'SALDO_KOSONG' }); };
    await s.buka();
    await s.kirim();
    assert.deepEqual(s.peringatan().map(([warna]) => warna), ['error', 'warning']);
    assert.ok(tombol(s));
  });

  it('halaman ditinggalkan selagi diperiksa: hasilnya tetap sampai; sesi berganti: dibuang', async () => {
    for (const ganti of [false, true]) {
      const s = await setelah504();
      let jawab;
      s.server.riwayat = () => new Promise((selesai) => { jawab = selesai; });
      tombol(s).onClick();
      s.tinggalkan();
      if (ganti) m.sesi.naikkanGenerasiSesi();
      const sebelum = s.usang.length;
      jawab({ data: riwayat([catatanKini()]) });
      await tunggu();
      assert.equal(s.usang.length, sebelum + (ganti ? 0 : 1), 'sesi lama tidak menyentuh cache');
      await s.bukaLagi();
      assert.equal(s.periksa[0][1].sesiMasihSama(), !ganti);
      assert.deepEqual(s.peringatan().map(([warna]) => warna), ganti ? [] : ['success']);
    }
  });

  it('dicatat ulang selagi pemeriksaan berjalan: hanya satu perintah menyerahkan uang', async () => {
    const s = await setelah504();
    let jawab;
    s.server.riwayat = () => new Promise((selesai) => { jawab = selesai; });
    tombol(s).onClick();
    s.server.post = async () => ({ data: tercatat() });
    s.server.riwayat = async () => ({ data: riwayat([]) });
    await s.buka();
    await s.kirim();
    jawab({ data: riwayat([catatanKini()]) });
    await tunggu();
    assert.deepEqual(s.peringatan(), [['success', SERAHKAN_ANI]]);
  });
});

describe('halaman ditinggalkan lalu dibuka lagi', () => {
  /** POST Ani tertahan, lalu halaman ditinggalkan. */
  const tertunda = async () => {
    const s = await siapkan();
    let jawaban;
    s.server.post = () => new Promise((selesai, tolak) => { jawaban = { selesai, tolak }; });
    await s.buka();
    await s.kirim();
    s.tinggalkan();
    return { ...s, jawab: async (cara, nilai) => { jawaban[cara](nilai); await tunggu(); } };
  };
  const infoBerjalan = (s) => cariSemua(s.pohon(), (el, n) => n === 'Alert' && el.props.severity === 'info').map(teksPohon);

  it('POST masih tertunda: murid itu tidak dapat dikirim lagi, murid lain dapat', async () => {
    const s = await tertunda();
    await s.bukaLagi();
    assert.deepEqual(infoBerjalan(s), ['Pengembalian tunai Rp 25.000 untuk Ani sedang dicatat. Jangan serahkan uang sebelum hasilnya tampil.']);
    assert.deepEqual(cariNama(s.pohon(), 'TabelSaldoTunai').props.sedangDicatat, [ANI.siswa_id]);
    assert.equal(await s.buka(ANI), undefined);
    assert.equal((await s.buka(BUDI)).murid.nama_siswa, 'Budi');
    s.dialog().onTutup();
    await s.jawab('selesai', { data: tercatat() });
    assert.deepEqual(s.peringatan(), [['success', SERAHKAN_ANI]]);
    assert.deepEqual(infoBerjalan(s), []);
    assert.equal(s.post.length, 1);
  });

  it('jawaban tiba selagi halaman tertutup: hasilnya menunggu di sekolah itu saja', async () => {
    for (const [cara, nilai, warna, pola] of [
      ['tolak', galatHttp(504), 'warning', /belum pasti/i],
      ['selesai', { data: tercatat(30000) }, 'warning', /Serahkan Rp 30\.000/],
      ['tolak', galatHttp(409, { kode: 'KONFLIK_DATA', msg: 'Sedang diproses.' }), 'error', /Sedang diproses\./],
      ['tolak', galatHttp(409, { kode: 'SALDO_BERUBAH', msg: 'Saldo murid berubah.' }), 'error', /Saldo berubah dari Rp 25\.000\./],
    ]) {
      const s = await tertunda();
      await s.jawab(cara, nilai);
      await s.bukaLagi({ sekolahId: 99 });
      assert.deepEqual(s.peringatan(), []);
      s.tinggalkan();
      await s.bukaLagi();
      assert.equal(s.peringatan().length, 1);
      assert.equal(s.peringatan()[0][0], warna);
      assert.match(s.peringatan()[0][1], pola);
      assert.equal((await s.buka()).tahap, 'siap', 'kiriman sudah berakhir');
      cariSemua(s.pohon(), (el, n) => n === 'Alert' && el.props.onClose)[0].props.onClose();
      assert.deepEqual(s.peringatan(), []);
    }
  });

  it('pemberitahuan serahkan uang tetap ada saat halaman dibuka lagi, sampai ditutup', async () => {
    const s = await siapkan();
    await s.buka();
    await s.kirim();
    s.server.post = async () => ({ data: TERCATAT_BUDI });
    await s.buka(BUDI);
    await s.kirim();
    s.tinggalkan();
    await s.bukaLagi({ saklar: 'menyala' });
    assert.deepEqual(s.peringatan().map(([, teks]) => teks), [
      'Tercatat. Serahkan Rp 7.500 tunai kepada Budi.NISN: 1002. Nomor kuitansi: KW-1.', SERAHKAN_ANI,
    ]);
    cariSemua(s.pohon(), (el, n) => n === 'Alert' && el.props.onClose)[0].props.onClose();
    s.tinggalkan();
    await s.bukaLagi();
    assert.deepEqual(s.peringatan(), [['success', SERAHKAN_ANI]]);
  });

  it('sesi berganti: tidak ada yang terbawa, dan jawaban lama tidak melepas kiriman sesi baru', async () => {
    const s = await tertunda();
    m.sesi.naikkanGenerasiSesi();
    await s.bukaLagi();
    assert.deepEqual([infoBerjalan(s), s.peringatan()], [[], []]);
    const jawabLama = s.jawab;
    let jawabBaru;
    s.server.post = () => new Promise((selesai) => { jawabBaru = selesai; });
    await s.buka();
    await s.kirim();
    assert.equal(s.post.length, 2);
    await jawabLama('selesai', { data: tercatat() });
    assert.deepEqual([infoBerjalan(s).length, s.peringatan()], [1, []]);
    jawabBaru({ data: tercatat() });
    await tunggu();
    assert.deepEqual([infoBerjalan(s).length, s.peringatan().length], [0, 1]);
  });
});

describe('dialog konfirmasi', () => {
  /** Dialog sungguhan dari elemen yang dirender layar. */
  const pasangDialog = async (props = {}) => {
    const s = await siapkan();
    await s.buka();
    const el = cariNama(s.pohon(), 'DialogPengembalianTunai');
    const terkirim = [];
    const ditutup = [];
    const disetujui = [];
    const dasar = {
      ...el.props, onSetujui: (ya) => disetujui.push(ya), onKirim: (isian) => terkirim.push(isian), onTutup: () => ditutup.push(1), ...props,
    };
    const d = renderDangkal(el.type, dasar);
    const ubah = (id, value) => cariSemua(d.render(), (e) => e.props.id === id)[0].props.onChange({ target: { value } });
    return {
      terkirim, ditutup, disetujui, ubah,
      ubahProps: (baru) => d.render({ ...dasar, ...baru }),
      pohon: () => d.render(),
      centang: () => cariNama(d.render(), 'FormControlLabel').props.control.props,
      tombol: () => cariSemua(d.render(), (e, n) => n === 'Button' && e.props.type === 'submit')[0],
      ajukan: () => cariSemua(d.render(), (e) => e.props.component === 'form')[0].props.onSubmit({ preventDefault() {} }),
    };
  };

  it('memuat nama, NISN, sekolah, nominal; tombol menyebut nominal dan mati sebelum dicentang', async () => {
    const d = await pasangDialog();
    const teks = teksPohon(d.pohon());
    for (const isi of ['Ani', 'NISN: 1001', 'MTs Contoh', 'Rp 25.000', 'Nomor kuitansi', 'hanya sesudah layar menyatakan tercatat', 'dibatalkan dari layar ini']) assert.ok(teks.includes(isi), isi);
    assert.doesNotMatch(teks, /\bAnda\b|\u2014/);
    assert.match(teksPohon(d.tombol()), /^Catat Rp 25\.000$/);
    const label = cariNama(d.pohon(), 'FormControlLabel').props.label;
    assert.equal(label, 'Pengembalian Rp 25.000 akan dicatat');
    assert.doesNotMatch(teks + label, /sudah diserahkan|sesudah uang/);
    assert.equal(d.tombol().props.disabled, true);
    d.ubah('bukti_penyerahan', 'KW-1');
    d.ajukan();
    assert.equal(d.terkirim.length, 0);
    d.centang().onChange({ target: { checked: true } });
    assert.deepEqual(d.disetujui, [true]);
    d.ubahProps({ disetujui: true });
    assert.deepEqual([d.centang().checked, d.tombol().props.disabled], [true, false]);
    d.ajukan();
    assert.deepEqual(d.terkirim, [{ bukti: 'KW-1', catatan: '' }]);
  });

  it('bukti tidak sah: tidak dikirim dan pesannya tampil', async () => {
    const d = await pasangDialog({ disetujui: true });
    d.ubah('bukti_penyerahan', ' ab ');
    d.ajukan();
    assert.equal(d.terkirim.length, 0);
    assert.match(teksPohon(d.pohon()), /harus 3 sampai 100 karakter/);
  });

  it('daftar sedang diperiksa ulang: isian tetap ada, tetapi tidak dapat dikirim', async () => {
    const d = await pasangDialog({ disetujui: true, memeriksaUlang: true });
    d.ubah('bukti_penyerahan', 'KW-1');
    d.ajukan();
    assert.equal(d.terkirim.length, 0);
    assert.equal(d.tombol().props.disabled, true);
    assert.match(teksPohon(d.tombol()), /Memeriksa saldo/);
  });

  it('selagi mengirim: Escape, klik latar, dan Batal tidak menutup dialog', async () => {
    const d = await pasangDialog({ sibuk: true });
    cariNama(d.pohon(), 'Dialog').props.onClose();
    assert.equal(d.ditutup.length, 0);
    assert.equal(d.tombol().props.disabled, true);
    d.ubahProps({ sibuk: false });
    cariNama(d.pohon(), 'Dialog').props.onClose();
    assert.equal(d.ditutup.length, 1);
  });

  it('murid tidak ada lagi di daftar: tanpa formulir dan tanpa tombol catat', async () => {
    const d = await pasangDialog({ murid: null });
    assert.equal(d.tombol(), undefined);
    assert.match(teksPohon(d.pohon()), /tidak ada lagi di daftar/);
  });
});

describe('tabel', () => {
  it('20 baris per halaman, pencarian kembali ke halaman pertama, halaman yang hilang mundur', async () => {
    const banyak = Array.from({ length: 45 }, (_, i) => ({ ...ANI, siswa_id: `m-${i}`, nis: String(i), nama_siswa: `Murid ${i}` }));
    const s = await siapkan({}, { items: banyak });
    const el = cariNama(s.pohon(), 'TabelSaldoTunai');
    const t = renderDangkal(el.type, el.props);
    const baris = () => cariSemua(t.render(), (e, n) => n === 'TableRow' && e.key?.startsWith('m-')).length;
    const halaman = () => cariNama(t.render(), 'TablePagination').props;
    assert.match(teksPohon(t.render()), /Jumlah murid: 45\. Total saldo: Rp 1\.125\.000/);
    assert.equal(baris(), 20);
    halaman().onPageChange(null, 2);
    assert.deepEqual([baris(), halaman().page], [5, 2]);
    t.render({ ...el.props, murid: banyak.slice(0, 40) });
    assert.deepEqual([baris(), halaman().page], [20, 1]);
    cariNama(t.render(), 'TextField').props.onChange({ target: { value: 'murid 7' } });
    assert.deepEqual([baris(), halaman().page, halaman().count], [1, 0, 1]);
  });

  it('layar sempit: tiap murid satu baris bertumpuk dengan tombol yang sama; tabel hanya di layar lebar', async () => {
    const s = await siapkan();
    const el = cariNama(s.pohon(), 'TabelSaldoTunai');
    const dicatat = [];
    const pohon = renderDangkal(el.type, { ...el.props, sedangDicatat: [BUDI.siswa_id], onCatat: (item) => dicatat.push(item) }).render();
    assert.deepEqual(cariNama(pohon, 'TableContainer').props.sx.display, { xs: 'none', sm: 'block' });
    const daftar = cariSemua(pohon, (e) => e.props.component === 'ul')[0];
    assert.deepEqual(daftar.props.sx.display, { xs: 'block', sm: 'none' });
    const [ani, budi] = cariSemua(daftar, (e) => e.props.component === 'li');
    assert.match(teksPohon(ani), /^AniNISN: 1001Saldo: Rp 25\.000/);
    const tombol = (baris) => {
      const t = cariNama(baris, 'TombolCatat');
      return renderDangkal(t.type, t.props).render();
    };
    assert.deepEqual([teksPohon(tombol(ani)), tombol(ani).props.sx.whiteSpace], ['Catat pengembalian tunai', 'nowrap']);
    tombol(ani).props.onClick();
    assert.deepEqual(dicatat, [ANI]);
    assert.deepEqual([teksPohon(tombol(budi)), tombol(budi).props.disabled], ['Sedang dicatat...', true]);
  });
});

describe('riwayat pengembalian tunai', () => {
  const TRANSFER = { ...CATATAN_ANI, tahap_pg: 'SELESAI_MANUAL', kode_bank: '014' };
  /** Halaman server berisi 100 pengembalian: catatan tunai yang diberikan, sisanya transfer. */
  const halaman = (tunai, total) => riwayat([...tunai, ...Array.from({ length: 100 - tunai.length }, (_, i) => ({ ...TRANSFER, id: 1000 + i }))], total);

  /** Isi riwayat dengan kueri bertahap TanStack sungguhan; `server.jawab(page)` memberi jawaban. */
  const bukaRiwayat = async (jawab) => {
    const qc = new QueryClient();
    const server = { jawab };
    const get = [];
    let kueri;
    globalThis.__uji = {
      queryClient: qc,
      get: async (url, opsi) => { get.push([url, opsi.params]); return { data: await server.jawab(opsi.params.page) }; },
      useInfiniteQuery: (opsi) => {
        const lengkap = { ...opsi, retry: false };
        if (!kueri) {
          kueri = new InfiniteQueryObserver(qc, lengkap);
          pembersih.push(kueri.subscribe(() => {}), () => qc.clear());
        } else kueri.setOptions(lengkap);
        return kueri.getCurrentResult();
      },
    };
    const layar = renderDangkal(m.riwayat.IsiRiwayatTunai, { sekolahId: 12 });
    await tunggu();
    const pohon = () => layar.render();
    return {
      qc, server, get, pohon,
      teks: () => teksPohon(pohon()),
      baris: () => cariSemua(pohon(), (el, n) => n === 'TableRow' && el.key).map((el) => cariSemua(el, (_e, n) => n === 'TableCell').map(teksPohon)),
      klik: async (label) => {
        cariSemua(pohon(), (el, n) => n === 'Button' && teksPohon(el) === label)[0].props.onClick();
        await tunggu();
      },
    };
  };

  it('tertutup secara bawaan: isinya, dan GET-nya, baru ada sesudah dibuka', () => {
    const luar = renderDangkal(m.riwayat.default, { sekolahId: 12 });
    const tombol = () => cariNama(luar.render(), 'Button').props;
    assert.deepEqual([cariNama(luar.render(), 'IsiRiwayatTunai'), tombol()['aria-expanded']], [null, false]);
    tombol().onClick();
    assert.deepEqual([cariNama(luar.render(), 'IsiRiwayatTunai').props.sekolahId, tombol()['aria-expanded']], [12, true]);
    tombol().onClick();
    assert.equal(cariNama(luar.render(), 'IsiRiwayatTunai'), null);
  });

  it('satu GET; hanya catatan tunai sekolah ini, dengan waktu, nama, NISN, nominal, nomor kuitansi, dan status', async () => {
    const tanpaNisn = { ...CATATAN_ANI, id: 70, siswa: { nama: 'Budi', nis: null }, nominal: 7500, referensi_eksternal: 'KW-0' };
    const s = await bukaRiwayat(() => riwayat([CATATAN_ANI, { ...TRANSFER, id: 5 }, { ...CATATAN_ANI, id: 6, sekolah_id: 99 }, tanpaNisn]));
    assert.deepEqual(s.get, [['/api/v1/super-admin/kantin/pengembalian-saldo', { sekolah_id: 12, page: 1, limit: 100 }]]);
    const [ani, budi] = s.baris();
    assert.match(ani[0], /^30 Des 2026.*06[.:]05$/);
    assert.deepEqual(ani.slice(1), ['Ani', '1001', 'Rp 25.000', 'KW-1', 'Dicatat']);
    assert.deepEqual(budi.slice(1), ['Budi', '-', 'Rp 7.500', 'KW-0', 'Dicatat']);
    assert.equal(s.baris().length, 2);
    assert.doesNotMatch(s.teks(), /serahkan|\bAnda\b|\u2014/i);
    assert.doesNotMatch(s.teks(), /Muat yang lebih lama/);
  });

  it('catatan tunai di halaman berikutnya tidak hilang: layar mengaku belum selesai, dan tombolnya memuat satu halaman', async () => {
    const lama = { ...CATATAN_ANI, id: 9 };
    const s = await bukaRiwayat((page) => (page === 1 ? halaman([], 150) : riwayat([CATATAN_ANI, lama, CATATAN_ANI], 150)));
    assert.match(s.teks(), /Baru 100 dari 150 pengembalian yang diperiksa/);
    assert.doesNotMatch(s.teks(), /Belum ada pengembalian tunai/);
    await s.klik('Muat yang lebih lama');
    assert.deepEqual(s.get.map(([, params]) => params.page), [1, 2]);
    assert.equal(s.baris().length, 2, 'baris yang terkirim dua kali tampil sekali');
    assert.doesNotMatch(s.teks(), /Muat yang lebih lama|Baru /);
  });

  it('kosong dan galat dibedakan; halaman lanjutan yang gagal tidak menghapus yang sudah tampil', async () => {
    const kosong = await bukaRiwayat(() => riwayat([{ ...TRANSFER, id: 5 }]));
    assert.match(kosong.teks(), /Belum ada pengembalian tunai yang dicatat di sekolah ini\./);
    const s = await bukaRiwayat(() => { throw putus(); });
    assert.match(s.teks(), /Riwayat pengembalian tunai gagal dimuat/);
    assert.doesNotMatch(s.teks(), /Belum ada/);
    const coba = async () => {
      cariSemua(s.pohon(), (el, n) => n === 'Alert')[0].props.action.props.onClick();
      await tunggu();
    };
    s.server.jawab = () => halaman([CATATAN_ANI], 150);
    await coba();
    assert.equal(s.baris().length, 1);
    s.server.jawab = () => { throw putus(); };
    await s.klik('Muat yang lebih lama');
    assert.equal(s.baris().length, 1);
    assert.match(s.teks(), /gagal dimuat/);
    s.server.jawab = () => riwayat([{ ...CATATAN_ANI, id: 9 }], 150);
    await coba();
    assert.equal(s.baris().length, 2);
    assert.deepEqual(s.get.map(([, params]) => params.page), [1, 1, 2, 2]);
  });

  it('jawaban atau nominal yang tidak terbaca: galat, bukan "kosong"', () => {
    for (const badan of [undefined, '<html>', {}, { data: { items: [] } }, riwayat([{ ...CATATAN_ANI, nominal: '25000' }])]) {
      assert.throws(() => bacaHalamanRiwayat(badan, 12, 1), (g) => /tidak terbaca/.test(pesanGalatDaftar(g)));
    }
    assert.equal(susunRiwayat([bacaHalamanRiwayat(riwayat([{ ...CATATAN_ANI, status: 'LAIN' }]), 12, 1)]).baris[0].status, 'LAIN');
  });

  it('sesudah ada pencatatan: riwayat yang terbuka kembali ke halaman pertama dengan satu GET', async () => {
    const s = await siapkan();
    const diatur = [];
    const asli = globalThis.__uji.queryClient.resetQueries.bind(globalThis.__uji.queryClient);
    globalThis.__uji.queryClient.resetQueries = (saringan) => { diatur.push(saringan.queryKey); return asli(saringan); };
    await s.buka();
    await s.kirim();
    assert.deepEqual(diatur, [['riwayat-pengembalian-tunai', 12]]);
    const t = await bukaRiwayat((page) => (page === 1 ? halaman([CATATAN_ANI], 150) : riwayat([{ ...CATATAN_ANI, id: 9 }], 150)));
    await t.klik('Muat yang lebih lama');
    await t.qc.resetQueries({ queryKey: diatur[0] });
    assert.deepEqual(t.get.map(([, params]) => params.page), [1, 2, 1]);
  });
});
