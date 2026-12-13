// Aturan murni pengumuman (kontrak E): validasi, badan permintaan, kunci idempoten, pemetaan respons dan galat.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAKS_ISI, MAKS_JUDUL, bacaDaftar, bacaDiantrekan, bacaPratinjau, bacaRincian, bentukBadan, buatPenyimpanKunciKirim,
  formatWaktu, hariIni, isianAwal, keIsoSekolah, keadaanKirimUlang, keteranganStatus, kunciAcak, paramPratinjau,
  persenBaca, petaGalat, teksPratinjau, validasiIsian,
} from './aturan.js';
import {
  JALUR_PENGUMUMAN, jalankanTindakan, kirimPengumuman, opsiDaftar, opsiPratinjau, opsiRincian, ulangPengumuman,
} from './api.js';

const SEKARANG = Date.parse('2027-01-25T04:30:00Z'); // 11.30 WIB
const isian = (lebih) => ({ ...isianAwal(), judul: 'Rapor', isi: 'Dibagikan Sabtu.', tujuan: ['wali'], ...lebih });
const galatHttp = (status, data) => Object.assign(new Error('x'), { response: { status, data } });

describe('validasi isian', () => {
  const periksa = (lebih) => validasiIsian(isian(lebih), { zona: 'Asia/Jakarta', sekarang: SEKARANG });

  it('isian lengkap sah; isian awal ditolak pada judul, isi, dan tujuan', () => {
    assert.deepEqual(periksa(), {});
    assert.deepEqual(Object.keys(validasiIsian(isianAwal())).sort(), ['isi', 'judul', 'tujuan']);
  });

  it('batas panjang judul 80 dan isi 500, spasi saja dianggap kosong', () => {
    assert.deepEqual(periksa({ judul: 'a'.repeat(MAKS_JUDUL), isi: 'b'.repeat(MAKS_ISI) }), {});
    const galat = periksa({ judul: 'a'.repeat(81), isi: 'b'.repeat(501) });
    assert.match(galat.judul, /80/);
    assert.match(galat.isi, /500/);
    assert.ok(periksa({ judul: '   ' }).judul);
  });

  it('cakupan tingkat dan kelas wajib memilih', () => {
    assert.ok(periksa({ cakupan: 'tingkat' }).tingkat);
    assert.ok(periksa({ cakupan: 'kelas' }).kelas);
    assert.deepEqual(periksa({ cakupan: 'tingkat', tingkatId: 3 }), {});
    assert.deepEqual(periksa({ cakupan: 'kelas', kelasIds: [1] }), {});
  });

  it('jadwal wajib lengkap dan di masa depan menurut zona sekolah', () => {
    assert.ok(periksa({ waktu: 'jadwal' }).jadwal);
    assert.ok(periksa({ waktu: 'jadwal', tanggal: '2027-01-25', jam: '11:30' }).jadwal);
    assert.deepEqual(periksa({ waktu: 'jadwal', tanggal: '2027-01-25', jam: '11:31' }), {});
    // 11.31 di Jayapura (UTC+9) sudah lewat pada saat yang sama.
    assert.ok(validasiIsian(isian({ waktu: 'jadwal', tanggal: '2027-01-25', jam: '11:31' }), { zona: 'Asia/Jayapura', sekarang: SEKARANG }).jadwal);
  });
});

describe('waktu dalam zona sekolah', () => {
  it('jam dinding menjadi ISO UTC untuk WIB, WITA, WIT', () => {
    assert.equal(keIsoSekolah('2027-01-26', '07:00', 'Asia/Jakarta'), '2027-01-26T00:00:00.000Z');
    assert.equal(keIsoSekolah('2027-01-26', '07.00', 'Asia/Jakarta'), '2027-01-26T00:00:00.000Z'); // bentuk IsianJamString
    assert.equal(keIsoSekolah('2027-01-26', '07:00', 'Asia/Makassar'), '2027-01-25T23:00:00.000Z');
    assert.equal(keIsoSekolah('2027-01-26', '07:00', 'Asia/Jayapura'), '2027-01-25T22:00:00.000Z');
  });

  it('isian tidak lengkap atau tanggal yang tidak ada menghasilkan null', () => {
    for (const [t, j] of [['', '07:00'], ['2027-01-26', ''], ['2027-02-30', '07:00'], ['2027-01-26', '25:00']]) {
      assert.equal(keIsoSekolah(t, j, 'Asia/Jakarta'), null, `${t} ${j}`);
    }
  });

  it('tampilan waktu dan tanggal hari ini mengikuti zona, bukan zona mesin', () => {
    assert.equal(formatWaktu('2027-01-26T00:00:00Z', 'Asia/Jakarta', SEKARANG), '26 Jan pukul 07.00');
    assert.equal(formatWaktu('2027-12-31T23:00:00Z', 'Asia/Jakarta', SEKARANG), '1 Jan 2028 pukul 06.00');
    assert.equal(hariIni('Asia/Jayapura', Date.parse('2027-01-25T16:00:00Z')), '2027-01-26');
  });
});

describe('badan permintaan', () => {
  it('hanya bidang yang relevan; tujuan berupa larik berurutan tetap', () => {
    assert.deepEqual(bentukBadan(isian({ judul: '  Rapor ', tujuan: ['guru', 'wali'], tingkatId: 3, kelasIds: [2], tanggal: '2027-02-01' })), {
      judul: 'Rapor', isi: 'Dibagikan Sabtu.', tujuan: ['wali', 'guru'], cakupan: 'semua',
    });
  });

  it('tingkat_id, kelas_id larik terurut, dan jadwal_kirim_at', () => {
    assert.equal(bentukBadan(isian({ cakupan: 'tingkat', tingkatId: 3 })).tingkat_id, 3);
    assert.deepEqual(bentukBadan(isian({ cakupan: 'kelas', kelasIds: [10, 2] })).kelas_id, [2, 10]);
    assert.equal(bentukBadan(isian({ waktu: 'jadwal', tanggal: '2027-01-26', jam: '07:00' }), 'Asia/Jakarta').jadwal_kirim_at, '2027-01-26T00:00:00.000Z');
  });

  it('parameter pratinjau mengikuti kontrak dan null selama belum lengkap', () => {
    assert.equal(paramPratinjau(isian({ tujuan: [] })), null);
    assert.equal(paramPratinjau(isian({ cakupan: 'tingkat' })), null);
    assert.equal(paramPratinjau(isian({ cakupan: 'kelas' })), null);
    assert.deepEqual(paramPratinjau(isian({ tujuan: ['murid', 'wali'], cakupan: 'kelas', kelasIds: [2, 1] })), {
      tujuan: 'wali,murid', cakupan: 'kelas', kelas_id: '1,2',
    });
    assert.deepEqual(paramPratinjau(isian({ cakupan: 'tingkat', tingkatId: 3 })), { tujuan: 'wali', cakupan: 'tingkat', tingkat_id: '3' });
  });
});

describe('Idempotency-Key per niat kirim', () => {
  const buat = () => { let n = 0; return buatPenyimpanKunciKirim(() => `k${(n += 1)}`); };

  it('percobaan ulang dengan isian sama memakai kunci sama, urutan pilihan tidak berpengaruh', () => {
    const s = buat();
    const a = s.untuk(bentukBadan(isian({ tujuan: ['wali', 'murid'] })));
    assert.equal(s.untuk(bentukBadan(isian({ tujuan: ['murid', 'wali'] }))), a);
  });

  it('isian berubah memberi kunci baru; kembali ke isian lama memakai kunci lamanya', () => {
    const s = buat();
    const a = s.untuk(bentukBadan(isian()));
    assert.notEqual(s.untuk(bentukBadan(isian({ isi: 'Diubah.' }))), a);
    assert.equal(s.untuk(bentukBadan(isian())), a);
  });

  it('sesudah berhasil, pengumuman yang sama mendapat kunci baru', () => {
    const s = buat();
    const badan = bentukBadan(isian());
    const a = s.untuk(badan);
    s.lepas(badan);
    assert.notEqual(s.untuk(badan), a);
  });

  it('kunci acak memakai randomUUID, dengan cadangan bila tidak ada', () => {
    assert.equal(kunciAcak({ randomUUID: () => 'uuid' }), 'uuid');
    assert.match(kunciAcak({}), /^pgm-[a-z0-9]+-[a-z0-9]+$/);
  });
});

const butirServer = {
  id: 7, judul: 'Rapor', tujuan: ['wali'], cakupan: 'semua', status: 'terkirim', jadwal_kirim_at: null,
  terkirim_at: '2027-01-24T01:00:00Z', dibuat_at: '2027-01-24T01:00:00Z', penerima: 1080, dibaca: 810,
};

describe('pemetaan respons', () => {
  it('daftar, rincian, pratinjau, dan diantrekan', () => {
    assert.equal(bacaDaftar({ data: [butirServer], meta: {} })[0].terkirimAt, butirServer.terkirim_at);
    const rinci = bacaRincian({
      data: { ...butirServer, isi: 'Halo', tingkat_id: 3, kelas: [{ id: 1, nama_kelas: 'X RPL 1' }], per_tujuan: [{ tujuan: 'wali', penerima: '10', dibaca: '4' }], boleh_kirim_ulang_pada: null },
    });
    assert.deepEqual(rinci.kelas, [{ id: 1, nama: 'X RPL 1' }]);
    assert.deepEqual(rinci.perTujuan, [{ tujuan: 'wali', penerima: 10, dibaca: 4 }]);
    assert.equal(rinci.tingkatId, 3);
    assert.deepEqual(bacaPratinjau({ data: { total: 3, wali: 2, murid: 0, guru: 1 } }), { total: 3, wali: 2, murid: 0, guru: 1 });
    assert.equal(bacaDiantrekan({ data: { diantrekan: 5 } }), 5);
  });

  it('bentuk yang tidak dikenali (mis. HTML halaman) menjadi galat, bukan daftar kosong', () => {
    for (const badan of ['<!doctype html>', {}, { data: {} }, { data: [null] }]) assert.throws(() => bacaDaftar(badan), undefined, JSON.stringify(badan));
    assert.throws(() => bacaRincian({ data: null }));
    assert.throws(() => bacaPratinjau({}));
  });
});

describe('teks status dan pembaca', () => {
  const butir = (lebih) => ({ ...bacaDaftar({ data: [butirServer] })[0], ...lebih });
  const teks = (lebih) => keteranganStatus(butir(lebih), 'Asia/Jakarta', SEKARANG);

  it('sesuai gambar hal 10', () => {
    assert.equal(teks(), 'Terkirim 24 Jan. 810 dari 1.080 wali sudah membaca.');
    assert.equal(teks({ status: 'terjadwal', jadwalKirimAt: '2027-01-26T00:00:00Z' }), 'Terjadwal 26 Jan pukul 07.00 untuk 1.080 wali.');
    assert.match(teks({ tujuan: ['wali', 'guru'] }), /1\.080 penerima/);
  });

  it('setiap status punya kata, tidak hanya ikon', () => {
    assert.match(teks({ status: 'mengirim' }), /^Sedang dikirim/);
    assert.match(teks({ status: 'dibatalkan' }), /^Dibatalkan/);
    assert.match(teks({ status: 'ditarik' }), /^Ditarik/);
    assert.equal(teks({ status: 'terjadwal', penerima: 0, jadwalKirimAt: null }), 'Terjadwal.');
  });

  it('persen baca dan pratinjau penerima', () => {
    assert.equal(persenBaca({ penerima: 0, dibaca: 0 }), 0);
    assert.equal(persenBaca({ penerima: 1080, dibaca: 810 }), 75);
    assert.equal(teksPratinjau({ total: 1081, wali: 1080, murid: 0, guru: 1 }), 'Penerima: 1.081 orang (1.080 wali, 1 guru).');
    assert.equal(teksPratinjau({ total: 0, wali: 0, murid: 0, guru: 0 }), 'Tidak ada penerima untuk pilihan ini.');
  });

  it('kirim ulang hormati boleh_kirim_ulang_pada', () => {
    const dasar = { status: 'terkirim', penerima: 10, dibaca: 4, bolehKirimUlangPada: null };
    assert.deepEqual(keadaanKirimUlang(dasar, SEKARANG), { tampil: true, aktif: true, mulai: null });
    const nanti = keadaanKirimUlang({ ...dasar, bolehKirimUlangPada: '2027-01-25T05:00:00Z' }, SEKARANG);
    assert.deepEqual(nanti, { tampil: true, aktif: false, mulai: Date.parse('2027-01-25T05:00:00Z') });
    assert.equal(keadaanKirimUlang({ ...dasar, bolehKirimUlangPada: '2027-01-25T04:00:00Z' }, SEKARANG).aktif, true);
    assert.equal(keadaanKirimUlang({ ...dasar, dibaca: 10 }, SEKARANG).tampil, false);
    assert.equal(keadaanKirimUlang({ ...dasar, status: 'ditarik' }, SEKARANG).tampil, false);
  });
});

describe('pemetaan galat', () => {
  const KODE = [
    ['ISIAN_TIDAK_SAH', 422], ['CAKUPAN_TIDAK_COCOK', 422], ['JADWAL_LAMPAU', 422], ['TANPA_PENERIMA', 422],
    ['TIDAK_DITEMUKAN', 404], ['IDEMPOTENSI_BERBEDA', 409], ['STATUS_TIDAK_SESUAI', 409], ['BATAS_HARIAN', 429],
    ['TERLALU_SERING', 429],
  ];

  it('setiap kode kontrak punya pesan sendiri, tanpa "Anda" dan tanpa em dash', () => {
    const pesan = KODE.map(([kode, status]) => petaGalat(galatHttp(status, { msg: 'server', kode }), 'kirim').pesan);
    assert.equal(new Set(pesan).size, KODE.length);
    for (const p of pesan) assert.doesNotMatch(p, /\banda\b|—|server$/i, p);
  });

  it('404 tanpa kode berarti endpoint belum ada; TIDAK_DITEMUKAN bukan', () => {
    for (const data of [undefined, '<html></html>', { error: 'Endpoint not found' }, {}]) {
      const hasil = petaGalat(galatHttp(404, data));
      assert.equal(hasil.belumTersedia, true, JSON.stringify(data));
      assert.match(hasil.pesan, /Data belum tersedia/);
    }
    assert.equal(petaGalat(galatHttp(404, { kode: 'TIDAK_DITEMUKAN' })).belumTersedia, false);
  });

  it('kode bidang diarahkan ke isiannya', () => {
    assert.equal(petaGalat(galatHttp(422, { kode: 'JADWAL_LAMPAU' })).bidang, 'jadwal');
    assert.equal(petaGalat(galatHttp(422, { kode: 'TANPA_PENERIMA' })).bidang, 'tujuan');
    assert.equal(petaGalat(galatHttp(422, { kode: 'CAKUPAN_TIDAK_COCOK' })).bidang, 'cakupan');
    assert.equal(petaGalat(galatHttp(409, { kode: 'IDEMPOTENSI_BERBEDA' })).gantiKunci, true);
  });

  it('hasil belum pasti (tanpa jawaban atau 5xx) memuat ulang daftar; muat biasa tidak mengaku mengirim', () => {
    for (const galat of [new Error('Network Error'), galatHttp(502, '<html>')]) {
      assert.match(petaGalat(galat, 'kirim').pesan, /tanpa mengubah isian/);
      assert.equal(petaGalat(galat, 'kirim').muatUlang, true);
      assert.match(petaGalat(galat, 'tindakan').pesan, /Periksa status/);
      assert.match(petaGalat(galat, 'muat').pesan, /Gagal memuat/);
    }
    assert.match(petaGalat(galatHttp(403, {}), 'kirim').pesan, /tidak berhak/);
  });
});

describe('permintaan ke server', () => {
  const klien = (data = {}) => {
    const catat = [];
    const jawab = (metode) => async (...argumen) => { catat.push([metode, ...argumen]); return { data }; };
    return { catat, get: jawab('get'), post: jawab('post'), delete: jawab('delete') };
  };

  it('daftar: satu GET tiga terbaru, tanpa rincian per butir', async () => {
    const k = klien({ data: [butirServer, { ...butirServer, id: 8 }, { ...butirServer, id: 9 }] });
    assert.equal((await opsiDaftar(k).queryFn()).length, 3);
    assert.deepEqual(k.catat, [['get', `${JALUR_PENGUMUMAN}?halaman=1&per_halaman=3`]]);
  });

  it('kirim membawa header Idempotency-Key', async () => {
    const k = klien({ data: { id: 1 } });
    await kirimPengumuman(k, { judul: 'a' }, 'kunci-1');
    assert.deepEqual(k.catat, [['post', JALUR_PENGUMUMAN, { judul: 'a' }, { headers: { 'Idempotency-Key': 'kunci-1' } }]]);
  });

  it('rincian, pratinjau, dan tindakan memakai jalur kontrak', async () => {
    const k = klien({ data: { ...butirServer, total: 1, diantrekan: 2 } });
    await opsiRincian(k, 7).queryFn();
    await opsiPratinjau(k, { tujuan: 'wali,murid', cakupan: 'kelas', kelas_id: '1,2' }).queryFn();
    await jalankanTindakan(k, 'batalkan', 7);
    await jalankanTindakan(k, 'tarik', 7);
    assert.equal(await jalankanTindakan(k, 'kirimUlang', 7), 2);
    await assert.rejects(jalankanTindakan(k, 'lain', 7));
    assert.deepEqual(k.catat.map(([m, j]) => `${m} ${decodeURIComponent(j)}`), [
      `get ${JALUR_PENGUMUMAN}/7`,
      `get ${JALUR_PENGUMUMAN}/pratinjau-penerima?tujuan=wali,murid&cakupan=kelas&kelas_id=1,2`,
      `delete ${JALUR_PENGUMUMAN}/7`,
      `post ${JALUR_PENGUMUMAN}/7/tarik`,
      `post ${JALUR_PENGUMUMAN}/7/kirim-ulang`,
    ]);
  });

  it('4xx tidak diulang, gangguan lain diulang dua kali', () => {
    assert.equal(ulangPengumuman(0, galatHttp(404)), false);
    assert.equal(ulangPengumuman(0, galatHttp(500)), true);
    assert.equal(ulangPengumuman(2, new Error('x')), false);
  });
});
