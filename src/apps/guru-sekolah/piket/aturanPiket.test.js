// Aturan murni layar Piket. Semua nama karangan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  lewatBatasTunjuk,
  angkaRingkasan, badanTunjuk, bolehGanti, bolehTunjuk, bolehUbah, dipilihOleh, guruBerizin, periksaAlasan, pesanDilewati, rentangJam, susunBarisPiket, teksKosong, teksTutup,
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
    assert.equal(dipilihOleh({ dipilih_oleh: 'Guru Tiga', peran_pemilih: 'WAKA' }), 'Dipilih oleh Guru Tiga (Waka Kurikulum)');
    assert.equal(dipilihOleh({ dipilih_oleh: null, peran_pemilih: 'WAKA' }), 'Dipilih oleh Waka Kurikulum');
    assert.equal(dipilihOleh({ dipilih_oleh: null, peran_pemilih: 'NILAI_BARU' }), 'Dipilih oleh admin');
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

  it('satu kelompok yang menutup seluruh jam blok: tampilan tidak berubah (rentang blok penuh, satu nama, penggantian yatim tetap baris sendiri)', () => {
    const penuh = { ...lestari, jadwal_ids: ['jam1', 'jam2'], jam_selesai: '02:55:00' };
    const satu = susun(dasbor([blok()], [penuh]));
    assert.deepEqual(satu.baris.map((b) => [b.kunci, rentangJam(b), b.penggantian.pengganti.nama, b.jadwalIds]), [
      ['jam1', '00.00 sampai 02.55', 'Lestari Anindya, S.Pd.', ['jam1', 'jam2']],
    ]);
    assert.deepEqual(susunBarisPiket(dasbor([blok()], [penuh])).map((b) => b.kunci), ['jam1']);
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
    // Hanya kelompok aktif yang dihitung: Lestari memegang jam pertama saja, jam kedua menjadi baris sisa tanpa nama Gilang.
    assert.deepEqual(baris.map((b) => [b.kunci, b.penggantian?.pengganti?.nama ?? null]), [['jam1#ga', 'Lestari Anindya, S.Pd.'], ['jam1#sisa', null]]);
    const penuh = susun(dasbor([blok()], [{ ...lestari, jadwal_ids: ['jam1', 'jam2'], jam_selesai: '02:55:00' }, { ...gilang, status: 'DIBATALKAN' }]));
    assert.deepEqual(penuh.baris.map((b) => b.kunci), ['jam1']);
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
    // Satu kelompok punya id dan sebagian jam, yang lain tanpa id menyentuh jam sesi: tidak diketahui jam sisa sudah dipegang.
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
    assert.deepEqual(batal.map((b) => b.kunci), ['t#ka', 't#sisa']);
    assert.equal(batal.some((b) => b.penggantian?.kelompok_id === 'kb'), false);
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

  it('guru_asal dari kandidat menentukan; tanpa guru_asal menurut kebutuhan baris', () => {
    assert.equal(guruBerizin(lain, { berizin: true }), true);
    assert.equal(guruBerizin(izin, { berizin: false }), false);
    for (const tidakAda of [undefined, null, {}]) {
      assert.equal(guruBerizin(izin, tidakAda), true);
      assert.equal(guruBerizin(lain, tidakAda), false);
    }
  });

  it('guru berizin: alasan boleh kosong; jenis alasan tidak pernah dikirim', () => {
    assert.equal(periksaAlasan(true, '  '), '');
    assert.deepEqual(badanTunjuk(izin, 2, '  '), { jadwal_pelajaran_ids: ['j1', 'j2'], pengganti_pegawai_id: 2 });
  });

  it('guru berizin: alasan yang diisi harus 5 sampai 300 karakter, sama dengan halaman admin', () => {
    for (const teks of ['a', ' abc ', 'abcd']) assert.equal(periksaAlasan(true, teks), 'Alasan paling sedikit 5 karakter, atau dikosongkan.');
    assert.equal(periksaAlasan(true, ' abcde '), '');
    assert.equal(periksaAlasan(true, 'a'.repeat(300)), '');
    assert.match(periksaAlasan(true, 'a'.repeat(301)), /paling banyak 300/);
  });

  it('selain itu alasan wajib 5 sampai 300 karakter', () => {
    assert.match(periksaAlasan(false, 'abcd'), /wajib/);
    assert.equal(periksaAlasan(false, ' abcde '), '');
    assert.match(periksaAlasan(false, 'a'.repeat(301)), /paling banyak 300/);
    assert.deepEqual(badanTunjuk(lain, 2, ' Rapat dinas '), {
      jadwal_pelajaran_ids: ['j1', 'j2'], pengganti_pegawai_id: 2, alasan: 'Rapat dinas',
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

// Satu kelompok pengganti yang hanya memegang sebagian jam blok (terjadi sesudah salah satu dari dua penugasan dibatalkan).
describe('blok dengan satu kelompok yang memegang sebagian jam', () => {
  const susun = (d) => susunBarisPiket(d);
  const blok2 = (lain = {}) => sesi({
    kelompok_kunci: 'b', jadwal_ids: ['j1', 'j2'], jam_mulai: '04:30:00', jam_selesai: '05:30:00', kebutuhan: 'IZIN', ...lain,
  });
  const blok3 = (lain = {}) => sesi({
    kelompok_kunci: 'c', jadwal_ids: ['k1', 'k2', 'k3'], jam_mulai: '07:00:00', jam_selesai: '09:55:00', kebutuhan: 'IZIN', ...lain,
  });
  const grup = (kelompok_id, jadwal_ids, jam_mulai, jam_selesai, nama, lain = {}) => ({
    kelompok_id, status: 'DIKONFIRMASI', jadwal_ids, jam_mulai, jam_selesai, pengganti: guru(9, nama), fase: 'MENUNGGU_JAM', ...lain,
  });
  const g2 = grup('gb', ['j2'], '05:00:00', '05:30:00', 'Gilang Ramadhan, S.Pd.');
  const g1 = grup('ga', ['j1'], '04:30:00', '05:00:00', 'Lestari Anindya, S.Pd.');
  const ringkasan = { butuh_pengganti: 1, sudah_ditugaskan: 1, belum_ditangani: 0, terisi: 0 };
  const dasbor = (daftar, atas, r = ringkasan) => ({ sesi: daftar, penggantian: atas, ringkasan: r });
  const ringkas = (baris) => baris.map((b) => [b.kunci, rentangJam(b), b.penggantian?.pengganti?.nama ?? null, b.jadwalIds]);

  it('blok [J1,J2] dengan satu kelompok [J2]: baris sisa J1 dengan Pilih pengganti, lalu baris kelompok J2', () => {
    [null, ganti({ kelompok_id: 'gb' })].forEach((penggantianSesi) => {
      const baris = susun(dasbor([blok2({ penggantian: penggantianSesi })], [g2]));
      assert.deepEqual(ringkas(baris), [
        ['b#sisa', '04.30 sampai 05.00', null, ['j1']],
        ['b#gb', '05.00 sampai 05.30', 'Gilang Ramadhan, S.Pd.', ['j2']],
      ]);
      assert.deepEqual([bolehTunjuk(baris[0]), bolehUbah(baris[0]), bolehGanti(baris[0])], [true, false, false]);
      assert.deepEqual([bolehTunjuk(baris[1]), bolehUbah(baris[1]), bolehGanti(baris[1])], [false, true, true]);
      assert.deepEqual(badanTunjuk(baris[0], 3, '').jadwal_pelajaran_ids, ['j1']);
      assert.equal(new Set(baris.map((b) => b.kunci)).size, baris.length);
      assert.equal(baris.some((b) => rentangJam(b) === '04.30 sampai 05.30'), false);
    });
  });

  it('blok [J1,J2] dengan satu kelompok [J1]: baris kelompok J1, lalu baris sisa J2', () => {
    const baris = susun(dasbor([blok2({ penggantian: ganti({ kelompok_id: 'ga' }) })], [g1]));
    assert.deepEqual(ringkas(baris), [
      ['b#ga', '04.30 sampai 05.00', 'Lestari Anindya, S.Pd.', ['j1']],
      ['b#sisa', '05.00 sampai 05.30', null, ['j2']],
    ]);
    assert.deepEqual(baris.map((b) => [bolehTunjuk(b), bolehUbah(b)]), [[false, true], [true, false]]);
    assert.deepEqual(badanTunjuk(baris[1], 3, '').jadwal_pelajaran_ids, ['j2']);
  });

  it('satu kelompok yang menutup seluruh jam blok tetap satu baris seperti dulu', () => {
    const penuh = grup('gp', ['j1', 'j2'], '04:30:00', '05:30:00', 'Pengganti Penuh');
    const baris = susun(dasbor([blok2({ penggantian: ganti({ kelompok_id: 'gp' }) })], [penuh]));
    assert.deepEqual(ringkas(baris), [['b', '04.30 sampai 05.30', 'Guru Dua', ['j1', 'j2']]]);
    assert.equal(baris[0].penggantian.kelompok_id, 'gp');
    // Kelompok penuh dengan urutan jadwal_ids terbalik di entri: tetap satu baris karena penggantian sesi menunjuk kelompok itu.
    const terbalik = susun(dasbor([blok2({ penggantian: ganti({ kelompok_id: 'gp' }) })], [{ ...penuh, jadwal_ids: ['j2', 'j1'] }]));
    assert.deepEqual(ringkas(terbalik), [['b', '04.30 sampai 05.30', 'Guru Dua', ['j1', 'j2']]]);
    assert.equal(terbalik[0].penggantian.kelompok_id, 'gp');
    // Penggantian sesi null: kelompok itu tidak menempel pada sesi, jadi tampil sebagai baris sendiri di bawah sesi kosong.
    const yatim = susun(dasbor([blok2({ penggantian: null })], [{ ...penuh, jadwal_ids: ['j2', 'j1'] }]));
    assert.deepEqual(yatim.map((b) => b.kunci), ['b', 'ganti-gp']);
  });

  it('kelompok yang jadwal_ids-nya bukan bagian blok tidak memecah blok; ia tetap baris sendiri', () => {
    const asing = grup('gx', ['jx'], '05:00:00', '05:30:00', 'Pengganti Asing');
    const sebagian = grup('gy', ['j2', 'jx'], '05:00:00', '05:30:00', 'Pengganti Campur');
    [asing, sebagian].forEach((e) => {
      const baris = susun(dasbor([blok2()], [e]));
      assert.deepEqual(baris.map((b) => b.kunci), ['b', `ganti-${e.kelompok_id}`]);
      assert.deepEqual(baris[0].jadwalIds, ['j1', 'j2']);
      assert.equal(rentangJam(baris[0]), '04.30 sampai 05.30');
    });
  });

  it('kelompok yang sudah TERISI: tidak dapat diubah; heuristik terisi baris sisa tetap aman', () => {
    const terisi = { ...g2, fase: 'TERISI' };
    const sisaDari = (d) => susun(d).find((b) => b.kunci === 'b#sisa');
    const baris = susun(dasbor([blok2({ terisi: true })], [terisi]));
    assert.deepEqual(baris.map((b) => [b.kunci, b.terisi, bolehUbah(b), bolehGanti(b), bolehTunjuk(b)]), [
      ['b#sisa', false, false, false, true],
      ['b#gb', true, false, false, false],
    ]);
    // Kelompok tidak diketahui terisi dan sesi punya jam terisi: jam terisi pasti di sisa, tombol tidak ditawarkan.
    assert.equal(bolehTunjuk(sisaDari(dasbor([blok2({ terisi: true, kebutuhan: null })], [g2]))), false);
    // Sesi tanpa jam terisi: tombol tampil.
    assert.equal(bolehTunjuk(sisaDari(dasbor([blok2({ kebutuhan: null })], [g2]))), true);
  });

  it('blok tiga jam dengan satu kelompok di tengah: dua baris sisa, tiga baris urut jam, kunci unik', () => {
    const tengah = grup('gt', ['k2'], '07:55:00', '08:55:00', 'Pengganti Tengah');
    [null, ganti({ kelompok_id: 'gt' })].forEach((penggantianSesi) => {
      const baris = susun(dasbor([blok3({ penggantian: penggantianSesi })], [tengah]));
      assert.deepEqual(ringkas(baris), [
        ['c#sisa-1', '07.00 sampai 07.55', null, ['k1']],
        ['c#gt', '07.55 sampai 08.55', 'Pengganti Tengah', ['k2']],
        ['c#sisa-2', '08.55 sampai 09.55', null, ['k3']],
      ]);
      assert.deepEqual(baris.map((b) => [bolehTunjuk(b), bolehUbah(b)]), [[true, false], [false, true], [true, false]]);
      assert.equal(new Set(baris.map((b) => b.kunci)).size, 3);
    });
    // Dua baris sisa: jam terisi tidak diketahui ada di mana, jadi kedua tombol tampil.
    const terisi = susun(dasbor([blok3({ terisi: true, kebutuhan: null })], [tengah]));
    assert.deepEqual(terisi.filter((b) => !b.penggantian).map(bolehTunjuk), [true, true]);
  });

  it('blok tiga jam dengan satu kelompok di awal atau di akhir: satu baris sisa memuat dua jam berurutan', () => {
    const awal = grup('gw', ['k1'], '07:00:00', '07:55:00', 'Pengganti Awal');
    const akhir = grup('gz', ['k3'], '08:55:00', '09:55:00', 'Pengganti Akhir');
    assert.deepEqual(ringkas(susun(dasbor([blok3()], [awal]))), [
      ['c#gw', '07.00 sampai 07.55', 'Pengganti Awal', ['k1']],
      ['c#sisa', '07.55 sampai 09.55', null, ['k2', 'k3']],
    ]);
    assert.deepEqual(ringkas(susun(dasbor([blok3()], [akhir]))), [
      ['c#sisa', '07.00 sampai 08.55', null, ['k1', 'k2']],
      ['c#gz', '08.55 sampai 09.55', 'Pengganti Akhir', ['k3']],
    ]);
  });

  it('data ambigu tetap perilaku lama tanpa galat', () => {
    // Urutan jadwal_ids sesi tidak cocok dengan urutan jam kelompok.
    const terbalik = susun(dasbor([blok3({ jadwal_ids: ['k2', 'k1', 'k3'] })], [grup('gt', ['k2'], '07:55:00', '08:55:00', 'T')]));
    assert.deepEqual(terbalik.map((b) => b.kunci), ['c', 'ganti-gt']);
    const balikAwal = susun(dasbor([blok2({ jadwal_ids: ['j2', 'j1'] })], [g2]));
    assert.deepEqual(balikAwal.map((b) => b.kunci), ['b', 'ganti-gb']);
    // Jam kelompok sama dengan seluruh blok padahal id-nya hanya sebagian.
    const sama = susun(dasbor([blok2()], [grup('gs', ['j2'], '04:30:00', '05:30:00', 'S')]));
    assert.deepEqual(sama.map((b) => b.kunci), ['b', 'ganti-gs']);
    // Jam kelompok rusak atau di luar blok.
    const rusak = susun(dasbor([blok2()], [{ ...g2, jam_mulai: null }]));
    assert.deepEqual(rusak.map((b) => b.kunci), ['b', 'ganti-gb']);
    const luar = susun(dasbor([blok2()], [{ ...g2, jam_selesai: '06:30:00' }]));
    assert.deepEqual(luar.map((b) => b.kunci), ['b', 'ganti-gb']);
    // Jam kelompok mulai sebelum blok, atau seluruhnya sesudah blok: baris sisa akan memuat rentang waktu yang salah.
    const sebelum = susun(dasbor([blok2()], [{ ...g1, jam_mulai: '04:00:00' }]));
    assert.deepEqual(sebelum.map((b) => b.kunci), ['b', 'ganti-ga']);
    const sesudah = susun(dasbor([blok2({ jam_mulai: '04:30:00', jam_selesai: '05:30:00' })], [{ ...g2, jam_mulai: '06:00:00', jam_selesai: '07:00:00' }]));
    assert.deepEqual(sesudah.map((b) => b.kunci), ['b', 'ganti-gb']);
    assert.equal(sesudah[0].jadwalIds.length, 2);
    assert.equal(rentangJam(sesudah[0]), '04.30 sampai 05.30');
    // Penggantian di sesi milik kelompok lain: tidak dipecah.
    const lain = susun(dasbor([blok2({ penggantian: ganti({ kelompok_id: 'gq' }) })], [g2]));
    assert.deepEqual(lain.map((b) => b.kunci), ['b', 'ganti-gb']);
    // Kelompok tanpa jadwal_ids tidak pernah memecah blok.
    const tanpaId = susun(dasbor([blok2()], [{ ...g2, jadwal_ids: undefined }]));
    assert.deepEqual(tanpaId.map((b) => b.kunci), ['b', 'ganti-gb']);
    assert.doesNotThrow(() => susun(dasbor([blok2()], [{ ...g2, jadwal_ids: [] }, null, {}])));
    // Entri aktif lain tanpa jadwal_ids yang jamnya menyentuh blok: jam sisa mungkin sudah dipegangnya, jadi tidak dipecah.
    const tanpaJam = grup('gz', undefined, '04:30:00', '05:00:00', 'Z');
    assert.deepEqual(susun(dasbor([blok2()], [g2, tanpaJam])).map((b) => b.kunci), ['b', 'ganti-gb', 'ganti-gz']);
    assert.deepEqual(susun(dasbor([blok2()], [g2, { ...tanpaJam, jam_mulai: null }])).map((b) => b.kunci), ['b', 'ganti-gb', 'ganti-gz']);
    // Jam terbalik atau rentang tak sah pada entri tanpa jadwal_ids dianggap menyentuh (konservatif).
    [{ ...tanpaJam, jam_mulai: '10:00:00', jam_selesai: '09:00:00' }, { ...tanpaJam, jam_mulai: '10:00:00', jam_selesai: '10:00:00' }].forEach((e) => {
      assert.deepEqual(susun(dasbor([blok2()], [g2, e])).map((b) => b.kunci), ['b', 'ganti-gb', 'ganti-gz']);
    });
    // Entri tanpa jadwal_ids yang jauh dari blok, dibatalkan, atau tanpa kelompok_id tidak menghalangi pemecahan.
    const jauh = { ...tanpaJam, jam_mulai: '10:00:00', jam_selesai: '11:00:00' };
    [jauh, { ...tanpaJam, status: 'DIBATALKAN' }, { ...tanpaJam, kelompok_id: undefined }].forEach((e) => {
      assert.deepEqual(susun(dasbor([blok2()], [g2, e])).slice(0, 2).map((b) => b.kunci), ['b#sisa', 'b#gb']);
    });
  });

  it('jam kelompok yang tertukar terhadap urutan jadwal_ids: dua kelompok kembali ke perilaku lama', () => {
    const blok4 = (lain = {}) => sesi({
      kelompok_kunci: 'd', jadwal_ids: ['k1', 'k2', 'k3', 'k4'], jam_mulai: '07:00:00', jam_selesai: '11:00:00', kebutuhan: 'IZIN', ...lain,
    });
    const s1 = grup('g1', ['k1'], '09:00:00', '10:00:00', 'A');
    const s2 = grup('g2', ['k3'], '07:00:00', '08:00:00', 'B');
    // Urutan yang cocok tetap dipecah: kelompok pada k1 dan k3 dengan jam menurut urutan.
    const cocok = susun(dasbor([blok4()], [{ ...s1, jam_mulai: '07:00:00', jam_selesai: '08:00:00' }, { ...s2, jam_mulai: '09:00:00', jam_selesai: '10:00:00' }]));
    assert.deepEqual(cocok.map((b) => [b.kunci, b.jadwalIds]), [['d#g1', ['k1']], ['d#sisa-1', ['k2']], ['d#g2', ['k3']], ['d#sisa-2', ['k4']]]);
    // Tertukar: k1 berjam 09.00 dan k3 berjam 07.00, jadi urutan jadwal_ids tidak dapat dipercaya.
    assert.deepEqual(susun(dasbor([blok4()], [s1, s2])).map((b) => b.kunci), ['d', 'ganti-g1', 'ganti-g2']);
    // Blok tiga jam terbalik dengan dua kelompok di ujung.
    const terbalik = blok3({ jadwal_ids: ['k3', 'k2', 'k1'] });
    const awal = grup('gw', ['k1'], '07:00:00', '08:00:00', 'W');
    const akhir = grup('gz', ['k3'], '09:00:00', '09:55:00', 'Z');
    assert.deepEqual(susun(dasbor([terbalik], [awal, akhir])).map((b) => b.kunci), ['c', 'ganti-gw', 'ganti-gz']);
  });

  it('jadwal_ids sesi dengan id ganda: tidak dipecah, id ganda tidak terbawa ke baris sisa', () => {
    const baris = susun(dasbor([blok2({ jadwal_ids: ['j1', 'j1', 'j2'] })], [g2]));
    assert.deepEqual(baris.map((b) => b.kunci), ['b', 'ganti-gb']);
    assert.equal(baris.some((b) => new Set(b.jadwalIds).size !== b.jadwalIds.length && b.kunci !== 'b'), false);
    assert.deepEqual(baris[0].jadwalIds, ['j1', 'j1', 'j2']);
  });

  it('entri aktif lain yang beririsan sebagian dengan jam blok: jam sisa mungkin sudah dipegangnya, tidak dipecah', () => {
    const silang = grup('gy', ['j1', 'jx'], '04:30:00', '05:00:00', 'Rina');
    const sendiri = (lain) => blok2({ penggantian: ganti({ kelompok_id: 'gb' }), ...lain });
    // Satu kelompok sebagian ditambah entri silang: tidak dipecah, kedua entri tetap tampil.
    assert.deepEqual(susun(dasbor([sendiri()], [g2, silang])).map((b) => b.kunci), ['b', 'ganti-gy']);
    assert.equal(susun(dasbor([sendiri()], [g2, silang]))[0].penggantian.kelompok_id, 'gb');
    // Dua kelompok yang menyisakan jam, ditambah entri silang: kembali ke perilaku lama tanpa baris sisa palsu.
    const sesi3 = blok3({ penggantian: ganti({ kelompok_id: 'gw' }) });
    const gw = grup('gw', ['k1'], '07:00:00', '07:55:00', 'W');
    const gz = grup('gz', ['k2'], '07:55:00', '08:55:00', 'Z');
    const silang3 = grup('gy', ['k3', 'kx'], '08:55:00', '09:55:00', 'Y');
    assert.deepEqual(susun(dasbor([sesi3], [gw, gz])).map((b) => b.kunci), ['c#gw', 'c#gz', 'c#sisa']);
    assert.deepEqual(susun(dasbor([sesi3], [gw, gz, silang3])).map((b) => b.kunci), ['c', 'ganti-gz', 'ganti-gy']);
    // Entri silang yang dibatalkan, atau yang sama sekali tidak beririsan, tidak menghalangi pemecahan.
    [{ ...silang, status: 'DIBATALKAN' }, grup('gq', ['jx', 'jy'], '04:30:00', '05:00:00', 'Q')].forEach((e) => {
      assert.deepEqual(susun(dasbor([blok2()], [g2, e])).slice(0, 2).map((b) => b.kunci), ['b#sisa', 'b#gb']);
    });
  });

  it('kelompok harus memegang jam yang berurutan di jadwal_ids sesi', () => {
    // ['k1','k3'] melompati k2: tidak dipecah.
    const loncat = grup('ga', ['k1', 'k3'], '07:00:00', '09:00:00', 'L');
    assert.deepEqual(susun(dasbor([blok3()], [loncat])).map((b) => b.kunci), ['c', 'ganti-ga']);
    // ['k2','k3'] berurutan: dipecah.
    const urut = grup('gb', ['k2', 'k3'], '07:55:00', '09:55:00', 'U');
    assert.deepEqual(susun(dasbor([blok3()], [urut])).map((b) => b.kunci), ['c#sisa', 'c#gb']);
  });

  it('angka ringkasan tetap apa adanya dari server', () => {
    const d = dasbor([blok2()], [g2], { butuh_pengganti: 2, sudah_ditugaskan: 1, belum_ditangani: 1, terisi: 0 });
    assert.equal(susun(d).length, 2);
    assert.deepEqual(['butuh_pengganti', 'sudah_ditugaskan', 'belum_ditangani', 'terisi'].map((k) => angkaRingkasan(d, k)), [2, 1, 1, 0]);
  });
});

describe('label izin guru asal (jenis_izin)', () => {
  const satu = (lainSesi, atas = []) => susunBarisPiket({ sesi: [sesi(lainSesi)], penggantian: atas })[0].izin;

  it('sesi berizin: Izin atau Sakit menurut jenis_izin; tanpa jenis_izin (server lama) "Izin"', () => {
    assert.equal(satu({ kebutuhan: 'IZIN', jenis_izin: 'Sakit' }), 'Sakit');
    assert.equal(satu({ kebutuhan: 'IZIN', jenis_izin: 'Izin' }), 'Izin');
    for (const jenis_izin of [undefined, null, '-']) assert.equal(satu({ kebutuhan: 'IZIN', jenis_izin }), 'Izin');
    assert.equal(satu({ kebutuhan: 'BELUM_ISI' }), null);
    assert.equal(satu({ kebutuhan: null }), null);
  });

  const ganti = (lain) => ({
    kelompok_id: 'g1', status: 'DIKONFIRMASI', jadwal_ids: ['j1', 'j2'], jam_mulai: '07:10:00', jam_selesai: '08:40:00', ...lain,
  });

  it('entri penggantian: BERHALANGAN menjadi "Tanpa izin (mendadak)", IZIN mengikuti jenis_izin', () => {
    const tempel = { kelompok_id: 'g1', status: 'DIKONFIRMASI' };
    const pada = (atas, kebutuhan = null) => satu({ kebutuhan, penggantian: tempel }, [ganti(atas)]);
    assert.equal(pada({ alasan_jenis: 'BERHALANGAN', jenis_izin: null }, 'BELUM_ISI'), 'Tanpa izin (mendadak)');
    assert.equal(pada({ alasan_jenis: 'BERHALANGAN' }), 'Tanpa izin (mendadak)');
    assert.equal(pada({ alasan_jenis: 'IZIN', jenis_izin: 'Sakit' }, 'IZIN'), 'Sakit');
    assert.equal(pada({ alasan_jenis: 'IZIN', jenis_izin: null }), 'Izin');
    // Izin guru asal yang baru disetujui sesudah penunjukan mendadak tetap disebut menurut izinnya.
    assert.equal(pada({ alasan_jenis: 'BERHALANGAN', jenis_izin: 'Sakit' }, 'IZIN'), 'Sakit');
    // jenis_izin hanya pada entri penggantian yang menempel di sesi.
    assert.equal(satu({ kebutuhan: 'IZIN', penggantian: { ...tempel, jenis_izin: 'Sakit' } }), 'Sakit');
  });

  it('entri tanpa sesi dan jam sisa yang dipecah juga berlabel', () => {
    const sendiri = susunBarisPiket({ penggantian: [ganti({ alasan_jenis: 'BERHALANGAN' })] });
    assert.deepEqual(sendiri.map((b) => b.izin), ['Tanpa izin (mendadak)']);
    const pecah = susunBarisPiket({
      sesi: [sesi({ kebutuhan: 'IZIN', jenis_izin: 'Sakit' })],
      penggantian: [ganti({ jadwal_ids: ['j1'], jam_selesai: '07:55:00', alasan_jenis: 'IZIN', jenis_izin: 'Sakit' })],
    });
    assert.deepEqual(pecah.map((b) => b.izin), ['Sakit', 'Sakit']);
  });
});

describe('urutan baris dan batas penunjukan', () => {
  const jam = (id, kelas, mulai = '07:00:00', selesai = '07:45:00') => ({
    kelompok_kunci: id, jadwal_ids: [id], kelas, mata_pelajaran: 'Matematika', jam_mulai: mulai, jam_selesai: selesai,
    guru_asal: { pegawai_id: 1, nama: 'Guru Satu' }, kebutuhan: 'IZIN', terisi: false, penggantian: null,
  });

  it('pada jam yang sama kelas urut menurut tingkat lalu rombel; jam tetap didahulukan', () => {
    const sesi = [jam('a', 'VIII B'), jam('b', 'VIII A'), jam('c', 'VII B'), jam('d', 'VII A'), jam('e', 'IX A'), jam('f', 'IX B'),
      jam('g', 'VII A', '08:00:00', '08:45:00')];
    assert.deepEqual(susunBarisPiket({ sesi }).map((b) => `${b.kelas} ${b.jamMulai.slice(0, 5)}`),
      ['VII A 07:00', 'VII B 07:00', 'VIII A 07:00', 'VIII B 07:00', 'IX A 07:00', 'IX B 07:00', 'VII A 08:00']);
  });

  it('batas: yang lebih lambat antara 19.00 dan jam selesai tambah 10 menit, menurut zona sekolah', () => {
    const lewat = (jamSelesai, utc, zona = 'Asia/Jakarta') => lewatBatasTunjuk({ jamSelesai }, { tanggal: '2026-12-16', zona, sekarang: new Date(utc) });
    assert.equal(lewat('17:44:00', '2026-12-16T12:00:00Z'), false, 'tepat 19.00 WIB masih diterima');
    assert.equal(lewat('17:44:00', '2026-12-16T12:00:01Z'), true);
    assert.equal(lewat('19:00:00', '2026-12-16T12:09:00Z'), false, 'jam selesai 19.00: batas 19.10');
    assert.equal(lewat('19:00:00', '2026-12-16T12:11:00Z'), true);
    assert.equal(lewat('17:44', '2026-12-16T10:30:00Z', 'Asia/Jayapura'), true, '19.30 WIT');
    assert.equal(lewat('07:45:00', '2026-12-17T00:00:00Z'), true, 'tanggal sudah berganti');
    // Data tidak terbaca: tombol dibiarkan, server yang menolak.
    assert.equal(lewat(undefined, '2026-12-16T13:00:00Z'), false);
    assert.equal(lewatBatasTunjuk({ jamSelesai: '07:45:00' }, { tanggal: undefined, zona: 'Asia/Jakarta', sekarang: new Date() }), false);
  });
});
