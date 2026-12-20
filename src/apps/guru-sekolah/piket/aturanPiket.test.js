// Aturan murni layar Piket. Semua nama karangan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  angkaRingkasan, badanTunjuk, bolehGanti, bolehTunjuk, bolehUbah, dipilihOleh, periksaAlasan, pesanDilewati, rentangJam, susunBarisPiket, teksKosong, teksTutup,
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
  const susun = (d) => ({ baris: susunBarisPiket(d) });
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

  it('dua kelompok: satu baris per kelompok, urut menurut jam, tanpa baris yatim di bawah', () => {
    const d = dasbor([blok(), lainnya], [lestari, gilang]);
    const { baris } = susun(d);
    assert.deepEqual(baris.map((b) => [b.kunci, rentangJam(b), b.penggantian?.pengganti?.nama ?? null]), [
      ['jam1#ga', '00.00 sampai 01.55', 'Lestari Anindya, S.Pd.'],
      ['jam1#gb', '01.55 sampai 02.55', 'Gilang Ramadhan, S.Pd.'],
      ['k9', '22.30 sampai 23.50', null],
    ]);
    assert.deepEqual(baris.map((b) => b.jadwalIds), [['jam1'], ['jam2'], ['j9']]);
    assert.equal(baris.some((b) => rentangJam(b) === '00.00 sampai 02.55'), false);
    assert.equal(baris.filter((b) => b.penggantian).length, 2);
    assert.deepEqual(baris.slice(0, 2).map((b) => [bolehGanti(b), b.jadwalIds.length > 0]), [[true, true], [true, true]]);
    // Ubah dan batalkan memakai kelompok dan jam masing-masing.
    assert.deepEqual(baris.slice(0, 2).map((b) => [b.penggantian.kelompok_id, bolehUbah(b), bolehTunjuk(b)]), [['ga', true, false], ['gb', true, false]]);
  });

  it('satu kelompok: tampilan tidak berubah (rentang blok penuh, satu nama, penggantian yatim tetap baris sendiri)', () => {
    const satu = susun(dasbor([blok()], [lestari]));
    assert.deepEqual(satu.baris.map((b) => [b.kunci, rentangJam(b), b.penggantian.pengganti.nama, b.jadwalIds]), [
      ['jam1', '00.00 sampai 02.55', 'Lestari Anindya, S.Pd.', ['jam1', 'jam2']],
    ]);
    assert.deepEqual(susunBarisPiket(dasbor([blok()], [lestari])).map((b) => b.kunci), ['jam1']);
    const yatim = susun(dasbor([blok({ penggantian: null })], [{ ...lestari, jadwal_ids: ['jx'], kelas: 'XI Lain' }]));
    assert.deepEqual(yatim.baris.map((b) => b.kunci), ['jam1', 'ganti-ga']);
  });

  it('dua kelompok dengan satu sudah terisi: kelompok terisi tidak dapat diubah, yang lain tetap', () => {
    const { baris } = susun(dasbor([blok({ terisi: true })], [{ ...lestari, fase: 'TERISI' }, gilang]));
    assert.deepEqual(baris.map((b) => [b.penggantian.pengganti.nama, b.penggantian.fase, b.terisi, bolehUbah(b)]), [
      ['Lestari Anindya, S.Pd.', 'TERISI', true, false],
      ['Gilang Ramadhan, S.Pd.', 'MENUNGGU_JAM', false, true],
    ]);
  });

  it('jam yang belum punya pengganti menjadi baris sendiri dengan jamnya, dan dapat ditunjuk', () => {
    const tiga = blok({ jadwal_ids: ['jam1', 'jam2', 'jam3'], jam_selesai: '03:55:00' });
    const { baris } = susun(dasbor([tiga], [lestari, gilang]));
    assert.deepEqual(baris.map((b) => [rentangJam(b), b.penggantian?.pengganti?.nama ?? null, b.jadwalIds]), [
      ['00.00 sampai 01.55', 'Lestari Anindya, S.Pd.', ['jam1']],
      ['01.55 sampai 02.55', 'Gilang Ramadhan, S.Pd.', ['jam2']],
      ['02.55 sampai 03.55', null, ['jam3']],
    ]);
    assert.equal(bolehTunjuk(baris[2]), true);
    assert.deepEqual(badanTunjuk(baris[2], 9, '').jadwal_pelajaran_ids, ['jam3']);
  });

  it('data ambigu jatuh ke perilaku lama tanpa galat', () => {
    // Kelompok pada sesi tidak ada di larik atas.
    const tanpaAtas = susun(dasbor([blok()], []));
    assert.deepEqual(tanpaAtas.baris.map((b) => [b.kunci, rentangJam(b)]), [['jam1', '00.00 sampai 02.55']]);
    // Penggantian pada sesi tidak termasuk dua kelompok di larik atas.
    const lain = susun(dasbor([blok()], [entri('gx', '00:00:00', '01:55:00', 'A'), entri('gy', '01:55:00', '02:55:00', 'B')]));
    assert.equal(lain.baris[0].kunci, 'jam1');
    // Jam bertumpang dan jam rusak.
    const tumpang = susun(dasbor([blok()], [lestari, { ...gilang, jam_mulai: '01:00:00' }]));
    assert.deepEqual(tumpang.baris.map((b) => b.kunci), ['jam1', 'ganti-gb']);
    const rusak = susun(dasbor([blok()], [lestari, { ...gilang, jam_mulai: undefined, jam_selesai: null }]));
    assert.equal(rusak.baris[0].kunci, 'jam1');
    assert.doesNotThrow(() => susun({}));
    assert.doesNotThrow(() => susun({ sesi: [{}], penggantian: [{}, null] }));
  });

  it('entri rusak tanpa kelompok_id tidak pernah menjadi baris ganti-undefined dengan tombol Batalkan', () => {
    const daftar = (d) => susun(d).baris;
    const semua = [
      ...daftar({ sesi: [{}], penggantian: [{}, null] }),
      ...daftar({ penggantian: [{}, {}, null, { status: 'DIKONFIRMASI' }, { kelompok_id: '' }] }),
      ...daftar(dasbor([blok()], [lestari, gilang, {}, null, { jam_mulai: '00:00:00' }])),
    ];
    assert.equal(semua.some((b) => b.kunci.includes('undefined')), false);
    assert.equal(semua.some((b) => b.penggantian && !b.penggantian.kelompok_id), false);
    assert.deepEqual(daftar({ penggantian: [{}, {}, null] }), []);
    // Entri sah tetap tampil sebagai baris sendiri di antara yang rusak.
    assert.deepEqual(daftar({ penggantian: [{}, { ...lestari, jadwal_ids: ['jx'] }, {}] }).map((b) => b.kunci), ['ganti-ga']);
    // Entri rusak tidak menambah baris apa pun, jadi tidak ada kunci ganti-* yang dapat bertabrakan.
    const kunci = daftar({ sesi: [{}, {}], penggantian: [{}, {}] }).map((b) => b.kunci);
    assert.equal(kunci.some((k) => k.startsWith('ganti-')), false);
  });

  it('entri dibatalkan tidak dihitung sebagai kelompok', () => {
    const { baris } = susun(dasbor([blok()], [lestari, { ...gilang, status: 'DIBATALKAN' }]));
    assert.equal(baris.length, 1);
  });
});

describe('blok dengan beberapa kelompok: cabang tambahan (putaran 2)', () => {
  const susun = (d) => susunBarisPiket(d);
  const sesiTiga = (lain = {}) => sesi({
    kelompok_kunci: 't', jadwal_ids: ['t1', 't2', 't3'], jam_mulai: '07:00:00', jam_selesai: '09:55:00', kebutuhan: 'IZIN',
    penggantian: ganti({ kelompok_id: 'ka', pengganti: guru(7, 'Pengganti A') }), ...lain,
  });
  const grup = (kelompok_id, jadwal_ids, jam_mulai, jam_selesai, nama, lain = {}) => ({
    kelompok_id, status: 'DIKONFIRMASI', jadwal_ids, jam_mulai, jam_selesai, pengganti: guru(9, nama), fase: 'BERJALAN', ...lain,
  });
  const ka = grup('ka', ['t1'], '07:00:00', '07:55:00', 'Pengganti A');
  const kb = grup('kb', ['t2'], '07:55:00', '08:55:00', 'Pengganti B');
  const kc = grup('kc', ['t3'], '08:55:00', '09:55:00', 'Pengganti C');
  const ringkasan = { butuh_pengganti: 1, sudah_ditugaskan: 1, belum_ditangani: 0, terisi: 0 };
  const dasbor = (daftar, atas) => ({ sesi: daftar, penggantian: atas, ringkasan });

  it('angka ringkasan selalu apa adanya dari server, juga yang sudah per kelompok; yang tidak ada ditulis "-"', () => {
    const terpecah = dasbor([sesiTiga()], [ka, kb, kc]);
    assert.equal(susun(terpecah).length, 3);
    assert.deepEqual(['butuh_pengganti', 'sudah_ditugaskan', 'belum_ditangani', 'terisi'].map((k) => angkaRingkasan(terpecah, k)), [1, 1, 0, 0]);
    const perKelompok = { ...terpecah, ringkasan: { ...ringkasan, sudah_ditugaskan: 3 } };
    assert.equal(angkaRingkasan(perKelompok, 'sudah_ditugaskan'), 3);
    assert.equal(angkaRingkasan({ ringkasan: {} }, 'terisi'), null);
    assert.equal(angkaRingkasan({}, 'terisi'), null);
    assert.equal(angkaRingkasan({ ringkasan: { terisi: '2' } }, 'terisi'), null);
  });

  it('tiga kelompok: tiga baris urut jam; urutan masukan terbalik hasilnya sama', () => {
    const ambil = (atas) => susun(dasbor([sesiTiga()], atas)).map((b) => [b.kunci, rentangJam(b), b.penggantian.pengganti.nama, b.jadwalIds]);
    const benar = [
      ['t#ka', '07.00 sampai 07.55', 'Pengganti A', ['t1']],
      ['t#kb', '07.55 sampai 08.55', 'Pengganti B', ['t2']],
      ['t#kc', '08.55 sampai 09.55', 'Pengganti C', ['t3']],
    ];
    assert.deepEqual(ambil([ka, kb, kc]), benar);
    assert.deepEqual(ambil([kc, kb, ka]), benar);
    assert.deepEqual(ambil([kb, kc, ka]), benar);
  });

  it('penggantian sesi null dengan dua kelompok cocok: tetap dipecah dan tidak ada baris yatim', () => {
    const baris = susun(dasbor([sesiTiga({ penggantian: null })], [ka, kb, kc]));
    assert.equal(baris.length, 3);
    assert.equal(baris.every((b) => b.penggantian), true);
  });

  it('kelompok tanpa jadwal_ids: satu baris seperti dulu, kelompok lain tetap tampil, Ganti tidak pernah tanpa jam', () => {
    // Dua kelompok menutup seluruh blok, tanpa celah, dan tidak membawa jadwal_ids.
    const sesiDua = sesi({ kelompok_kunci: 'd', jadwal_ids: ['d1', 'd2'], jam_mulai: '07:00:00', jam_selesai: '08:55:00', penggantian: ganti({ kelompok_id: 'kx' }) });
    const x = grup('kx', undefined, '07:00:00', '07:55:00', 'Pengganti X');
    const y = grup('ky', undefined, '07:55:00', '08:55:00', 'Pengganti Y');
    const semua = susun(dasbor([sesiDua], [x, y]));
    assert.deepEqual(semua.map((b) => b.kunci), ['d', 'ganti-ky']);
    assert.deepEqual(semua[0].jadwalIds, ['d1', 'd2']);
    assert.equal(rentangJam(semua[0]), '07.00 sampai 08.55');
    // Satu kelompok punya id, satu tidak: tidak dipecah.
    const campur = susun(dasbor([sesiDua], [grup('kx', ['d1'], '07:00:00', '07:55:00', 'X'), y]));
    assert.deepEqual(campur.map((b) => b.kunci), ['d', 'ganti-ky']);
    // Ganti hanya ditawarkan bila baris membawa jam; Batalkan tetap.
    const yatim = semua[1];
    assert.deepEqual(yatim.jadwalIds, []);
    assert.deepEqual([bolehUbah(yatim), bolehGanti(yatim)], [true, false]);
    assert.equal(bolehGanti(semua[0]), true);
    // Tidak ada baris yang menawarkan Ganti dengan jam kosong pada data apa pun di atas.
    [...semua, ...campur, ...susun(dasbor([sesiTiga()], [ka, kb, kc]))].forEach((b) => assert.equal(!bolehGanti(b) || b.jadwalIds.length > 0, true));
  });

  it('entri tanpa status dianggap aktif di sesi maupun sebagai baris sendiri; DIBATALKAN dibuang', () => {
    const tanpaStatus = (g) => ({ ...g, status: undefined });
    const pecah = susun(dasbor([sesiTiga({ penggantian: null })], [tanpaStatus(ka), tanpaStatus(kb), tanpaStatus(kc)]));
    assert.equal(pecah.length, 3);
    // Pemecahan gagal (jam tumpang): kelompok tanpa status tetap tampil sebagai baris sendiri.
    const jatuh = susun(dasbor([sesiTiga()], [ka, tanpaStatus({ ...kb, jam_mulai: '07:30:00' })]));
    assert.deepEqual(jatuh.map((b) => b.kunci), ['t', 'ganti-kb']);
    const batal = susun(dasbor([sesiTiga()], [ka, { ...kb, status: 'DIBATALKAN' }]));
    assert.deepEqual(batal.map((b) => b.kunci), ['t']);
  });

  it('id jam yang dipegang dua kelompok: tidak dipecah', () => {
    const baris = susun(dasbor([sesiTiga()], [ka, { ...kb, jadwal_ids: ['t1'] }]));
    assert.deepEqual(baris.map((b) => b.kunci), ['t', 'ganti-kb']);
  });

  it('baris sisa: terisi mengikuti heuristik yang sama dengan kelompok dan memilih tombol yang paling aman', () => {
    const sesiSisa = (lain) => sesiTiga({ kebutuhan: null, ...lain });
    const sisaDari = (d) => susun(d).find((b) => b.kunci === 't#sisa');
    // Sesi terisi dan tidak ada kelompok yang diketahui terisi: jam terisi pasti di sisa, tombol tidak ditawarkan.
    assert.equal(bolehTunjuk(sisaDari(dasbor([sesiSisa({ terisi: true })], [ka, kb]))), false);
    // Kelompok terisi menurut fase atau menurut `terisi`: jam sisa tidak diketahui, tombol tetap tampil.
    assert.equal(bolehTunjuk(sisaDari(dasbor([sesiSisa({ terisi: true })], [{ ...ka, fase: 'TERISI' }, kb]))), true);
    assert.equal(bolehTunjuk(sisaDari(dasbor([sesiSisa({ terisi: true })], [{ ...ka, fase: undefined, terisi: true }, kb]))), true);
    // Tidak ada yang terisi: tombol tampil dan memuat jam sisa saja.
    const bebas = sisaDari(dasbor([sesiSisa()], [ka, kb]));
    assert.equal(bolehTunjuk(bebas), true);
    assert.deepEqual(badanTunjuk(bebas, 3, '').jadwal_pelajaran_ids, ['t3']);
    assert.equal(rentangJam(bebas), '08.55 sampai 09.55');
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
