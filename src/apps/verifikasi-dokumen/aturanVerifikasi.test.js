import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALFABET, PESAN, adaParameterKode, bacaKodeDariFragmen, bentukDokumen, detikTunggu, formatKetikan, formatTanggalIndonesia, formatWaktuTerbit, kodeBerstrip,
  normalisasiKode, nomorSah,
} from './aturanVerifikasi.js';

test('normalisasiKode: huruf besar tanpa spasi dan strip (termasuk strip Unicode)', () => {
  assert.equal(normalisasiKode('abcd-efgh-jkmn'), 'ABCDEFGHJKMN');
  assert.equal(normalisasiKode('  abcd efgh\tjkmn '), 'ABCDEFGHJKMN');
  assert.equal(normalisasiKode('ABCD–EFGH−JKMN'), 'ABCDEFGHJKMN');
  assert.equal(normalisasiKode(null), '');
  assert.equal(normalisasiKode(42), '');
});

test('kodeBerstrip: 12 huruf atau angka menjadi 4-4-4, selain itu null', () => {
  assert.equal(kodeBerstrip('abcdefghjkmn'), 'ABCD-EFGH-JKMN');
  assert.equal(kodeBerstrip('abcd efgh jkmn'), 'ABCD-EFGH-JKMN');
  assert.equal(kodeBerstrip('ABCD-EFGH-JKM'), null);
  assert.equal(kodeBerstrip('ABCD-EFGH-JKMNP'), null);
  assert.equal(kodeBerstrip('ABCD-EFGH-JK!N'), null);
  assert.equal(kodeBerstrip(''), null);
});

test('formatKetikan: menyisipkan strip selagi mengetik dan membatasi 12 simbol', () => {
  assert.equal(formatKetikan('ab'), 'AB');
  assert.equal(formatKetikan('abcde'), 'ABCD-E');
  assert.equal(formatKetikan('abcd efgh jkmn zzzz'), 'ABCD-EFGH-JKMN');
  assert.equal(formatKetikan(''), '');
});

test('bacaKodeDariFragmen: bentuk sah (huruf kecil, spasi, strip, tanpa strip)', () => {
  assert.equal(bacaKodeDariFragmen('#kode=abcdefghjkmn'), 'ABCD-EFGH-JKMN');
  assert.equal(bacaKodeDariFragmen('#kode=abcd-efgh-jkmn'), 'ABCD-EFGH-JKMN');
  assert.equal(bacaKodeDariFragmen('#kode=abcd%20efgh%20jkmn'), 'ABCD-EFGH-JKMN');
  assert.equal(bacaKodeDariFragmen('#kode=abcd+efgh+jkmn'), 'ABCD-EFGH-JKMN');
  assert.equal(bacaKodeDariFragmen('kode=ABCDEFGHJKMN'), 'ABCD-EFGH-JKMN');
  assert.equal(bacaKodeDariFragmen('#lain=1&kode=ABCDEFGHJKMN'), 'ABCD-EFGH-JKMN');
});

test('bacaKodeDariFragmen: ganda, kosong, bentuk salah, dan masukan aneh menjadi null', () => {
  for (const hash of [
    '', '#', '#kode=', '#kode', '#kode=abc', '#kode=ABCD-EFGH-JKMNP', '#kode=ABCD-EFGH-JK!N',
    '#kode=ABCDEFGHJKMN&kode=ABCDEFGHJKMN', '#kode=%E0%A4%A', '#kodee=ABCDEFGHJKMN', '#x=kode=ABCDEFGHJKMN',
    `#kode=${'A'.repeat(500)}`, null, undefined, 123,
  ]) {
    assert.equal(bacaKodeDariFragmen(hash), null, `harus null: ${String(hash).slice(0, 30)}`);
  }
});

test('detikTunggu: detik, tanggal HTTP, kosong, rusak, dan batas', () => {
  assert.equal(detikTunggu('30'), 30);
  assert.equal(detikTunggu('2.1'), 3);
  assert.equal(detikTunggu(undefined), 5);
  assert.equal(detikTunggu(''), 5);
  assert.equal(detikTunggu('-4'), 5);
  assert.equal(detikTunggu('abc'), 5);
  assert.equal(detikTunggu('0'), 1);
  assert.equal(detikTunggu('999999'), 3600);
  const sekarang = Date.parse('2026-12-12T00:00:00Z');
  assert.equal(detikTunggu('Sat, 12 Dec 2026 00:01:30 GMT', sekarang), 90);
  assert.equal(detikTunggu('Sat, 12 Dec 2026 00:00:00 GMT', sekarang + 60_000), 1);
});

const sah = (ubah = {}) => ({
  data: {
    status: 'VALID', jenis: 'JURNAL_KBM_SEMESTER', jenis_label: 'Jurnal Kegiatan Belajar Mengajar satu semester',
    judul: 'Jurnal KBM Matematika Kelas VII A', sekolah: { nama: 'SMP Uji' }, periode: { mulai: '2026-08-03', selesai: '2026-12-18' },
    diterbitkan_pada: '2026-12-12T07:32:00.000Z', penerbit: { nama: 'Guru Uji', jabatan: 'Guru' }, ...ubah,
  },
});

test('bentukDokumen: bidang dikenal disalin, bidang asing (nama murid, id, sidik) dibuang', () => {
  const badan = sah({ nama_murid: 'Murid Rahasia', id: 9, sidik: 'x'.repeat(64), sekolah: { nama: 'SMP Uji', npsn: '1' } });
  badan.data.penerbit.email = 'a@b.c';
  const hasil = bentukDokumen(badan);
  assert.deepEqual(Object.keys(hasil).sort(), ['diterbitkanPada', 'jenisLabel', 'judul', 'penerbit', 'periode', 'sekolah', 'status']);
  assert.equal(JSON.stringify(hasil).includes('Rahasia'), false);
  assert.equal(JSON.stringify(hasil).includes('npsn'), false);
  assert.equal(JSON.stringify(hasil).includes('a@b.c'), false);
  assert.equal(hasil.penerbit.jabatan, 'Guru');
});

test('bentukDokumen: jabatan boleh null; status DICABUT sah; zona dengan selisih sah', () => {
  assert.equal(bentukDokumen(sah({ penerbit: { nama: 'X', jabatan: null } })).penerbit.jabatan, null);
  assert.equal(bentukDokumen(sah({ status: 'DICABUT' })).status, 'DICABUT');
  assert.ok(bentukDokumen(sah({ diterbitkan_pada: '2026-12-12T14:32:00+07:00' })));
  assert.ok(bentukDokumen(sah({ diterbitkan_pada: '2026-12-12T07:32:00Z' })));
  assert.ok(bentukDokumen(sah({ periode: { mulai: '2026-12-18', selesai: '2026-12-18' } })), 'mulai sama dengan selesai sah');
  assert.ok(bentukDokumen(sah({ periode: { mulai: '2028-02-29', selesai: '2028-03-01' } })), 'tahun kabisat');
});

test('bentukDokumen: tiap pelanggaran kontrak menjadi null (bukan lencana sah)', () => {
  const kasus = {
    'bukan objek': null,
    'tanpa data': {},
    'data null': { data: null },
    'data larik': { data: [] },
    'status asing': sah({ status: 'ASLI' }),
    'status hilang': sah({ status: undefined }),
    'status huruf kecil': sah({ status: 'valid' }),
    'judul kosong': sah({ judul: '' }),
    'judul angka': sah({ judul: 5 }),
    'judul terlalu panjang': sah({ judul: 'x'.repeat(301) }),
    'jenis hilang': sah({ jenis: undefined }),
    'jenis_label hilang': sah({ jenis_label: undefined }),
    'sekolah null': sah({ sekolah: null }),
    'sekolah larik': sah({ sekolah: [] }),
    'nama sekolah angka': sah({ sekolah: { nama: 12 } }),
    'penerbit null': sah({ penerbit: null }),
    'nama penerbit kosong': sah({ penerbit: { nama: '', jabatan: null } }),
    'jabatan angka': sah({ penerbit: { nama: 'X', jabatan: 7 } }),
    'jabatan objek': sah({ penerbit: { nama: 'X', jabatan: {} } }),
    'jabatan hilang': sah({ penerbit: { nama: 'X' } }),
    'periode null': sah({ periode: null }),
    'format tanggal salah': sah({ periode: { mulai: '03-08-2026', selesai: '2026-12-18' } }),
    'tanggal mustahil (30 Februari)': sah({ periode: { mulai: '2026-02-30', selesai: '2026-12-18' } }),
    'bulan 13': sah({ periode: { mulai: '2026-13-01', selesai: '2026-12-18' } }),
    '29 Februari bukan kabisat': sah({ periode: { mulai: '2026-02-29', selesai: '2026-12-18' } }),
    'selesai sebelum mulai': sah({ periode: { mulai: '2026-12-18', selesai: '2026-08-03' } }),
    'mulai angka': sah({ periode: { mulai: 20260803, selesai: '2026-12-18' } }),
    'terbit tanggal saja': sah({ diterbitkan_pada: '2026-12-12' }),
    'terbit tanpa zona': sah({ diterbitkan_pada: '2026-12-12T07:32:00' }),
    'terbit teks bebas': sah({ diterbitkan_pada: 'kemarin' }),
    'terbit angka': sah({ diterbitkan_pada: 1796000000000 }),
    'terbit tanggal mustahil': sah({ diterbitkan_pada: '2026-02-30T07:32:00Z' }),
    'terbit jam 25': sah({ diterbitkan_pada: '2026-12-12T25:32:00Z' }),
    'terbit zona rusak': sah({ diterbitkan_pada: '2026-12-12T07:32:00+25:00' }),
  };
  for (const [nama, badan] of Object.entries(kasus)) {
    assert.equal(bentukDokumen(badan), null, nama);
  }
});

test('nomorSah: hanya ABN-{tahun}-XXXX-XXXX-XXXX dengan alfabet kontrak (31 simbol)', () => {
  assert.equal(ALFABET.length, 31);
  for (const ch of 'ILO01') assert.equal(ALFABET.includes(ch), false);
  assert.equal(nomorSah('ABN-2026-HMPQ-RSTV-WXYZ'), true);
  assert.equal(nomorSah('ABN-2026-2345-6789-ABCD'), true);
  for (const nomor of [
    '', '.', '..', '../', '../..', './', '%2e%2e', 'ABN-2026-HMPQ-RSTV-WXY', 'ABN-2026-HMPQ-RSTV-WXYZZ', 'ABN-26-HMPQ-RSTV-WXYZ',
    'ABN-2026-hmpq-rstv-wxyz', 'abn-2026-HMPQ-RSTV-WXYZ', 'ABN-2026-HMPQ-RSTV-WXYI', 'ABN-2026-HMPQ-RSTV-WXYL', 'ABN-2026-HMPQ-RSTV-WXYO',
    'ABN-2026-HMPQ-RSTV-WXY0', 'ABN-2026-HMPQ-RSTV-WXY1', 'ABN-2026-HMPQ-RSTV-WXYZ/x', 'ABN-2026-HMPQ-RSTV-WXYZ?kode=A',
    'ABN-2026-HMPQ-RSTV-WXYZ\n', ' ABN-2026-HMPQ-RSTV-WXYZ', `ABN-2026-HMPQ-RSTV-${'W'.repeat(500)}`, 'A'.repeat(5000), null, undefined, 5, {},
  ]) {
    assert.equal(nomorSah(nomor), false, String(nomor).slice(0, 40));
  }
});

test('kode di posisi mana pun pada fragmen terdeteksi dan dibaca: #a&kode=, #a#kode=, #a?kode=, #a;kode=', () => {
  for (const hash of ['#a&kode=cdefghjkmnpq', '#a#kode=cdefghjkmnpq', '#a?kode=cdefghjkmnpq', '#a;kode=cdefghjkmnpq']) {
    assert.equal(adaParameterKode(hash), true, hash);
    assert.equal(bacaKodeDariFragmen(hash), 'CDEF-GHJK-MNPQ', hash);
  }
  assert.equal(adaParameterKode('#a#kode=abc'), true);
  assert.equal(bacaKodeDariFragmen('#a#kode=abc'), null);
  assert.equal(adaParameterKode('#a#kodex=1'), false);
  assert.equal(adaParameterKode('#a#bkode=1'), false);
});

test('adaParameterKode: hanya fragmen yang memuat kode=', () => {
  assert.equal(adaParameterKode('#kode=abc'), true);
  assert.equal(adaParameterKode('#a=1&kode='), true);
  for (const h of ['', '#', '#atas', '#kodex=1', null, undefined]) assert.equal(adaParameterKode(h), false);
  assert.equal(adaParameterKode(`#kode=${'a'.repeat(5000)}`), true, 'panjang berapa pun tetap berarti ada parameter kode');
  assert.equal(bacaKodeDariFragmen(`#kode=${'a'.repeat(300)}`), null, 'tetapi bentuk kodenya tidak sah');
});

test('formatTanggalIndonesia dan formatWaktuTerbit (zona dan label zona)', () => {
  assert.equal(formatTanggalIndonesia('2026-08-03'), '3 Agustus 2026');
  assert.equal(formatTanggalIndonesia('2026-12-18'), '18 Desember 2026');
  assert.equal(formatTanggalIndonesia('2026-13-01'), '');
  assert.equal(formatTanggalIndonesia('bukan'), '');
  const wib = formatWaktuTerbit('2026-12-12T07:32:00.000Z', 'Asia/Jakarta');
  assert.match(wib, /^12 Desember 2026, 14\.32 /);
  assert.match(wib, /WIB|GMT\+7/);
  assert.match(formatWaktuTerbit('2026-12-12T07:32:00.000Z', 'UTC'), /^12 Desember 2026, 07\.32 UTC$/);
  assert.equal(formatWaktuTerbit('bukan tanggal', 'UTC'), '');
});

test('PESAN: baku, tanpa kata Anda dan tanpa em dash', () => {
  for (const nilai of Object.values(PESAN)) {
    assert.doesNotMatch(nilai, /\banda\b/i);
    assert.equal(nilai.includes('—'), false);
  }
});
