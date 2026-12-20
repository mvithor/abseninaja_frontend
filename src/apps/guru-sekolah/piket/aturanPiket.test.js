// Aturan murni layar Piket. Semua nama karangan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  angkaRingkasan, badanTunjuk, bolehTunjuk, bolehUbah, dipilihOleh, periksaAlasan, pesanDilewati, rentangJam, susunBarisPiket, susunPiket, teksKosong, teksTutup,
  uraiGalatPiket,
} from './aturanPiket.js';

const guru = (pegawai_id, nama) => ({ pegawai_id, nama });
const sesi = (lain = {}) => ({
  kelompok_kunci: 'k1', jadwal_ids: ['j1', 'j2'], kelas: 'X Contoh', mata_pelajaran: 'Matematika', jam_mulai: '07:10:00',
  jam_selesai: '08:40:00', guru_asal: guru(1, 'Guru Satu'), kebutuhan: 'IZIN', terisi: false, penggantian: null, ...lain,
});
const ganti = (lain = {}) => ({ kelompok_id: 'g1', status: 'DIKONFIRMASI', pengganti: guru(2, 'Guru Dua'), fase: 'MENUNGGU_JAM', ...lain });

describe('baris sesi piket', () => {
  it('memetakan sesi dan menyembunyikan penggantian yang dibatalkan', () => {
    const [a, b] = susunBarisPiket({ sesi: [sesi(), sesi({ kelompok_kunci: 'k2', penggantian: ganti({ status: 'DIBATALKAN' }) })] });
    assert.equal(a.kunci, 'k1');
    assert.equal(rentangJam(a), '07.10 sampai 08.40');
    assert.equal(bolehTunjuk(a), true);
    assert.equal(bolehUbah(a), false);
    assert.equal(b.penggantian, null);
    assert.equal(bolehTunjuk(b), true);
  });

  it('sebagian jam terisi: sisanya masih dapat digantikan; terisi tanpa kebutuhan tidak ditawarkan', () => {
    const [sebagian, penuh, diganti, selesai] = susunBarisPiket({
      sesi: [
        sesi({ terisi: true, kebutuhan: 'BELUM_ISI' }),
        sesi({ kelompok_kunci: 'k2', terisi: true, kebutuhan: null }),
        sesi({ kelompok_kunci: 'k3', terisi: true, penggantian: ganti() }),
        sesi({ kelompok_kunci: 'k4', penggantian: ganti({ kelompok_id: 'g4', fase: 'TERISI' }) }),
      ],
    });
    assert.deepEqual([bolehTunjuk(sebagian), bolehTunjuk(penuh)], [true, false]);
    // Penggantian pada sesi terisi sebagian: server yang memutuskan boleh diubah atau tidak.
    assert.equal(bolehUbah(diganti), true);
    assert.deepEqual([bolehTunjuk(selesai), bolehUbah(selesai)], [false, false]);
  });

  it('penggantian aktif tanpa sesi tetap tampil; yang dibatalkan dan yang sudah tercakup tidak', () => {
    const daftar = susunBarisPiket({
      sesi: [sesi({ penggantian: ganti() })],
      penggantian: [
        { ...sesi(), ...ganti() },
        { ...sesi({ kelas: 'XI Contoh' }), ...ganti({ kelompok_id: 'g2' }) },
        { ...sesi(), ...ganti({ kelompok_id: 'g9', status: 'DIBATALKAN' }) },
      ],
    });
    assert.deepEqual(daftar.map((b) => b.kunci), ['k1', 'ganti-g2']);
    assert.equal(daftar[1].kelas, 'XI Contoh');
    assert.equal(bolehUbah(daftar[1]), true);
  });

  it('data yang tidak ada ditulis "-"', () => {
    const [b] = susunBarisPiket({ sesi: [{ jadwal_ids: ['j1'] }] });
    assert.deepEqual([b.kelas, b.mapel, b.guruAsal, rentangJam(b)], ['-', '-', '-', '- sampai -']);
    assert.equal(dipilihOleh({ dipilih_oleh: null }), '');
    assert.equal(dipilihOleh({ dipilih_oleh: null, peran_pemilih: 'ADMIN' }), 'Dipilih oleh admin');
    assert.equal(dipilihOleh({ dipilih_oleh: 'Guru Tiga', peran_pemilih: 'PIKET' }), 'Dipilih oleh Guru Tiga (guru piket)');
  });
});

// Bentuk jawaban GET /guru/piket/dasbor pada uji peramban PB6: blok dua jam, dua kelompok pengganti berbeda. Nama karangan.
describe('blok dua jam dengan beberapa kelompok pengganti (PB6 temuan 1)', () => {
  const blok = (lain = {}) => sesi({
    kelompok_kunci: 'jam1', jadwal_ids: ['jam1', 'jam2'], jam_mulai: '00:00:00', jam_selesai: '02:55:00', kebutuhan: 'IZIN',
    penggantian: ganti({ kelompok_id: 'ga', pengganti: guru(7, 'Lestari Anindya, S.Pd.'), fase: 'BERJALAN' }), ...lain,
  });
  const entri = (kelompok_id, jam_mulai, jam_selesai, nama, lain = {}) => ({
    kelompok_id, status: 'DIKONFIRMASI', jadwal_ids: [kelompok_id === 'ga' ? 'jam1' : 'jam2'], jam_mulai, jam_selesai,
    kelas: 'X Contoh', mata_pelajaran: 'Matematika', guru_asal: guru(1, 'Guru Satu'), pengganti: guru(kelompok_id === 'ga' ? 7 : 8, nama),
    fase: 'BERJALAN', ...lain,
  });
  const lestari = entri('ga', '00:00:00', '01:55:00', 'Lestari Anindya, S.Pd.');
  const gilang = entri('gb', '01:55:00', '02:55:00', 'Gilang Ramadhan, S.Pd.', { fase: 'MENUNGGU_JAM' });
  const lainnya = sesi({ kelompok_kunci: 'k9', jadwal_ids: ['j9'], jam_mulai: '22:30:00', jam_selesai: '23:50:00', kebutuhan: 'BELUM_ISI' });
  const dasbor = (sesiList, penggantian, ringkasan = { butuh_pengganti: 2, sudah_ditugaskan: 1, belum_ditangani: 1, terisi: 0 }) => ({
    sesi: sesiList, penggantian, ringkasan,
  });

  it('dua kelompok: satu baris per kelompok, urut menurut jam, tanpa baris yatim di bawah, dan hitungan ikut', () => {
    const d = dasbor([blok(), lainnya], [lestari, gilang]);
    const { baris, tambahan } = susunPiket(d);
    assert.deepEqual(baris.map((b) => [b.kunci, rentangJam(b), b.penggantian?.pengganti?.nama ?? null]), [
      ['jam1#ga', '00.00 sampai 01.55', 'Lestari Anindya, S.Pd.'],
      ['jam1#gb', '01.55 sampai 02.55', 'Gilang Ramadhan, S.Pd.'],
      ['k9', '22.30 sampai 23.50', null],
    ]);
    assert.deepEqual(baris.map((b) => b.jadwalIds), [['jam1'], ['jam2'], ['j9']]);
    assert.equal(baris.some((b) => rentangJam(b) === '00.00 sampai 02.55'), false);
    assert.equal(baris.filter((b) => b.penggantian).length, 2);
    // Server menghitung sesi terpecah satu kali; yang tampil dua.
    assert.equal(tambahan, 1);
    assert.equal(angkaRingkasan(d, 'sudah_ditugaskan', tambahan), 2);
    assert.equal(angkaRingkasan(d, 'butuh_pengganti', tambahan), 2);
    assert.equal(angkaRingkasan({ ringkasan: {} }, 'terisi', 0), null);
    // Ubah dan batalkan memakai kelompok dan jam masing-masing.
    assert.deepEqual(baris.slice(0, 2).map((b) => [b.penggantian.kelompok_id, bolehUbah(b), bolehTunjuk(b)]), [['ga', true, false], ['gb', true, false]]);
  });

  it('satu kelompok: tampilan tidak berubah (rentang blok penuh, satu nama, penggantian yatim tetap baris sendiri)', () => {
    const satu = susunPiket(dasbor([blok()], [lestari]));
    assert.equal(satu.tambahan, 0);
    assert.deepEqual(satu.baris.map((b) => [b.kunci, rentangJam(b), b.penggantian.pengganti.nama, b.jadwalIds]), [
      ['jam1', '00.00 sampai 02.55', 'Lestari Anindya, S.Pd.', ['jam1', 'jam2']],
    ]);
    assert.deepEqual(susunBarisPiket(dasbor([blok()], [lestari])).map((b) => b.kunci), ['jam1']);
    const yatim = susunPiket(dasbor([blok({ penggantian: null })], [{ ...lestari, jadwal_ids: ['jx'], kelas: 'XI Lain' }]));
    assert.deepEqual(yatim.baris.map((b) => b.kunci), ['jam1', 'ganti-ga']);
  });

  it('dua kelompok dengan satu sudah terisi: kelompok terisi tidak dapat diubah, yang lain tetap', () => {
    const { baris } = susunPiket(dasbor([blok({ terisi: true })], [{ ...lestari, fase: 'TERISI' }, gilang]));
    assert.deepEqual(baris.map((b) => [b.penggantian.pengganti.nama, b.penggantian.fase, b.terisi, bolehUbah(b)]), [
      ['Lestari Anindya, S.Pd.', 'TERISI', true, false],
      ['Gilang Ramadhan, S.Pd.', 'MENUNGGU_JAM', false, true],
    ]);
  });

  it('jam yang belum punya pengganti menjadi baris sendiri dengan jamnya, dan dapat ditunjuk', () => {
    const tiga = blok({ jadwal_ids: ['jam1', 'jam2', 'jam3'], jam_selesai: '03:55:00' });
    const { baris, tambahan } = susunPiket(dasbor([tiga], [lestari, gilang]));
    assert.deepEqual(baris.map((b) => [rentangJam(b), b.penggantian?.pengganti?.nama ?? null, b.jadwalIds]), [
      ['00.00 sampai 01.55', 'Lestari Anindya, S.Pd.', ['jam1']],
      ['01.55 sampai 02.55', 'Gilang Ramadhan, S.Pd.', ['jam2']],
      ['02.55 sampai 03.55', null, ['jam3']],
    ]);
    assert.equal(tambahan, 1);
    assert.equal(bolehTunjuk(baris[2]), true);
    assert.deepEqual(badanTunjuk(baris[2], 9, '').jadwal_pelajaran_ids, ['jam3']);
  });

  it('data ambigu jatuh ke perilaku lama tanpa galat', () => {
    // Kelompok pada sesi tidak ada di larik atas.
    const tanpaAtas = susunPiket(dasbor([blok()], []));
    assert.deepEqual(tanpaAtas.baris.map((b) => [b.kunci, rentangJam(b)]), [['jam1', '00.00 sampai 02.55']]);
    assert.equal(tanpaAtas.tambahan, 0);
    // Penggantian pada sesi tidak termasuk dua kelompok di larik atas.
    const lain = susunPiket(dasbor([blok()], [entri('gx', '00:00:00', '01:55:00', 'A'), entri('gy', '01:55:00', '02:55:00', 'B')]));
    assert.equal(lain.tambahan, 0);
    assert.equal(lain.baris[0].kunci, 'jam1');
    // Jam bertumpang dan jam rusak.
    const tumpang = susunPiket(dasbor([blok()], [lestari, { ...gilang, jam_mulai: '01:00:00' }]));
    assert.equal(tumpang.tambahan, 0);
    const rusak = susunPiket(dasbor([blok()], [lestari, { ...gilang, jam_mulai: undefined, jam_selesai: null }]));
    assert.equal(rusak.baris[0].kunci, 'jam1');
    assert.doesNotThrow(() => susunPiket({}));
    assert.doesNotThrow(() => susunPiket({ sesi: [{}], penggantian: [{}, null] }));
  });

  it('entri dibatalkan tidak dihitung sebagai kelompok', () => {
    const { baris, tambahan } = susunPiket(dasbor([blok()], [lestari, { ...gilang, status: 'DIBATALKAN' }]));
    assert.equal(tambahan, 0);
    assert.equal(baris.length, 1);
  });
});

describe('alasan dan badan penunjukan', () => {
  const [izin, lain] = susunBarisPiket({ sesi: [sesi(), sesi({ kelompok_kunci: 'k2', kebutuhan: 'BELUM_ISI' })] });

  it('guru berizin: IZIN, alasan boleh kosong dan tidak dikirim', () => {
    assert.equal(periksaAlasan('IZIN', '  '), '');
    assert.deepEqual(badanTunjuk(izin, 2, '  '), { jadwal_pelajaran_ids: ['j1', 'j2'], pengganti_pegawai_id: 2, alasan_jenis: 'IZIN' });
  });

  it('selain itu BERHALANGAN, alasan wajib 5 sampai 300 karakter', () => {
    assert.match(periksaAlasan('BERHALANGAN', 'abcd'), /wajib/);
    assert.equal(periksaAlasan('BERHALANGAN', ' abcde '), '');
    assert.match(periksaAlasan('BERHALANGAN', 'a'.repeat(301)), /paling banyak 300/);
    assert.deepEqual(badanTunjuk(lain, 2, ' Rapat dinas '), {
      jadwal_pelajaran_ids: ['j1', 'j2'], pengganti_pegawai_id: 2, alasan_jenis: 'BERHALANGAN', alasan: 'Rapat dinas',
    });
  });

  it('jam yang dilewati disebut menurut urutannya dalam sesi', () => {
    assert.equal(pesanDilewati(izin, []), '');
    assert.equal(pesanDilewati(izin, ['j2']), 'Jam ke 2 pada sesi Matematika · X Contoh, 07.10 sampai 08.40 sudah diisi, jadi tidak digantikan.');
    assert.match(pesanDilewati(izin, ['jx']), /^1 jam pada sesi/);
  });
});

describe('teks keadaan dan galat', () => {
  it('alasan tutup dan alasan kosong punya keterangan; nilai tak dikenal tidak mengarang', () => {
    assert.equal(teksTutup('LIBUR')[0], 'Hari ini libur');
    assert.equal(teksTutup('BERIZIN')[0], 'Tercatat berizin hari ini');
    assert.equal(teksTutup(undefined)[0], 'Piket belum terbuka');
    assert.equal(teksKosong(null), null);
    assert.equal(teksKosong('TIDAK_ADA_SEMESTER')[0], 'Belum ada semester aktif');
  });

  it('pesan server dipakai; jenis galat; 404 tanpa kode berarti server belum mendukung', () => {
    const galat = (status, data = {}, headers = {}) => ({ response: { status, data, headers } });
    assert.equal(uraiGalatPiket(galat(409, { kode: 'PENGGANTI_BENTROK', message: 'Guru pengganti bentrok' })).pesan, 'Guru pengganti bentrok');
    assert.equal(uraiGalatPiket(galat(403, { kode: 'BUKAN_PIKET_SAAT_INI', msg: 'Akses ditolak' })).jenis, 'bukan_piket');
    assert.equal(uraiGalatPiket(galat(429, { msg: 'Terlalu banyak' }, { 'retry-after': '30' })).jenis, 'sibuk');
    assert.equal(uraiGalatPiket(galat(404)).jenis, 'belum_ada');
    assert.equal(uraiGalatPiket(galat(404, { kode: 'JADWAL_TIDAK_DITEMUKAN', message: 'Jadwal tidak ditemukan' })).jenis, 'ditolak');
    assert.equal(uraiGalatPiket(new Error('putus')).jenis, 'jaringan');
  });
});
