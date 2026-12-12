import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PESAN, bacaKodeDariFragmen, bentukDokumen, detikTunggu, formatKetikan, formatTanggalIndonesia, formatWaktuTerbit, kodeBerstrip,
  normalisasiKode,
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

test('bentukDokumen: jabatan boleh null; status DICABUT sah; status lain atau bentuk rusak ditolak', () => {
  assert.equal(bentukDokumen(sah({ penerbit: { nama: 'X', jabatan: null } })).penerbit.jabatan, null);
  assert.equal(bentukDokumen(sah({ status: 'DICABUT' })).status, 'DICABUT');
  for (const rusak of [
    null, {}, { data: null }, { data: [] }, sah({ status: 'ASLI' }), sah({ status: undefined }), sah({ judul: '' }), sah({ judul: 5 }),
    sah({ sekolah: null }), sah({ periode: { mulai: '03-08-2026', selesai: '2026-12-18' } }), sah({ diterbitkan_pada: 'kemarin' }),
    sah({ penerbit: { nama: '' } }), sah({ jenis_label: undefined }),
  ]) {
    assert.equal(bentukDokumen(rusak), null);
  }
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
