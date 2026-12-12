// Cache privat saat pindah portal, persona dicabut (403), dan halaman daftar bernama dilepas (SES-W butir 4).
// QueryClient dan QueryObserver NYATA; hook halaman dijalankan lewat renderDangkal dengan klien HTTP tiruan.
import { readFileSync } from 'node:fs';
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    cache: 'src/utils/cacheSesi.js',
    api: 'src/apps/kepala-sekolah/apiKepalaSekolah.js',
    buang: 'src/apps/kepala-sekolah/useBuangDaftarBernamaSaatLepas.js',
    pakai: 'src/apps/kepala-sekolah/usePenggunaKepsek.js',
  });
});

const jeda = (ms = 10) => new Promise((r) => { setTimeout(r, ms); });
const USER = 7;
const MASUKAN = { jenis: 'absen-beruntun', halaman: 1, limit: 25 };
const BARIS = [{ siswa_id: 5, nama: 'Murid Bernama', kelas: 'X IPA 1', jumlah: 4 }];
const galat403 = () => Object.assign(new Error('403'), { response: { status: 403, data: {} } });

let qc;
let klien;
let jawabGet;
let navigasi;
let pengamat;

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  jawabGet = (jalur) => (jalur.includes('perlu-perhatian') ? { data: { data: BARIS, meta: {} } } : { data: { data: {}, meta: {} } });
  klien = { panggilan: [], get: async (jalur, opsi) => { klien.panggilan.push(jalur); const j = await jawabGet(jalur, opsi); if (j instanceof Error) throw j; return j; } };
  navigasi = [];
  pengamat = [];
  globalThis.__uji = { queryClient: qc, navigate: (...a) => navigasi.push(a), state: { user: { userId: USER } } };
});
afterEach(() => { pengamat.forEach((p) => p.destroy()); qc.clear(); });

const amati = (opsi) => {
  // gcTime pendek: pencatat gc milik kueri yang sudah dihapus tetapi masih diamati tidak menahan proses uji.
  const p = new QueryObserver(qc, { ...opsi, gcTime: 300 });
  p.subscribe(() => {});
  pengamat.push(p);
  return p;
};
const opsiPerhatian = () => ({
  queryKey: m.api.kunciPerhatian(USER, MASUKAN),
  queryFn: ({ signal }) => m.api.ambilPerhatian(klien, MASUKAN, signal),
  ...m.api.OPSI_KUERI_NAMA,
});
const opsiKonteks = () => ({ queryKey: ['konteks', USER, '/api/v1/konteks'], queryFn: async () => { klien.panggilan.push('/konteks'); return { persona: [] }; }, staleTime: 60_000 });
const hitung = (potongan) => klien.panggilan.filter((j) => j.includes(potongan)).length;

describe('bersihkanCachePrivat', () => {
  it('semua kueri privat dibuang, kunci netral bertahan dan ditandai usang', () => {
    qc.setQueryData(['konteks', 1, '/x'], { persona: [] });
    qc.setQueryData(['kepala-sekolah', USER, 'ringkasan'], { a: 1 });
    qc.setQueryData(['siswa-paged', 1], { daftar: [{ nama: 'Murid' }] });
    qc.setQueryData(['lad', 'kelas'], [1]);
    m.cache.bersihkanCachePrivat(qc);
    assert.deepEqual(qc.getQueryCache().getAll().map((q) => q.queryKey), [['konteks', 1, '/x']]);
    assert.equal(qc.getQueryState(['konteks', 1, '/x']).isInvalidated, true);
  });

  it('permintaan yang masih berjalan dibatalkan dan jawabannya tidak menulis cache', async () => {
    let lepas;
    const gerbang = new Promise((r) => { lepas = r; });
    const p = amati({ queryKey: ['siswa-paged', 1], queryFn: async () => { await gerbang; return { daftar: [{ nama: 'Murid Terlambat' }] }; } });
    await jeda();
    assert.equal(p.getCurrentResult().fetchStatus, 'fetching');
    m.cache.bersihkanCachePrivat(qc);
    lepas();
    await jeda(30);
    assert.equal(qc.getQueryData(['siswa-paged', 1]), undefined);
    assert.equal(qc.getQueryCache().getAll().filter((q) => q.queryKey[0] === 'siswa-paged').length, 0);
  });

  it('permintaan HTTP yang memakai signal diputus (aborted) saat cache privat dibersihkan', async () => {
    let sinyal;
    amati({ queryKey: ['siswa-paged', 2], queryFn: ({ signal }) => { sinyal = signal; return new Promise(() => {}); } });
    await jeda();
    assert.equal(sinyal.aborted, false);
    m.cache.bersihkanCachePrivat(qc);
    assert.equal(sinyal.aborted, true);
  });

  it('kueri yang menerima 403 hanya dikosongkan datanya dan tidak diulang tanpa henti', async () => {
    jawabGet = () => ({ data: { data: BARIS, meta: {} } });
    const p = amati(opsiPerhatian());
    await jeda();
    assert.ok(p.getCurrentResult().data);
    jawabGet = () => galat403();
    await p.refetch();
    assert.equal(p.getCurrentResult().isError, true);
    assert.ok(qc.getQueryData(m.api.kunciPerhatian(USER, MASUKAN)), 'data lama masih tersisa di kueri yang galat');
    const sebelum = klien.panggilan.length;
    m.cache.bersihkanCachePrivat(qc, { kecuali: (q) => q.state.error?.info?.tanpaAkses === true });
    await jeda(40);
    assert.equal(qc.getQueryData(m.api.kunciPerhatian(USER, MASUKAN)), undefined, 'nama dikosongkan');
    const tersisa = qc.getQueryCache().find({ queryKey: m.api.kunciPerhatian(USER, MASUKAN) });
    assert.ok(tersisa, 'kueri yang ditolak tetap ada di cache (dikosongkan, bukan dihapus)');
    assert.equal(tersisa.state.status, 'error', 'status galat dipertahankan supaya pengamat tidak mengulang GET');
    assert.equal(klien.panggilan.length, sebelum, 'tanpa GET baru dan tanpa putaran');
    assert.equal(p.getCurrentResult().isError, true);
  });

  it('konteks yang aktif disegarkan tepat sekali; tanpa kueri konteks tidak ada GET', async () => {
    amati(opsiKonteks());
    await jeda();
    assert.equal(hitung('/konteks'), 1);
    m.cache.bersihkanCachePrivat(qc);
    await jeda(30);
    assert.equal(hitung('/konteks'), 2);
    await jeda(40);
    assert.equal(hitung('/konteks'), 2, 'tanpa putaran refetch');
  });

  it('tidak mengganggu data sesi baru yang dimuat sesudahnya', async () => {
    m.cache.bersihkanCachePrivat(qc);
    const p = amati(opsiPerhatian());
    await jeda();
    assert.deepEqual(p.getCurrentResult().data.data, BARIS);
    assert.equal(hitung('perlu-perhatian'), 1);
  });
});

describe('Murid Perlu Perhatian: daftar bernama dibuang saat halaman dilepas', () => {
  const Halaman = () => {
    m.buang.default(USER);
    m.pakai.useArahkanBilaTerlarang(globalThis.__galatHalaman);
    return null;
  };
  /** Memasang halaman (hook + pengamat) seperti MuridPerluPerhatianPage; mengembalikan fungsi untuk melepasnya. */
  const pasangHalaman = () => {
    const p = amati(opsiPerhatian());
    globalThis.__galatHalaman = null;
    const layar = renderDangkal(Halaman, {});
    const render = () => { globalThis.__galatHalaman = p.getCurrentResult().error; return layar.render(); };
    return { p, render, lepas: async () => { layar.bongkar(); p.destroy(); await jeda(); } };
  };

  it('meninggalkan halaman membuang daftar dan riwayat; kembali (POP) mulai tanpa nama dan mengambil GET baru', async () => {
    const a = pasangHalaman();
    await jeda();
    qc.setQueryData(m.api.kunciRiwayat(USER, 5, 1), [{ catatan: 'Tindak lanjut Murid Bernama' }]);
    assert.deepEqual(a.p.getCurrentResult().data.data, BARIS);
    assert.equal(hitung('perlu-perhatian'), 1);
    await a.lepas();
    assert.equal(qc.getQueryData(m.api.kunciPerhatian(USER, MASUKAN)), undefined, 'daftar bernama dibuang');
    assert.equal(qc.getQueryData(m.api.kunciRiwayat(USER, 5, 1)), undefined, 'riwayat dibuang');

    const kembali = pasangHalaman();
    assert.equal(kembali.p.getCurrentResult().data, undefined, 'nama tidak tampil sebelum server menjawab');
    await jeda();
    assert.equal(hitung('perlu-perhatian'), 2, 'satu GET baru');
    assert.deepEqual(kembali.p.getCurrentResult().data.data, BARIS);
    await kembali.lepas();
  });

  it('konteks Redux masih lama dan GET berikutnya 403: nama tidak pernah tampil, cache privat dibuang, konteks disegarkan, tanpa putaran', async () => {
    const konteks = amati(opsiKonteks());
    qc.setQueryData(['siswa-paged', 1], { daftar: [{ nama: 'Murid Lain' }] });
    const a = pasangHalaman();
    await jeda();
    await a.lepas();
    // Persona kepala dicabut di server, tetapi salinan di Redux masih lama: kembali ke halaman mengambil GET baru dan ditolak.
    jawabGet = (jalur) => (jalur.includes('perlu-perhatian') ? galat403() : { data: { data: {}, meta: {} } });
    const kembali = pasangHalaman();
    assert.equal(kembali.p.getCurrentResult().data, undefined, 'tidak ada nama dari cache sebelum 403');
    await jeda();
    kembali.render();
    await jeda(30);
    const hasil = kembali.p.getCurrentResult();
    assert.equal(hasil.isError, true);
    assert.equal(hasil.data, undefined);
    assert.deepEqual(navigasi, [['/forbidden', { replace: true }]]);
    assert.equal(qc.getQueryData(['siswa-paged', 1]), undefined, 'cache privat lain dibuang');
    assert.equal(hitung('/konteks'), 2, 'konteks disegarkan sekali');
    const total = klien.panggilan.length;
    kembali.render();
    await jeda(60);
    assert.equal(klien.panggilan.length, total, 'tidak ada putaran refetch');
    assert.equal(konteks.getCurrentResult().isError, false);
    await kembali.lepas();
  });

  it('dua halaman terpasang bersamaan (mount ulang StrictMode): pembersihan menunggu semua lepas', async () => {
    const a = pasangHalaman();
    const b = pasangHalaman();
    await jeda();
    await a.lepas();
    assert.ok(qc.getQueryData(m.api.kunciPerhatian(USER, MASUKAN)), 'masih ada halaman terpasang');
    await b.lepas();
    assert.equal(qc.getQueryData(m.api.kunciPerhatian(USER, MASUKAN)), undefined);
  });

  it('adalahKunciDaftarBernama hanya cocok untuk daftar dan riwayat milik id yang dimaksud', () => {
    const { adalahKunciDaftarBernama: cocok } = m.api;
    assert.equal(cocok(['kepala-sekolah', USER, 'perlu-perhatian', 'a'], USER), true);
    assert.equal(cocok(['kepala-sekolah', USER, 'riwayat', 5, 1], USER), true);
    assert.equal(cocok(['kepala-sekolah', 8, 'riwayat', 5, 1], USER), false);
    assert.equal(cocok(['kepala-sekolah', 8, 'riwayat', 5, 1]), true);
    assert.equal(cocok(['kepala-sekolah', USER, 'ringkasan'], USER), false);
    assert.equal(cocok(['kepala-sekolah', USER, 'kinerja-guru', 'peringkat'], USER), false);
    assert.equal(cocok(['siswa-paged', USER, 'perlu-perhatian'], USER), false);
  });
});

describe('sambungan ke layar', () => {
  const baca = (...jalur) => readFileSync(new URL(`../../${jalur.join('/')}`, import.meta.url), 'utf8');

  it('MuridPerluPerhatianPage memasang pembuang daftar bernama dengan id akun aktif', () => {
    const sumber = baca('views/apps/kepala-sekolah/MuridPerluPerhatianPage.jsx');
    assert.match(sumber, /useBuangDaftarBernamaSaatLepas\(userId\)/);
  });

  it('pemilih portal membersihkan SEMUA cache privat sebelum berpindah halaman', () => {
    const isi = baca('layouts/full/vertical/header/ProfileMenu.jsx');
    const awal = isi.indexOf('const handleSwitchPortal');
    const blok = isi.slice(awal, isi.indexOf('};', awal));
    assert.match(blok, /bersihkanCachePrivat\(queryClient\)/);
    assert.ok(blok.indexOf('bersihkanCachePrivat') < blok.indexOf('navigate(path)'));
  });

  it('403 DK-A membersihkan cache privat, memberi pengecualian kueri yang ditolak, lalu mengalihkan', () => {
    const isi = baca('apps/kepala-sekolah/usePenggunaKepsek.js');
    assert.match(isi, /bersihkanCachePrivat\(queryClient, \{ kecuali: \(q\) => q\.state\.error\?\.info\?\.tanpaAkses === true \}\)/);
    assert.ok(isi.indexOf('bersihkanCachePrivat(queryClient') < isi.indexOf("navigate('/forbidden', { replace: true })"));
  });
});
