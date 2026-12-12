// Pengamat yang tetap terpasang harus menerima data baru sesudah pembersihan cache privat, GET konteks lama tidak boleh menjadi
// sumber hak akses setelah identitas berganti, dan perpindahan portal lewat rute apa pun memicu batas pembersihan
// (SES-W putaran 2, butir 4). QueryClient dan QueryObserver NYATA; hook dijalankan lewat renderDangkal.
import { Buffer } from 'node:buffer';
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { muatModulUji, renderDangkal } from '../utils/ujiKomponen.js';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (klaim) => `${b64({ alg: 'none' })}.${b64({ ...klaim, exp: Math.floor(Date.now() / 1000) + 3600 })}.x`;
const jeda = (ms = 10) => new Promise((r) => { setTimeout(r, ms); });
const KEPALA = { kode: 'kepala_sekolah', label: 'Kepala Sekolah', portal: '/dashboard/kepala-sekolah', tahun_ajaran_id: null };
const GURU = { kode: 'guru_mapel', label: 'Guru Mapel', portal: '/dashboard/guru-sekolah', tahun_ajaran_id: null };

let m;
before(async () => {
  m = await muatModulUji({
    cache: 'src/utils/cacheSesi.js',
    api: 'src/apps/kepala-sekolah/apiKepalaSekolah.js',
    konteks: 'src/hooks/useKonteks.js',
    pantau: 'src/hooks/usePemantauPortal.js',
    penjaga: 'src/utils/penjagaSesi.js',
    user: 'src/store/apps/user/userSlice.js',
    rtk: '@reduxjs/toolkit',
  }, {
    tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a) };' },
  });
});

let qc;
let pengamat;
beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  pengamat = [];
});
afterEach(() => { pengamat.forEach((p) => p.destroy()); qc.clear(); });

const amati = (opsi) => {
  const p = new QueryObserver(qc, { ...opsi, gcTime: 300 });
  const hasil = [];
  p.subscribe((r) => hasil.push(r));
  pengamat.push(p);
  return { p, hasil };
};

describe('pengamat aktif sesudah pembersihan cache privat', () => {
  const MASUKAN = { jenis: 'absen-beruntun', halaman: 1, limit: 25 };
  let panggilan;
  let nama;
  const opsi = () => ({
    queryKey: m.api.kunciPerhatian(7, MASUKAN),
    queryFn: async () => { panggilan += 1; return { data: [{ siswa_id: 5, nama }], meta: {} }; },
    staleTime: 60_000,
  });
  beforeEach(() => { panggilan = 0; nama = 'Nama Lama'; });

  it('muatUlangAktif: nama lama hilang dari hasil yang dirender, satu refetch membawa data baru, tanpa putaran', async () => {
    const { p, hasil } = amati(opsi());
    await jeda();
    assert.equal(p.getCurrentResult().data.data[0].nama, 'Nama Lama');
    nama = 'Nama Baru';
    const tandaAwal = hasil.length;
    m.cache.bersihkanCachePrivat(qc, { muatUlangAktif: true });
    await jeda(40);
    assert.equal(panggilan, 2, 'tepat satu GET baru');
    assert.equal(p.getCurrentResult().data.data[0].nama, 'Nama Baru');
    assert.ok(hasil.slice(tandaAwal).every((r) => r.data === undefined || r.data.data[0].nama === 'Nama Baru'), 'nama lama tidak pernah dirender lagi');
    await jeda(80);
    assert.equal(panggilan, 2, 'tidak ada putaran refetch');
  });

  it('karakterisasi: tanpa muatUlangAktif (pelepasan halaman), pengamat yang tertinggal tidak menerima data baru', async () => {
    const { p } = amati(opsi());
    await jeda();
    nama = 'Nama Baru';
    m.cache.bersihkanCachePrivat(qc);
    await jeda(40);
    assert.equal(qc.getQueryCache().getAll().filter((q) => q.queryKey[0] === 'kepala-sekolah').length, 0);
    assert.equal(panggilan, 1);
    assert.equal(p.getCurrentResult().data.data[0].nama, 'Nama Lama');
  });

  it('kueri yang menerima 403 tidak diambil ulang walau diamati; kueri lain yang aktif diambil ulang sekali', async () => {
    const galat = Object.assign(new Error('403'), { info: { tanpaAkses: true } });
    let panggilan403 = 0;
    const a = amati({ queryKey: ['kepala-sekolah', 7, 'ringkasan'], queryFn: async () => { panggilan403 += 1; throw galat; } });
    const b = amati(opsi());
    await jeda();
    assert.equal(a.p.getCurrentResult().isError, true);
    m.cache.bersihkanCachePrivat(qc, { muatUlangAktif: true, kecuali: (q) => q.state.error?.info?.tanpaAkses === true });
    await jeda(60);
    assert.equal(panggilan403, 1, 'endpoint terlarang tidak diulang');
    assert.equal(panggilan, 2, 'kueri lain diambil ulang satu kali');
    assert.equal(b.p.getCurrentResult().data.data[0].nama, 'Nama Lama');
  });

  it('pengamat yang sedang mengambil menerima status idle sebelum kueri dibuang, bukan terjebak fetching selamanya', async () => {
    const { p, hasil } = amati({ queryKey: ['siswa-paged', 4], queryFn: () => new Promise(() => {}) });
    await jeda();
    assert.equal(p.getCurrentResult().fetchStatus, 'fetching');
    m.cache.bersihkanCachePrivat(qc);
    await jeda(10);
    assert.equal(hasil.at(-1).fetchStatus, 'idle', 'hasil terakhir yang diterima pengamat');
    assert.equal(p.getCurrentResult().fetchStatus, 'idle');
    assert.equal(qc.getQueryCache().getAll().length, 0);
  });

  it('kueri tanpa pengamat dibuang, bukan diambil ulang', async () => {
    qc.setQueryData(['siswa-paged', 9], { daftar: [{ nama: 'Tidak Diamati' }] });
    m.cache.bersihkanCachePrivat(qc, { muatUlangAktif: true });
    await jeda(30);
    assert.equal(qc.getQueryData(['siswa-paged', 9]), undefined);
    assert.equal(qc.getQueryCache().getAll().length, 0);
  });

  it('observer aktif yang sedang mengambil: jawaban lama tidak dirender; hasil terakhir dari GET baru', async () => {
    let lepas;
    const gerbang = new Promise((r) => { lepas = r; });
    let n = 0;
    const { p, hasil } = amati({
      queryKey: ['siswa-paged', 1],
      queryFn: async () => { n += 1; if (n === 1) { await gerbang; return { daftar: [{ nama: 'Jawaban Lama' }] }; } return { daftar: [{ nama: 'Jawaban Baru' }] }; },
    });
    await jeda();
    m.cache.bersihkanCachePrivat(qc, { muatUlangAktif: true });
    lepas();
    await jeda(40);
    assert.equal(p.getCurrentResult().data.daftar[0].nama, 'Jawaban Baru');
    assert.ok(hasil.every((r) => r.data === undefined || r.data.daftar[0].nama !== 'Jawaban Lama'));
    assert.equal(n, 2);
  });
});

describe('reset lalu pemasangan ulang halaman: satu GET, bukan dua (putaran 4)', () => {
  let sinyal;
  let nama;
  // queryFn yang membaca AbortSignal seperti halaman nyata (axios menerima signal): pembatalan pengamat terakhir membatalkannya.
  const opsiSinyal = () => ({
    queryKey: ['kepala-sekolah', 7, 'ringkasan'],
    queryFn: async ({ signal }) => { sinyal.push(signal); return { nama }; },
    staleTime: 60_000,
  });
  beforeEach(() => { sinyal = []; nama = 'Nama Lama'; });

  it('pengamat halaman dilepas dan dipasang ulang (Outlet per generasi): tepat SATU GET baru, tanpa GET yang dibatalkan', async () => {
    const lama = amati(opsiSinyal());
    await jeda();
    assert.equal(sinyal.length, 1);
    nama = 'Nama Baru';
    m.cache.bersihkanCachePrivat(qc, { muatUlangAktif: true });
    // Pemasangan ulang halaman: pengamat lama dilepas, pengamat baru dipasang (sebelum giliran pewaktu berikutnya).
    lama.p.destroy();
    const baru = amati(opsiSinyal());
    await jeda(60);
    assert.equal(sinyal.length, 2, 'satu GET awal dan satu GET sesudah reset');
    assert.equal(sinyal[1].aborted, false, 'GET baru tidak dibatalkan');
    assert.equal(baru.p.getCurrentResult().data.nama, 'Nama Baru');
    await jeda(60);
    assert.equal(sinyal.length, 2, 'tanpa putaran');
  });

  it('pengamat yang bertahan (bilah sisi) tanpa pemasangan ulang: satu pengambilan setelah reset', async () => {
    const bilah = amati(opsiSinyal());
    await jeda();
    nama = 'Nama Baru';
    m.cache.bersihkanCachePrivat(qc, { muatUlangAktif: true });
    assert.equal(bilah.p.getCurrentResult().data, undefined, 'data lama langsung hilang dari tampilan');
    assert.equal(sinyal.length, 1, 'reset tidak memulai GET pada pengamat');
    await jeda(60);
    assert.equal(sinyal.length, 2);
    assert.equal(bilah.p.getCurrentResult().data.nama, 'Nama Baru');
  });

  it('pengamat bertahan dan pengamat baru pada kueri yang sama berbagi satu GET', async () => {
    const bilah = amati(opsiSinyal());
    await jeda();
    nama = 'Nama Baru';
    m.cache.bersihkanCachePrivat(qc, { muatUlangAktif: true });
    const tambahan = amati(opsiSinyal());
    await jeda(60);
    assert.equal(sinyal.length, 2, 'satu GET untuk dua pengamat');
    assert.equal(bilah.p.getCurrentResult().data.nama, 'Nama Baru');
    assert.equal(tambahan.p.getCurrentResult().data.nama, 'Nama Baru');
  });

  it('halaman dilepas tanpa pemasangan ulang: tidak ada GET sama sekali dan kueri tidak tertinggal aktif', async () => {
    const lama = amati(opsiSinyal());
    await jeda();
    m.cache.bersihkanCachePrivat(qc, { muatUlangAktif: true });
    lama.p.destroy();
    await jeda(60);
    assert.equal(sinyal.length, 1, 'tidak ada GET untuk pengamat yang sudah dilepas');
  });
});

describe('konteks: identitas otorisasi berubah', () => {
  let klien;
  let tahan;
  let dispatchDicatat;
  let user;

  /** Hook useKonteks dijalankan dengan useQuery yang memakai QueryObserver nyata per kunci. */
  function jalankanHook() {
    const peta = new Map();
    globalThis.__uji = {
      queryClient: qc,
      get state() { return { user }; },
      dispatch: (aksi) => dispatchDicatat.push(aksi),
      useQuery: (opsi) => {
        const kunci = JSON.stringify(opsi.queryKey);
        if (!peta.has(kunci)) {
          const p = new QueryObserver(qc, opsi);
          p.subscribe(() => {});
          pengamat.push(p);
          peta.set(kunci, p);
        }
        return peta.get(kunci).getCurrentResult();
      },
    };
    return renderDangkal(() => m.konteks.default(), {});
  }

  beforeEach(() => {
    dispatchDicatat = [];
    klien = { panggilan: [] };
    tahan = null;
    globalThis.__klien = {
      get: async (jalur) => {
        klien.panggilan.push(jalur);
        const sekolah = klien.sekolahSaatIni;
        if (tahan) await tahan.gerbang;
        return { data: { data: { persona: [KEPALA], sekolahNama: `Sekolah ${sekolah}`, sekolah_id: sekolah } } };
      },
    };
  });

  const akun = (sekolah) => ({
    isLoggedIn: true, userId: 7, accessToken: token({ userId: 7, role: 'pegawai', sekolah_id: sekolah }), daftarPersona: [KEPALA, GURU],
  });

  it('kunci konteks memuat identitas sekolah dari token; token baru dengan sekolah lain memakai kunci lain', () => {
    user = akun(10);
    klien.sekolahSaatIni = 10;
    const layar = jalankanHook();
    const kunci10 = qc.getQueryCache().getAll().map((q) => q.queryKey);
    user = akun(20);
    layar.render();
    const kunci = qc.getQueryCache().getAll().map((q) => q.queryKey);
    assert.equal(kunci10.length, 1);
    assert.equal(kunci10[0][0], 'konteks');
    assert.equal(kunci10[0].at(-1), 10);
    assert.deepEqual(kunci.map((k) => k.at(-1)).sort(), [10, 20]);
    layar.bongkar();
  });

  it('token baru dengan sekolah yang sama (penyegaran token): kunci sama, tidak ada GET tambahan', async () => {
    user = akun(10);
    klien.sekolahSaatIni = 10;
    const layar = jalankanHook();
    await jeda();
    user = { ...akun(10), accessToken: token({ userId: 7, role: 'pegawai', sekolah_id: 10, penyegaran: true }) };
    layar.render();
    await jeda();
    assert.equal(klien.panggilan.length, 1);
    layar.bongkar();
  });

  it('GET konteks sekolah lama yang masih berjalan tidak dipakai untuk persona sekolah baru', async () => {
    user = akun(10);
    klien.sekolahSaatIni = 10;
    let lepas;
    tahan = { gerbang: new Promise((r) => { lepas = r; }) };
    const layar = jalankanHook();
    await jeda();
    assert.equal(klien.panggilan.length, 1);
    // Sekolah berganti selagi GET lama berjalan: kunci baru, GET baru.
    user = akun(20);
    klien.sekolahSaatIni = 20;
    layar.render();
    await jeda();
    assert.equal(klien.panggilan.length, 2);
    lepas();
    await jeda(30);
    layar.render();
    await jeda();
    const persona = dispatchDicatat.filter((a) => a.type === 'user/setKonteks').map((a) => a.payload.sekolah_id);
    assert.deepEqual(persona, [20], 'hanya hasil sekolah baru yang diterapkan');
    layar.bongkar();
  });

  it('bersihkanCachePrivat dengan resetKonteks membatalkan GET konteks yang berjalan tanpa data; hasil lama tidak masuk cache', async () => {
    let lepas;
    const gerbang = new Promise((r) => { lepas = r; });
    let n = 0;
    const kunci = ['konteks', 7, '/api/v1/konteks', 10];
    const { p } = amati({
      queryKey: kunci,
      queryFn: async () => { n += 1; if (n === 1) { await gerbang; return { sekolah_id: 10 }; } return { sekolah_id: 20 }; },
    });
    await jeda();
    assert.equal(p.getCurrentResult().fetchStatus, 'fetching');
    // Karakterisasi temuan peninjau: invalidasi biasa memakai ulang GET yang berjalan.
    m.cache.bersihkanCachePrivat(qc);
    await jeda(10);
    assert.equal(n, 1, 'invalidasi tidak memulai GET baru selama yang lama berjalan');
    m.cache.bersihkanCachePrivat(qc, { resetKonteks: true });
    lepas();
    await jeda(40);
    assert.equal(n, 2, 'GET baru dimulai');
    assert.deepEqual(p.getCurrentResult().data, { sekolah_id: 20 });
  });

  it('jawaban konteks dengan sekolah_id berbeda dari id yang diketahui memicu pembersihan; id sama tidak', async () => {
    const mod = await muatModulUji({
      cache: 'src/utils/cacheSesi.js', penjaga: 'src/utils/penjagaSesi.js', user: 'src/store/apps/user/userSlice.js', rtk: '@reduxjs/toolkit',
    });
    const store = mod.rtk.configureStore({ reducer: { user: mod.user.default } });
    store.dispatch(mod.user.setUser({ name: 'K', role: 'pegawai', userId: 7, accessToken: token({ userId: 7, role: 'pegawai' }), daftarPersona: [KEPALA] }));
    const qc2 = new QueryClient();
    const lepas = mod.penjaga.pasangPenjagaSesi({ store, queryClient: qc2, saatSesiBerakhir: () => {}, jedaPeriksaMs: 0 });
    qc2.setQueryData(['siswa-paged', 1], { daftar: [{ nama: 'Murid' }] });
    const generasi = mod.cache.ambilGenerasiSesi();
    store.dispatch(mod.user.setDataSekolah({ sekolah_id: 10, sekolahNama: 'Sekolah Sama Nama' }));
    assert.equal(qc2.getQueryData(['siswa-paged', 1]) !== undefined, true, 'null ke id bukan perubahan');
    store.dispatch(mod.user.setDataSekolah({ sekolah_id: 10, sekolahNama: 'Sekolah Sama Nama' }));
    assert.equal(mod.cache.ambilGenerasiSesi(), generasi);
    store.dispatch(mod.user.setDataSekolah({ sekolah_id: 11, sekolahNama: 'Sekolah Sama Nama' }));
    assert.equal(qc2.getQueryData(['siswa-paged', 1]), undefined, 'dua sekolah bernama sama dibedakan lewat id');
    assert.ok(mod.cache.ambilGenerasiSesi() > generasi, 'generasi sesi naik: mutasi lama tidak boleh menulis');
    lepas();
    qc2.clear();
  });
});

describe('satu respons konteks yang mengubah sekolah dan persona: satu verifikasi (putaran 5)', () => {
  const userAwal = {
    name: 'Kepala', role: 'pegawai', userId: 7, accessToken: token({ userId: 7, role: 'pegawai' }), sekolahNama: 'Sekolah Satu',
    daftarPersona: [KEPALA, GURU],
  };
  const jawaban = { persona: [GURU], sekolah_id: 20, sekolahNama: 'Sekolah Dua' };
  let store;
  let lepas;
  let panggilanKonteks;

  beforeEach(() => {
    store = m.rtk.configureStore({ reducer: { user: m.user.default } });
    store.dispatch(m.user.setUser(userAwal));
    store.dispatch(m.user.setDataSekolah({ sekolah_id: 10 }));
    lepas = m.penjaga.pasangPenjagaSesi({ store, queryClient: qc, saatSesiBerakhir: () => {}, jedaPeriksaMs: 0 });
    panggilanKonteks = 0;
    // Pengamat konteks yang bertahan (seperti useKonteks di FullLayout).
    amati({
      queryKey: ['konteks', 7, '/api/v1/konteks', null],
      queryFn: async () => { panggilanKonteks += 1; return jawaban; },
      staleTime: 60_000,
    });
  });
  afterEach(() => { lepas(); });

  it('setKonteks (satu aksi): tepat satu GET konteks tambahan', async () => {
    await jeda();
    assert.equal(panggilanKonteks, 1);
    const generasi = m.cache.ambilGenerasiSesi();
    store.dispatch(m.user.setKonteks(jawaban));
    await jeda(60);
    assert.equal(panggilanKonteks, 2, 'satu verifikasi untuk satu respons');
    assert.equal(m.cache.ambilGenerasiSesi(), generasi + 1);
    assert.equal(store.getState().user.sekolahId, 20);
    assert.deepEqual(store.getState().user.daftarPersona.map((p) => p.kode), ['guru_mapel']);
  });

  it('kontrol negatif: dua aksi terpisah (perilaku lama) menghasilkan dua GET', async () => {
    await jeda();
    store.dispatch(m.user.setDaftarPersona(jawaban.persona));
    store.dispatch(m.user.setDataSekolah(jawaban));
    await jeda(60);
    assert.equal(panggilanKonteks, 3, 'dua pembaruan lingkup = dua verifikasi');
  });

  it('respons yang sama berulang (penyegaran 60 detik): tidak ada GET tambahan, tidak ada putaran', async () => {
    await jeda();
    store.dispatch(m.user.setKonteks(jawaban));
    await jeda(60);
    const sesudahPertama = panggilanKonteks;
    store.dispatch(m.user.setKonteks(jawaban));
    store.dispatch(m.user.setKonteks({ ...jawaban, persona: [{ ...GURU }] }));
    await jeda(60);
    assert.equal(panggilanKonteks, sesudahPertama);
  });

  it('useKonteks menerapkan jawaban lewat satu aksi setKonteks', async () => {
    const dicatat = [];
    globalThis.__klien = { get: async () => ({ data: { data: jawaban } }) };
    globalThis.__uji = {
      queryClient: qc,
      get state() { return { user: { isLoggedIn: true, userId: 7, accessToken: userAwal.accessToken } }; },
      dispatch: (aksi) => dicatat.push(aksi),
      useQuery: () => ({ data: jawaban }),
    };
    const layar = renderDangkal(() => m.konteks.default(), {});
    layar.render();
    layar.bongkar();
    assert.deepEqual(dicatat.map((a) => a.type), ['user/setKonteks']);
  });
});

describe('pemantau portal lewat rute', () => {
  let user;
  let lokasi;
  let diBuat;
  const pasang = () => {
    globalThis.__uji = {
      queryClient: qc, get state() { return { user }; }, get location() { return lokasi; },
    };
    // Komponen induk: pemantau dipanggil lebih dulu, lalu "halaman baru" membuat kueri saat render (cache.build), seperti Outlet.
    return renderDangkal(() => {
      m.pantau.default();
      if (diBuat) qc.getQueryCache().build(qc, { queryKey: ['halaman-baru', 'segar'] });
      return null;
    }, {});
  };
  const akunDuaPortal = () => ({
    isLoggedIn: true, userId: 7, role: 'pegawai', accessToken: token({ userId: 7, role: 'pegawai' }), daftarPersona: [KEPALA, GURU],
  });

  beforeEach(() => { user = akunDuaPortal(); lokasi = { pathname: '/dashboard/kepala-sekolah/murid-perlu-perhatian', search: '' }; diBuat = false; });

  it('portalDariRute: portal menurut awalan jalur, null di luar portal', () => {
    assert.equal(m.pantau.portalDariRute('/dashboard/kepala-sekolah/kinerja', user), 'kepala-sekolah');
    assert.equal(m.pantau.portalDariRute('/dashboard/guru-sekolah', user), 'guru');
    assert.equal(m.pantau.portalDariRute('/akun/ganti-sandi', user), null);
    assert.equal(m.pantau.portalDariRute(undefined, user), null);
  });

  it('Back/Forward ke portal lain: nama murid portal asal dibuang, pengamat bilah sisi diambil ulang satu kali, kueri halaman baru utuh', async () => {
    qc.setQueryData(['kepala-sekolah', 7, 'perlu-perhatian', 'a'], { data: [{ nama: 'Murid Rahasia' }] });
    qc.setQueryData(['konteks', 7, '/api/v1/konteks', null], { persona: [KEPALA] });
    let n = 0;
    const sisi = amati({ queryKey: ['lad', 'ping'], queryFn: async () => { n += 1; return { ok: n }; } });
    await jeda();
    const layar = pasang();
    layar.render();
    assert.equal(qc.getQueryData(['kepala-sekolah', 7, 'perlu-perhatian', 'a']) !== undefined, true, 'portal sama: tidak ada pembersihan');
    lokasi = { pathname: '/dashboard/guru-sekolah', search: '' };
    diBuat = true;
    layar.render();
    await jeda(40);
    assert.equal(qc.getQueryData(['kepala-sekolah', 7, 'perlu-perhatian', 'a']), undefined, 'nama portal asal dibuang');
    assert.ok(qc.getQueryData(['konteks', 7, '/api/v1/konteks', null]) !== undefined || qc.getQueryState(['konteks', 7, '/api/v1/konteks', null]).isInvalidated, 'konteks tidak dibuang');
    assert.ok(qc.getQueryCache().find({ queryKey: ['halaman-baru', 'segar'] }), 'kueri yang dibuat halaman baru tidak ikut dibersihkan');
    assert.equal(n, 2, 'pengamat aktif mengambil ulang tepat satu kali');
    assert.equal(sisi.p.getCurrentResult().data.ok, 2);
    await jeda(60);
    assert.equal(n, 2, 'tanpa putaran');
    layar.bongkar();
  });

  it('navigasi di dalam portal yang sama (termasuk Back/POP) dan render pertama tidak membersihkan apa pun', async () => {
    qc.setQueryData(['kepala-sekolah', 7, 'ringkasan'], { a: 1 });
    const layar = pasang();
    layar.render();
    lokasi = { pathname: '/dashboard/kepala-sekolah/kinerja-guru', search: '' };
    layar.render();
    lokasi = { pathname: '/dashboard/kepala-sekolah', search: '' };
    layar.render();
    await jeda(20);
    assert.deepEqual(qc.getQueryData(['kepala-sekolah', 7, 'ringkasan']), { a: 1 });
    layar.bongkar();
  });

  it('lewat halaman di luar portal (mis. /akun) lalu ke portal lain tetap dihitung perpindahan portal', async () => {
    qc.setQueryData(['kepala-sekolah', 7, 'perlu-perhatian', 'a'], { data: [{ nama: 'Murid Rahasia' }] });
    const layar = pasang();
    layar.render();
    lokasi = { pathname: '/akun/ganti-sandi', search: '' };
    layar.render();
    assert.ok(qc.getQueryData(['kepala-sekolah', 7, 'perlu-perhatian', 'a']), 'belum berpindah portal');
    lokasi = { pathname: '/dashboard/guru-sekolah', search: '' };
    layar.render();
    await jeda(20);
    assert.equal(qc.getQueryData(['kepala-sekolah', 7, 'perlu-perhatian', 'a']), undefined);
    layar.bongkar();
  });

  it('cache tujuan yang sudah ada pada jepretan dan kini diamati halaman tujuan tidak direset; pengamat lama (bilah sisi) diambil ulang sekali', async () => {
    let tujuan = 0;
    let sisi = 0;
    const kunciTujuan = ['guru-sekolah', 7, 'jadwal'];
    // Kueri tujuan sudah ada dan segar (tidak akan diambil ulang saat pengamat baru terpasang).
    qc.setQueryData(kunciTujuan, { baris: ['Jadwal Tujuan'] });
    const opsiTujuan = { queryKey: kunciTujuan, queryFn: async () => { tujuan += 1; return { baris: ['Jadwal Baru'] }; }, staleTime: 60_000 };
    const pengamatSisi = amati({ queryKey: ['lad', 'ping'], queryFn: async () => { sisi += 1; return { ok: sisi }; } });
    await jeda();
    qc.setQueryData(['kepala-sekolah', 7, 'perlu-perhatian', 'a'], { data: [{ nama: 'Murid Asal' }] });
    let pengamatTujuan = null;
    globalThis.__uji = { queryClient: qc, get state() { return { user }; }, get location() { return lokasi; } };
    const layar = renderDangkal(() => {
      m.pantau.default();
      // Halaman tujuan: pengamat baru pada kueri yang sudah ada, dipasang sesudah jepretan dan sebelum efek pemantau.
      if (diBuat && !pengamatTujuan) {
        pengamatTujuan = new QueryObserver(qc, { ...opsiTujuan, gcTime: 300 });
        pengamatTujuan.subscribe(() => {});
        pengamat.push(pengamatTujuan);
      }
      return null;
    }, {});
    layar.render();
    lokasi = { pathname: '/dashboard/guru-sekolah', search: '' };
    diBuat = true;
    layar.render();
    await jeda(50);
    assert.equal(tujuan, 0, 'kueri tujuan tidak direset dan tidak diambil ulang');
    assert.deepEqual(qc.getQueryData(kunciTujuan), { baris: ['Jadwal Tujuan'] });
    assert.equal(qc.getQueryData(['kepala-sekolah', 7, 'perlu-perhatian', 'a']), undefined, 'cache portal asal dibuang');
    assert.equal(sisi, 2, 'pengamat lama diambil ulang tepat satu kali');
    assert.equal(pengamatSisi.p.getCurrentResult().data.ok, 2);
    layar.bongkar();
  });

  it('FullLayout memasang pemantau sebelum Outlet', async () => {
    const { readFileSync } = await import('node:fs');
    const sumber = readFileSync(new URL('../layouts/full/FullLayout.jsx', import.meta.url), 'utf8');
    assert.ok(sumber.indexOf('usePemantauPortal();') > 0 && sumber.indexOf('usePemantauPortal();') < sumber.indexOf('<Outlet />'));
  });
});
