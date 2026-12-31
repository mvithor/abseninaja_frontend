// Aturan murni pengumuman (kontrak E): validasi, badan permintaan, kunci idempoten, pemetaan respons dan galat.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAKS_HARI_JADWAL, MAKS_ISI, MAKS_JUDUL, MAKS_KELAS, bacaDaftar, bacaDiantrekan, bacaRincian, bentukBadan,
  buatPenyimpanKunciKirim, formatWaktu, galatBatas, hariIni, isianAwal, keIsoSekolah, keadaanKirimUlang, keteranganStatus,
  kunciAcak, periksaPilihan, persenBaca, petaGalat, pilihanTampil, sasaranGalat, subjudulRincian, tujuanRinci, validasiIsian,
} from './aturan.js';
import { saringOpsi } from '../dasbor/umum/opsiCari.js';
import {
  JALUR_PENGUMUMAN, jalankanTindakan, kirimPengumuman, opsiDaftar, opsiRincian, ulangPengumuman,
} from './api.js';

const SEKARANG = Date.parse('2027-01-25T04:30:00Z'); // 11.30 WIB
const isian = (lebih) => ({ ...isianAwal(), judul: 'Rapor', isi: 'Dibagikan Sabtu.', tujuan: ['wali'], ...lebih });
const galatHttp = (status, data) => Object.assign(new Error('x'), { response: { status, data } });

describe('validasi isian', () => {
  const periksa = (lebih) => validasiIsian(isian(lebih), { zona: 'Asia/Jakarta', sekarang: SEKARANG });

  it('isian lengkap sah; isian awal (tujuan wali dan murid tercentang) ditolak pada judul dan isi', () => {
    assert.deepEqual(periksa(), {});
    assert.deepEqual(Object.keys(validasiIsian(isianAwal())).sort(), ['isi', 'judul']);
    assert.ok(periksa({ tujuan: [] }).tujuan);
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
  it('daftar, rincian, dan diantrekan', () => {
    assert.equal(bacaDaftar({ data: [butirServer], meta: {} })[0].terkirimAt, butirServer.terkirim_at);
    const rinci = bacaRincian({
      data: { ...butirServer, isi: 'Halo', tingkat_id: 3, kelas: [{ id: 1, nama_kelas: 'X RPL 1' }], per_tujuan: [{ tujuan: 'wali', penerima: '10', dibaca: '4' }], boleh_kirim_ulang_pada: null },
    });
    assert.deepEqual(rinci.kelas, [{ id: 1, nama: 'X RPL 1' }]);
    assert.deepEqual(rinci.perTujuan, [{ tujuan: 'wali', penerima: 10, dibaca: 4 }]);
    assert.equal(rinci.tingkatId, 3);
    assert.equal(bacaDiantrekan({ data: { diantrekan: 5 } }), 5);
  });

  it('bentuk yang tidak dikenali (mis. HTML halaman) menjadi galat, bukan daftar kosong', () => {
    for (const badan of ['<!doctype html>', {}, { data: {} }, { data: [null] }]) assert.throws(() => bacaDaftar(badan), undefined, JSON.stringify(badan));
    assert.throws(() => bacaRincian({ data: null }));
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

  it('persen baca', () => {
    assert.equal(persenBaca({ penerima: 0, dibaca: 0 }), 0);
    assert.equal(persenBaca({ penerima: 1080, dibaca: 810 }), 75);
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
    assert.equal((await opsiDaftar(k, {}).queryFn()).length, 3);
    assert.deepEqual(k.catat, [['get', `${JALUR_PENGUMUMAN}?halaman=1&per_halaman=3`]]);
  });

  it('kirim membawa header Idempotency-Key', async () => {
    const k = klien({ data: { id: 1 } });
    await kirimPengumuman(k, { judul: 'a' }, 'kunci-1');
    assert.deepEqual(k.catat, [['post', JALUR_PENGUMUMAN, { judul: 'a' }, { headers: { 'Idempotency-Key': 'kunci-1' } }]]);
  });

  it('rincian dan tindakan memakai jalur kontrak', async () => {
    const k = klien({ data: { ...butirServer, total: 1, diantrekan: 2 } });
    // Batalkan dan tarik butuh bukti status akhirnya.
    const bukti = (status) => klien({ data: { id: 7, status } });
    await opsiRincian(k, { id: 7 }).queryFn();
    const batal = bukti('dibatalkan');
    const tarik = bukti('ditarik');
    await jalankanTindakan(batal, 'batalkan', 7);
    await jalankanTindakan(tarik, 'tarik', 7);
    assert.equal(await jalankanTindakan(k, 'kirimUlang', 7), 2);
    await assert.rejects(jalankanTindakan(k, 'lain', 7));
    assert.deepEqual([...k.catat.slice(0, 1), ...batal.catat, ...tarik.catat, ...k.catat.slice(1)].map(([m, j]) => `${m} ${decodeURIComponent(j)}`), [
      `get ${JALUR_PENGUMUMAN}/7`,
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

describe('batas backend: 200 kelas dan 365 hari (BATAS_KELAS, BATAS_JADWAL_HARI)', () => {
  const ids = (n) => Array.from({ length: n }, (_, i) => i + 1);
  const opsi = { zona: 'Asia/Jakarta', sekarang: SEKARANG };

  it('200 kelas sah, 201 ditolak dengan pesan jelas', () => {
    assert.equal(validasiIsian(isian({ cakupan: 'kelas', kelasIds: ids(MAKS_KELAS) }), opsi).kelas, undefined);
    const lebih = isian({ cakupan: 'kelas', kelasIds: ids(201) });
    assert.match(validasiIsian(lebih, opsi).kelas, /200 kelas/);
    assert.match(galatBatas(lebih, opsi).kelas, /200 kelas/);
  });

  it('jadwal tepat 365 hari sah, lewat semenit ditolak', () => {
    assert.equal(MAKS_HARI_JADWAL, 365);
    // SEKARANG = 25 Jan 2027 11.30 WIB; 365 hari kemudian = 25 Jan 2028 11.30 WIB.
    const jadwal = (jam) => isian({ waktu: 'jadwal', tanggal: '2028-01-25', jam });
    assert.equal(validasiIsian(jadwal('11.30'), opsi).jadwal, undefined);
    assert.match(validasiIsian(jadwal('11.31'), opsi).jadwal, /365 hari/);
  });
});

describe('T1: sasaran harus terlihat pada daftar termuat', () => {
  const daftar = { tingkat: [{ id: 3 }], kelas: [{ id: 1 }, { id: 2 }] };

  it('pilihan yang ada lolos; cakupan semua tidak diperiksa', () => {
    assert.equal(periksaPilihan(isian({ cakupan: 'kelas', kelasIds: [2, 1] }), daftar), null);
    assert.equal(periksaPilihan(isian({ cakupan: 'tingkat', tingkatId: 3 }), daftar), null);
    assert.equal(periksaPilihan(isian({ cakupan: 'semua', kelasIds: [9], tingkatId: 9 }), {}), null);
  });

  it('id yang hilang dibuang dan dilaporkan; daftar belum termuat menahan kiriman', () => {
    assert.deepEqual(periksaPilihan(isian({ cakupan: 'kelas', kelasIds: [1, 9] }), daftar).perubahan, { kelasIds: [1] });
    assert.deepEqual(periksaPilihan(isian({ cakupan: 'tingkat', tingkatId: 9 }), daftar).perubahan, { tingkatId: '' });
    for (const [bidang, lebih] of [['kelas', { cakupan: 'kelas', kelasIds: [1] }], ['tingkat', { cakupan: 'tingkat', tingkatId: 3 }]]) {
      const hasil = periksaPilihan(isian(lebih), {});
      assert.equal(hasil.bidang, bidang);
      assert.match(hasil.pesan, /belum termuat/);
    }
    assert.deepEqual(pilihanTampil(isian({ tingkatId: 3, kelasIds: [2, 9] }), daftar), { tingkatId: 3, kelasIds: [2] });
  });
});

describe('T3: jawaban 200 yang bukan jawaban kontrak ditolak', () => {
  const klien = (data) => { const jawab = async () => ({ data }); return { get: jawab, post: jawab, delete: jawab }; };
  const HTML = '<!doctype html><html></html>';

  it('kirim tanpa data.id bukan keberhasilan', async () => {
    for (const data of [HTML, '', {}, { data: null }, { data: [] }, { data: { judul: 'x' } }]) {
      await assert.rejects(kirimPengumuman(klien(data), {}, 'kunci-123'), JSON.stringify(data));
    }
  });

  it('galat bentuk pada kirim dianggap belum pasti: kunci dipertahankan, pesan tidak mengaku terkirim', async () => {
    const galat = await kirimPengumuman(klien(HTML), {}, 'k').then(() => null, (e) => e);
    const hasil = petaGalat(galat, 'kirim');
    assert.match(hasil.pesan, /Belum ada kepastian/);
    assert.equal(hasil.gantiKunci, false);
    assert.equal(hasil.muatUlang, true);
  });

  it('kirim ulang, batalkan, dan tarik menolak halaman HTML atau cacah kosong', async () => {
    for (const jenis of ['batalkan', 'tarik', 'kirimUlang']) await assert.rejects(jalankanTindakan(klien(HTML), jenis, 7), jenis);
    for (const [jenis, status] of [['batalkan', 'dibatalkan'], ['tarik', 'ditarik']]) {
      // 200 tanpa bukti (kosong, {}, pengumuman lain, status lain) bukan keberhasilan.
      const tanpaBukti = ['', undefined, {}, { data: null }, { data: {} }, { data: { id: 8, status } }, { data: { id: 7, status: 'terkirim' } }, { data: { id: 7 } }];
      for (const data of tanpaBukti) {
        const galat = await jalankanTindakan(klien(data), jenis, 7).then(() => null, (e) => e);
        assert.ok(galat, `${jenis} ${JSON.stringify(data)}`);
        assert.match(petaGalat(galat, 'tindakan').pesan, /Belum ada kepastian/);
      }
      assert.equal(await jalankanTindakan(klien({ data: { id: '7', status } }), jenis, 7), null);
    }
    for (const nilai of [null, '', ' ', false, true, undefined, 'x', -1]) {
      assert.throws(() => bacaDiantrekan({ data: { diantrekan: nilai } }), undefined, `diantrekan ${String(nilai)}`);
    }
    assert.equal(bacaDiantrekan({ data: { diantrekan: 0 } }), 0);
  });
});

describe('T4 dan BATAS_HARIAN', () => {
  it('404 berpesan atau berkode lain tidak mematikan fitur', () => {
    for (const data of [{ msg: 'Sekolah tidak ditemukan' }, { kode: 'KODE_BARU' }, { message: 'x' }]) {
      const hasil = petaGalat(galatHttp(404, data));
      assert.equal(hasil.belumTersedia, false, JSON.stringify(data));
      assert.doesNotMatch(hasil.pesan, /belum tersedia|belum ada di server/i);
    }
    assert.equal(opsiDaftar({}, {}).refetchOnWindowFocus({ state: { error: galatHttp(404, { msg: 'x' }) } }), true);
  });

  it('batas harian menyebut hari pengiriman, bukan hari ini', () => {
    assert.match(petaGalat(galatHttp(429, { kode: 'BATAS_HARIAN' }), 'kirim').pesan, /hari pengiriman/);
  });
});

describe('T5: zona kosong jatuh ke zona sekolah bawaan, jam berjangkar', () => {
  it('zona tidak dikirim tidak memakai zona mesin', () => {
    const asli = process.env.TZ;
    process.env.TZ = 'America/Los_Angeles';
    try {
      for (const zona of [undefined, '', '  ', null]) {
        assert.equal(keIsoSekolah('2027-01-26', '07:00', zona), '2027-01-26T00:00:00.000Z', String(zona));
      }
      assert.equal(hariIni(undefined, Date.parse('2027-01-25T17:00:00Z')), '2027-01-26');
    } finally {
      if (asli === undefined) delete process.env.TZ;
      else process.env.TZ = asli;
    }
  });

  it('akhiran sampah pada jam ditolak, detik diterima', () => {
    assert.equal(keIsoSekolah('2027-01-26', '07:00abc', 'Asia/Jakarta'), null);
    assert.equal(keIsoSekolah('2027-01-26', '07:00:00', 'Asia/Jakarta'), '2027-01-26T00:00:00.000Z');
  });
});

describe('T6: sasaran fokus galat', () => {
  const simpul = (nama, isiDalam = null) => ({ nama, querySelector: () => isiDalam });

  it('hanya elemen yang bisa difokuskan yang dianggap isian bergalat', () => {
    const dicari = [];
    sasaranGalat({ querySelector: (s) => { dicari.push(s); return { querySelector: (t) => { dicari.push(t); return null; } }; } });
    for (const pemilih of dicari) {
      for (const bagian of pemilih.split(', ').filter((b) => b.includes('aria-invalid'))) {
        assert.match(bagian, /^(input|textarea|\[role="combobox"\])\[aria-invalid="true"\]$/);
      }
    }
    assert.equal(dicari.length, 2);
  });

  it('kelompok bergalat meneruskan fokus ke isian bergalat di dalamnya', () => {
    const tanggal = simpul('tanggal');
    assert.equal(sasaranGalat(simpul('akar', simpul('fieldset', tanggal))), tanggal);
  });

  it('tanpa isian di dalamnya, galat pertama itu sendiri; tanpa galat, null', () => {
    const fieldset = simpul('fieldset');
    assert.equal(sasaranGalat(simpul('akar', fieldset)), fieldset);
    assert.equal(sasaranGalat(simpul('akar')), null);
    assert.equal(sasaranGalat(null), null);
  });
});

describe('dialog rincian: subjudul dan tujuan', () => {
  const butir = { status: 'terkirim', terkirimAt: '2027-01-24T01:00:00Z', jadwalKirimAt: '2027-01-26T00:00:00Z', tujuan: ['wali'], cakupan: 'semua', kelas: [] };

  it('status dengan tanggalnya', () => {
    assert.equal(subjudulRincian(butir, 'Asia/Jakarta', SEKARANG), 'Terkirim 24 Jan');
    assert.equal(subjudulRincian({ ...butir, status: 'terjadwal' }, 'Asia/Jakarta', SEKARANG), 'Terjadwal 26 Jan pukul 07.00');
    assert.equal(subjudulRincian({ ...butir, status: 'mengirim' }, 'Asia/Jakarta', SEKARANG), 'Sedang dikirim');
  });

  it('tujuan digabung seperti kalimat, diikuti cakupannya', () => {
    assert.equal(tujuanRinci(butir), 'Wali murid, semua kelas');
    assert.equal(tujuanRinci({ ...butir, tujuan: ['wali', 'murid'], cakupan: 'tingkat' }, 'XII'), 'Wali murid dan murid, kelas XII');
    assert.equal(tujuanRinci({ ...butir, tujuan: ['wali', 'murid', 'guru'], cakupan: 'kelas', kelas: [{ nama: 'X 1' }, { nama: 'X 2' }] }), 'Wali murid, murid, dan guru, X 1, X 2');
  });
});

describe('cari di dropdown sasaran', () => {
  const opsi = [
    { nilai: 'semua', teks: 'Semua kelas (2)' }, { nilai: 't:1', jenis: 'grup', teks: 'Kelas X' }, { nilai: 'k:1', teks: 'X RPL 1' },
    { nilai: 't:2', jenis: 'grup', teks: 'Kelas XI' }, { nilai: 'k:2', teks: 'XI DKV 1' },
  ];

  it('judul kelompok ikut hanya bila cocok atau punya anggota yang cocok', () => {
    assert.deepEqual(saringOpsi(opsi, 'dkv').map((o) => o.nilai), ['t:2', 'k:2']);
    assert.deepEqual(saringOpsi(opsi, 'kelas xi').map((o) => o.nilai), ['t:2']);
    assert.equal(saringOpsi(opsi, '  ').length, 5);
    assert.deepEqual(saringOpsi(opsi, 'zz'), []);
  });
});
