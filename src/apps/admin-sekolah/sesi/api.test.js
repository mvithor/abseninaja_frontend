// Permintaan halaman Sesi Mengajar: rute admin, pesan galat, kunci per akun, penyegaran, dan jeda pengingat.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { naikkanGenerasiSesi } from '../../../utils/cacheSesi.js';
import {
  AKAR_KUNCI_SESI, JALUR_INGATKAN, JALUR_SESI, ambilDaftarSesi, ambilRincianSesi, gabungKiriman, kirimPengingat,
  opsiDaftarSesi, opsiIngatkan, opsiRincianSesi, pesanGalatIngatkan, pesanGalatSesi,
} from './api.js';

const baris = (ubah = {}) => ({
  sesi_id: 's1', jam_mulai: '07:00', jam_selesai: '08:30', kelas: { id: 1, nama: 'X RPL 1' }, mapel: { id: 3, nama: 'Matematika' },
  guru: { pegawai_id: 9, nama: 'Sri' }, status: 'belum_diisi', bisa_diingatkan: true, ...ubah,
});
const meta = (ubah = {}) => ({ tanggal: '2027-01-25', hari_ini: '2027-01-25', zona: 'Asia/Jakarta', keadaan: 'ada', ...ubah });

const klienTiruan = (jawab) => {
  const minta = [];
  const jalankan = async (cara, url, badan) => {
    minta.push(badan === undefined ? [cara, url] : [cara, url, badan]);
    return { data: await jawab(url, cara) };
  };
  return { minta, get: (url) => jalankan('get', url), post: (url, badan) => jalankan('post', url, badan) };
};
const galat = (status, data = {}, headers = {}) => Object.assign(new Error('x'), { response: { status, data, headers } });
const gagal = (status, data, headers) => () => { throw galat(status, data, headers); };

describe('rute', () => {
  it('daftar: tanpa tanggal berarti hari ini; tanggal tidak sah tidak dikirim', async () => {
    assert.equal(JALUR_SESI, '/api/v1/admin-sekolah/monitoring/sesi');
    assert.equal(JALUR_INGATKAN, '/api/v1/admin-sekolah/monitoring/sesi/ingatkan');
    const klien = klienTiruan(() => ({ data: [baris()], meta: meta() }));
    await ambilDaftarSesi(klien, null);
    await ambilDaftarSesi(klien, '2027-01-22');
    await ambilDaftarSesi(klien, "2027-01-22' or 1");
    assert.deepEqual(klien.minta, [['get', JALUR_SESI], ['get', `${JALUR_SESI}?tanggal=2027-01-22`], ['get', JALUR_SESI]]);
  });

  it('daftar dipetakan; bentuk lain ditolak', async () => {
    const hasil = await ambilDaftarSesi(klienTiruan(() => ({ data: [baris()], meta: meta() })));
    assert.equal(hasil.daftar[0].sesiId, 's1');
    assert.equal(hasil.meta.hariIni, '2027-01-25');
    await assert.rejects(ambilDaftarSesi(klienTiruan(() => '<html>')), (e) => e.bentukAsing === true);
  });

  it('rincian: id disandikan dan tanggal disertakan', async () => {
    const klien = klienTiruan(() => ({ data: baris({ jurnal: null }) }));
    const hasil = await ambilRincianSesi(klien, 'a/b ?', '2027-01-25');
    assert.deepEqual(klien.minta, [['get', `${JALUR_SESI}/a%2Fb%20%3F?tanggal=2027-01-25`]]);
    assert.equal(hasil.rincian.sesiId, 's1');
    await assert.rejects(ambilRincianSesi(klienTiruan(() => ({ data: [] })), 's1'), (e) => e.bentukAsing === true);
  });

  it('pengingat: badan {jadwal_id}; jawaban dipetakan', async () => {
    const klien = klienTiruan(() => ({ data: { diantrekan: true, dikirim_pada: 'a', boleh_lagi_pada: 'b' } }));
    assert.deepEqual(await kirimPengingat(klien, 's1'), { dikirimPada: 'a', bolehLagiPada: 'b' });
    assert.deepEqual(klien.minta, [['post', JALUR_INGATKAN, { jadwal_id: 's1' }]]);
  });
});

describe('pesan galat memuat', () => {
  it('422, 404, 429, 403, putus, dan lainnya', () => {
    assert.match(pesanGalatSesi(galat(422, { kode: 'ISIAN_TIDAK_SAH' })).pesan, /tidak sah/);
    const hilang = pesanGalatSesi(galat(404, { kode: 'TIDAK_DITEMUKAN' }));
    assert.match(hilang.pesan, /tidak ada pada tanggal/);
    assert.equal(hilang.belumTersedia, false);
    assert.equal(pesanGalatSesi(galat(404, {})).belumTersedia, true);
    assert.match(pesanGalatSesi(galat(429, {}, { 'retry-after': '90' })).pesan, /2 menit/);
    assert.match(pesanGalatSesi(galat(429)).pesan, /beberapa saat/);
    assert.match(pesanGalatSesi(galat(403)).pesan, /tidak punya akses/);
    assert.match(pesanGalatSesi(new Error('Network Error')).pesan, /Koneksi terputus/);
    assert.match(pesanGalatSesi(galat(500, { msg: 'Internal Server Error' })).pesan, /Data tidak berubah/);
  });

  it('semester belum aktif dikenali; bisaUlang hanya untuk yang bisa berubah', () => {
    const semester = pesanGalatSesi(galat(400, { kode: 'SEMESTER_AKTIF_BELUM_DIATUR' }));
    assert.equal(semester.tanpaSemester, true);
    assert.equal(semester.bisaUlang, false);
    assert.equal(pesanGalatSesi(galat(503)).bisaUlang, true);
    assert.equal(pesanGalatSesi(galat(429)).bisaUlang, true);
    assert.equal(pesanGalatSesi(galat(422)).bisaUlang, false);
  });
});

describe('pesan galat pengingat', () => {
  it('setiap kode server punya kalimat sendiri', () => {
    const kode = [
      'SUDAH_DIISI', 'BELUM_MULAI', 'TIDAK_WAJIB', 'GURU_NONAKTIF', 'GURU_BERHALANGAN', 'GURU_TANPA_AKUN',
      'TERLALU_SERING', 'PENGINGAT_DIMATIKAN', 'LAYANAN_SEMENTARA', 'ISIAN_TIDAK_SAH', 'TIDAK_DITEMUKAN',
    ];
    const teks = kode.map((k) => pesanGalatIngatkan(galat(409, { kode: k, msg: 'mentah' })).teks);
    assert.equal(new Set(teks).size, kode.length);
    assert.ok(teks.every((t) => t && t !== 'mentah' && !t.includes('—') && !/\bAnda\b/.test(t)));
    assert.match(pesanGalatIngatkan(galat(409, { kode: 'GURU_BERHALANGAN' })).teks, /izin atau sakit/);
  });

  it('429 menyebut batas dan lamanya bila diberi', () => {
    const p = pesanGalatIngatkan(galat(429, { kode: 'TERLALU_SERING' }, { 'retry-after': '1200' }));
    assert.equal(p.judul, 'Batas pengingat tercapai');
    assert.match(p.teks, /20 menit/);
    assert.match(pesanGalatIngatkan(galat(429, {}, { 'retry-after': '7200' })).teks, /2 jam/);
    assert.match(pesanGalatIngatkan(galat(429, {}, { 'retry-after': '45' })).teks, /45 detik/);
    assert.equal(pesanGalatIngatkan(galat(429)).judul, 'Batas pengingat tercapai');
  });

  it('putus koneksi dan jawaban tanpa kode tidak mengaku gagal atau berhasil', () => {
    const putus = pesanGalatIngatkan(new Error('Network Error'));
    assert.equal(putus.judul, 'Pengingat belum pasti terkirim');
    assert.equal(pesanGalatIngatkan(galat(500)).judul, 'Pengingat belum pasti terkirim');
    assert.match(pesanGalatIngatkan(galat(404)).teks, /belum tersedia/);
    assert.match(pesanGalatIngatkan(galat(503, { kode: 'LAYANAN_SEMENTARA' })).teks, /sedang tidak tersedia/);
  });
});

describe('opsi kueri', () => {
  const akun = { userId: 7, sekolahId: 's-1', hariSekolah: '2027-01-25' };
  const kosong = klienTiruan(() => ({ data: [], meta: meta() }));

  it('kunci menyertakan akun, sekolah, dan tanggal; tanpa tanggal mengikuti hari sekolah', () => {
    assert.deepEqual(opsiDaftarSesi(kosong, { ...akun, tanggal: null }).queryKey, [AKAR_KUNCI_SESI, 7, 's-1', 'daftar', 'kini:2027-01-25']);
    assert.deepEqual(opsiDaftarSesi(kosong, { ...akun, tanggal: '2027-01-22' }).queryKey, [AKAR_KUNCI_SESI, 7, 's-1', 'daftar', '2027-01-22']);
    assert.notDeepEqual(
      opsiDaftarSesi(kosong, { ...akun, tanggal: null }).queryKey,
      opsiDaftarSesi(kosong, { ...akun, userId: 8, tanggal: null }).queryKey,
    );
    assert.deepEqual(opsiRincianSesi(kosong, { ...akun, sesiId: 's1', tanggal: '2027-01-25' }).queryKey, [AKAR_KUNCI_SESI, 7, 's-1', 'rincian', '2027-01-25', 's1']);
    assert.equal(opsiRincianSesi(kosong, { ...akun, sesiId: null, tanggal: '2027-01-25' }).enabled, false);
    assert.equal(opsiDaftarSesi(kosong, { ...akun, aktif: false }).enabled, false);
  });

  it('disegarkan tiap menit hanya untuk hari ini menurut server', () => {
    const opsi = opsiDaftarSesi(kosong, { ...akun, tanggal: null });
    const selang = (data, error = null) => opsi.refetchInterval({ state: { data, error } });
    const hariIni = { meta: { tanggal: '2027-01-26', hariIni: '2027-01-26' } };
    assert.equal(selang(hariIni), 60_000, 'server sudah berganti hari, jam perangkat belum');
    assert.equal(selang({ meta: { tanggal: '2027-01-25', hariIni: '2027-01-26' } }), false);
    assert.equal(selang(undefined, galat(500)), 60_000);
    assert.equal(selang(undefined, galat(404)), false);
    assert.equal(selang(hariIni, galat(429, {}, { 'retry-after': '300' })), 60_000);
    const lampau = opsiDaftarSesi(kosong, { ...akun, tanggal: '2027-01-22' });
    assert.equal(lampau.refetchInterval({ state: { data: undefined, error: galat(500) } }), false);
    assert.equal(opsi.retry, false);
  });

  it('satu permintaan per daftar, berapa pun jumlah sesinya', async () => {
    const klien = klienTiruan(() => ({ data: Array.from({ length: 120 }, (_, i) => baris({ sesi_id: `s${i}` })), meta: meta() }));
    const hasil = await new QueryClient().fetchQuery(opsiDaftarSesi(klien, { ...akun, tanggal: null }));
    assert.equal(hasil.daftar.length, 120);
    assert.equal(klien.minta.length, 1);
  });
});

describe('sesudah pengingat terkirim', () => {
  const akun = { userId: 7, sekolahId: 's-jeda', hariSekolah: '2027-01-25' };
  const nanti = () => new Date(Date.now() + 30 * 60_000).toISOString();
  const jalankan = async (klien, qc, sesi, tambahan) => {
    const opsi = opsiIngatkan(klien, qc, { ...akun, ...tambahan });
    const hasil = await opsi.mutationFn(sesi);
    opsi.onSuccess(hasil, sesi);
    return hasil;
  };

  it('daftar dan rincian di cache memakai boleh_lagi_pada dari jawaban, juga sesudah dimuat ulang dari server lama', async () => {
    const boleh = nanti();
    const dikirim = new Date().toISOString();
    const klien = klienTiruan((url, cara) => {
      if (cara === 'post') return { diantrekan: true, dikirim_pada: dikirim, boleh_lagi_pada: boleh };
      return url.startsWith(`${JALUR_SESI}/`) ? { data: baris() } : { data: [baris(), baris({ sesi_id: 's2' })], meta: meta() };
    });
    const qc = new QueryClient();
    const daftar = opsiDaftarSesi(klien, { ...akun, tanggal: null });
    const rincian = opsiRincianSesi(klien, { ...akun, sesiId: 's1', tanggal: '2027-01-25' });
    await qc.fetchQuery(daftar);
    await qc.fetchQuery(rincian);

    let diterima;
    await jalankan(klien, qc, { sesiId: 's1' }, { saatBerhasil: (hasil) => { diterima = hasil; } });
    assert.equal(diterima.bolehLagiPada, boleh);
    const [satu, dua] = qc.getQueryData(daftar.queryKey).daftar;
    assert.deepEqual([satu.bisaDiingatkan, satu.bolehLagiPada, satu.diingatkanPada], [false, boleh, dikirim]);
    assert.equal(dua.bisaDiingatkan, true, 'sesi lain tidak tersentuh');
    assert.equal(qc.getQueryData(rincian.queryKey).rincian.bolehLagiPada, boleh);
    assert.deepEqual(qc.getQueryData(rincian.queryKey).rincian.pengingatAntre, { pada: dikirim });
    assert.ok(qc.getQueryState(daftar.queryKey).isInvalidated);

    // Antrean server belum diproses: jawaban berikutnya masih membolehkan.
    await qc.fetchQuery({ ...daftar, staleTime: 0 });
    assert.equal(qc.getQueryData(daftar.queryKey).daftar[0].bolehLagiPada, boleh);
  });

  it('jeda milik satu sekolah dan satu generasi sesi, dan habis setelah tenggat', async () => {
    const klien = klienTiruan(() => ({ diantrekan: true, dikirim_pada: null, boleh_lagi_pada: nanti() }));
    await jalankan(klien, new QueryClient(), { sesiId: 'z1' });
    const sesi = { sesiId: 'z1', status: 'belum_diisi', bisaDiingatkan: true, diingatkanPada: null, bolehLagiPada: null };
    assert.equal(gabungKiriman('s-jeda', sesi).bisaDiingatkan, false);
    // Server sudah menutup tombolnya tetapi belum mencatat riwayat: tandanya tetap ada.
    assert.deepEqual(gabungKiriman('s-jeda', { ...sesi, bisaDiingatkan: false }).pengingatAntre, { pada: null });
    assert.equal(gabungKiriman('s-lain', sesi), sesi);
    assert.equal(gabungKiriman('s-jeda', sesi, Date.now() + 31 * 60_000), sesi);
    assert.equal(gabungKiriman('s-jeda', { ...sesi, bisaDiingatkan: false }).bolehLagiPada, null, 'tanggal lain tidak ditandai');
    naikkanGenerasiSesi();
    assert.equal(gabungKiriman('s-jeda', sesi), sesi);
  });

  it('selagi satu kiriman berjalan, sesi yang sama tidak dikirim lagi dari tombol lain', async () => {
    let jawab;
    const klien = klienTiruan(() => new Promise((selesai) => { jawab = selesai; }));
    let diberitahu = 0;
    let selesai = 0;
    const opsi = (sekolahId) => opsiIngatkan(klien, new QueryClient(), {
      ...akun, sekolahId, saatBerhasil: () => { diberitahu += 1; }, saatSelesai: () => { selesai += 1; },
    });
    const pertama = opsi('s-jeda').mutationFn({ sesiId: 'g1' });
    const kedua = opsi('s-jeda');
    const hasilKedua = await kedua.mutationFn({ sesiId: 'g1' });
    kedua.onSuccess(hasilKedua, { sesiId: 'g1' });
    kedua.onSettled();
    assert.equal(klien.minta.length, 1);
    assert.deepEqual([diberitahu, selesai], [0, 1], 'tanpa toast kedua, tetapi tombolnya dilepas');

    // Sesi lain dan sekolah lain tidak ikut tertahan.
    const jawabPertama = jawab;
    opsi('s-jeda').mutationFn({ sesiId: 'g2' });
    opsi('s-lain').mutationFn({ sesiId: 'g1' });
    assert.equal(klien.minta.length, 3);

    jawabPertama({});
    await pertama;
    opsi('s-jeda').mutationFn({ sesiId: 'g1' });
    assert.equal(klien.minta.length, 4, 'sesudah dijawab boleh dikirim lagi');
    naikkanGenerasiSesi();
    opsi('s-jeda').mutationFn({ sesiId: 'g1' });
    assert.equal(klien.minta.length, 5, 'kiriman sesi masuk lama tidak menahan yang baru');
  });

  it('jawaban belum pasti tidak menandai apa pun; galat menyegarkan data', async () => {
    const qc = new QueryClient();
    const dibatalkan = [];
    qc.invalidateQueries = (saringan) => dibatalkan.push(saringan.queryKey);
    assert.equal(await jalankan(klienTiruan(() => ({})), qc, { sesiId: 'q1' }), null);
    const sesi = { sesiId: 'q1', bisaDiingatkan: true };
    assert.equal(gabungKiriman('s-jeda', sesi), sesi);

    let diterima;
    opsiIngatkan(klienTiruan(gagal(409)), qc, { ...akun, saatGagal: (e) => { diterima = e; } }).onError('galat', sesi);
    assert.equal(diterima, 'galat');
    assert.ok(dibatalkan.some((k) => k[0] === AKAR_KUNCI_SESI && k[1] === 7 && k[2] === 's-jeda'));
    // Dasbor membaca kueri yang sama; tidak ada kunci kedua yang perlu dibatalkan.
    assert.deepEqual([...new Set(dibatalkan.map((k) => k[0]))], [AKAR_KUNCI_SESI]);
  });
});

describe('jam yang sudah digantikan', () => {
  it('409 SESI_DIGANTIKAN menampilkan pesannya', () => {
    const p = pesanGalatIngatkan(Object.assign(new Error('x'), { response: { status: 409, data: { kode: 'SESI_DIGANTIKAN' }, headers: {} } }));
    assert.deepEqual(p, { judul: 'Pengingat tidak terkirim', teks: 'Jam pelajaran ini sudah punya guru pengganti.' });
  });
});
