// Penjaga cache Kinerja Guru (DK-B): akses ditolak, persona kepala berubah pada id dan token yang sama, pindah portal,
// respons terlambat, dan gagal tertutup sesudah AUDIT_GAGAL (dua urutan). Memakai QueryClient dan QueryObserver NYATA,
// penyimpan Redux nyata dengan reducer pengguna nyata, dan klien HTTP tiruan.
import { afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { muatModulUji } from '../../utils/ujiKomponen.js';
import { pasangPembersihCacheSesi } from '../../utils/cacheSesi.js';
import { canAccessPortal, getUserPortals } from '../../portals/registry.js';
import {
  JALUR_KINERJA, ambilPeringkat, infoGalatKinerja, naikkanGenerasiKonteks, kunciKinerjaGuru, kunciPerangkatAjar, kunciPeringkat, opsiKepatuhan, opsiPerangkatAjar, opsiPeringkat,
} from './apiKinerjaGuru.js';
import {
  adalahKepalaAktif, bacaSesiDariPenyimpanan, bersihkanKinerjaGuru, kosongkanHasilPeringkat, pasangPenjagaKinerjaGuru,
} from './penjagaKinerjaGuru.js';
import { penyimpanTenggat, akhiriSesiDashboardKepala } from './tenggat.js';

let sl;
before(async () => { sl = await muatModulUji({ slice: 'src/store/apps/user/userSlice.js' }); });

const USER = 7;
const RENTANG = { dari: '2026-12-01', sampai: '2026-12-10' };
const masukanHalaman = (halaman) => ({ ...RENTANG, komponen: 'gabungan', urutan: 'terbaik', halaman, batas: 50 });
const galatHttp = (status, data, headers) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers } });
const barisSukses = (halaman) => ({ data: { data: [{ guru: { id: halaman, nama: `Guru halaman ${halaman}` } }], meta: { halaman } } });

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const buatToken = () => `${b64({ alg: 'none' })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600, timezone_sekolah: 'Asia/Jakarta' })}.x`;
const KEPALA = { kode: 'kepala_sekolah', label: 'Kepala Sekolah' };
const GURU = { kode: 'guru_mapel', label: 'Guru Mapel' };

// Penantian berbasis sinyal. `giliran` memberi satu putaran event loop (cukup untuk notifikasi TanStack yang dijadwalkan lewat
// setTimeout 0); jumlah putaran pengaman hanya mencegah gantung bila kondisi tak pernah tercapai.
const giliran = () => new Promise((r) => { setTimeout(r, 0); });
const PUTARAN_PENGAMAN = 10_000;
const sampai = async (kondisi, keterangan) => {
  for (let i = 0; i < PUTARAN_PENGAMAN && !kondisi(); i += 1) await giliran();
  assert.ok(kondisi(), `kondisi tidak tercapai: ${keterangan}`);
};
/** Beberapa putaran tambahan untuk asersi "tidak terjadi apa-apa" (setelah semua permintaan selesai). */
const tenang = async (qc, putaran = 10) => {
  for (let i = 0; i < putaran; i += 1) {
    await sampai(() => qc.isFetching() === 0, 'permintaan selesai');
    await giliran();
  }
};
const tunggu = async (qc) => {
  await sampai(() => qc.isFetching() === 0, 'permintaan selesai');
  await tenang(qc, 3);
};

/** Lingkungan lengkap: penyimpan Redux nyata, pembersih sesi, penjaga, dan klien tiruan yang dapat diprogram. */
function lingkungan({
  persona = [KEPALA], jawab = () => barisSukses(1), userId = USER, penjaga = {},
} = {}) {
  const store = configureStore({ reducer: { user: sl.slice.default } });
  store.dispatch(sl.slice.setUser({
    name: 'Kepala Uji', role: 'pegawai', userId, accessToken: buatToken(), daftarPersona: persona,
  }));
  const qc = new QueryClient();
  const panggilan = [];
  const klien = {
    panggilan,
    get: async (jalur, opsi) => {
      panggilan.push({ jalur, params: opsi?.params });
      const isi = await jawab(jalur, opsi?.params, panggilan.length);
      if (isi instanceof Error) throw isi;
      return isi;
    },
  };
  const lepasSesi = pasangPembersihCacheSesi({ store, queryClient: qc, saatBerakhir: akhiriSesiDashboardKepala });
  const lepasPenjaga = pasangPenjagaKinerjaGuru({
    store, queryClient: qc, jedaPeriksaMs: 0, ...penjaga,
  });
  const pengamat = [];
  const amati = (opsi) => {
    const p = new QueryObserver(qc, { ...opsi, gcTime: Infinity, retryDelay: 1 });
    p.subscribe(() => {});
    pengamat.push(p);
    return p;
  };
  const peringkat = (halaman) => opsiPeringkat({ klien, userId: USER, masukan: masukanHalaman(halaman) });
  return {
    store, qc, klien, panggilan, amati, peringkat,
    bongkar: () => { lepasSesi(); lepasPenjaga(); pengamat.forEach((p) => p.destroy()); qc.clear(); },
  };
}

const ada = (qc, halaman) => qc.getQueryData(kunciPeringkat(USER, masukanHalaman(halaman))) !== undefined;

/** Klien yang menahan jawaban sampai `lepas()` dipanggil. */
function tertahan() {
  let lepas;
  const gerbang = new Promise((r) => { lepas = r; });
  let tamat;
  const selesai = new Promise((r) => { tamat = r; });
  /** Jawaban klien yang menunggu gerbang; `selesai` terpenuhi saat jawaban lama itu benar-benar sudah dikembalikan. */
  const tahan = async (hasil) => {
    try {
      await gerbang;
      return hasil();
    } finally {
      tamat();
    }
  };
  /** Melepas jawaban lama lalu menunggu ia kembali dan semua tindak lanjutnya (notifikasi, penolakan) tuntas. */
  const lepasDanTunggu = async () => {
    lepas();
    await selesai;
    await giliran();
    await giliran();
  };
  return { gerbang, lepas, tahan, selesai, lepasDanTunggu };
}

let aktif;
beforeEach(() => { penyimpanTenggat.bersihkan(); });
afterEach(() => { aktif?.bongkar(); aktif = null; penyimpanTenggat.bersihkan(); });

describe('KRITIS 1a: akses ditolak (403) dengan cache hangat', () => {
  it('halaman 1 hangat, halaman 2 menerima 403: halaman 1 dibuang, tidak muncul lagi tanpa GET baru', async () => {
    aktif = lingkungan({
      jawab: (jalur, params) => (params?.halaman === 2 ? galatHttp(403, { kode: 'AKSES_DITOLAK' }) : barisSukses(params?.halaman ?? 1)),
    });
    const { qc, panggilan } = aktif;
    const satu = aktif.amati(aktif.peringkat(1));
    await tunggu(qc);
    assert.equal(ada(qc, 1), true);
    satu.destroy();

    const dua = aktif.amati(aktif.peringkat(2));
    await tunggu(qc);
    assert.equal(infoGalatKinerja(dua.getCurrentResult()).tanpaAkses, true);
    assert.equal(ada(qc, 1), false, 'cache halaman 1 dibuang saat 403');

    // Buka lagi Peringkat (halaman 1) sebelum daftar persona menyegarkan: harus GET baru, bukan hasil hangat.
    const sebelum = panggilan.length;
    const ulang = aktif.amati(aktif.peringkat(1));
    assert.equal(ulang.getCurrentResult().data, undefined, 'tidak ada hasil hangat');
    await tunggu(qc);
    assert.equal(panggilan.length, sebelum + 1);
  });

  it('403 pada kueri yang sudah punya hasil: data dikosongkan dan tidak kembali setelah galat lain', async () => {
    let n = 0;
    aktif = lingkungan({
      jawab: () => {
        n += 1;
        if (n === 1) return barisSukses(1);
        if (n === 2) return galatHttp(403, { kode: 'AKSES_DITOLAK' });
        return galatHttp(503, { kode: 'LAYANAN_SEMENTARA' });
      },
    });
    const p = aktif.amati(aktif.peringkat(1));
    await tunggu(aktif.qc);
    assert.ok(p.getCurrentResult().data);
    await p.refetch();
    await tunggu(aktif.qc);
    assert.equal(infoGalatKinerja(p.getCurrentResult()).jenis, 'akses_ditolak');
    assert.equal(p.getCurrentResult().data, undefined);
    await p.refetch();
    await tunggu(aktif.qc);
    assert.equal(infoGalatKinerja(p.getCurrentResult()).jenis, 'layanan_sementara');
    assert.equal(p.getCurrentResult().data, undefined, 'galat kedua tidak mengembalikan data lama');
  });

  it('403 menyegarkan konteks akun (kueri konteks diinvalidasi dan diambil ulang)', async () => {
    aktif = lingkungan({ jawab: () => galatHttp(403, { kode: 'AKSES_DITOLAK' }) });
    let konteks = 0;
    aktif.amati({
      queryKey: ['konteks', USER, '/api/v1/konteks'],
      queryFn: async () => { konteks += 1; return { persona: [KEPALA] }; },
      staleTime: 60_000,
    });
    await tunggu(aktif.qc);
    assert.equal(konteks, 1);
    aktif.amati(aktif.peringkat(1));
    await tunggu(aktif.qc);
    assert.equal(konteks, 2, 'konteks diambil ulang sesudah 403');
  });

  it('403 tidak membuat pengamat aktif mengulang permintaan tanpa henti', async () => {
    aktif = lingkungan({ jawab: () => galatHttp(403, { kode: 'AKSES_DITOLAK' }) });
    aktif.amati(aktif.peringkat(1));
    await tunggu(aktif.qc);
    await tenang(aktif.qc, 30);
    assert.equal(aktif.panggilan.length, 1);
  });

  it('kunci keluarga lain (dashboard kepala DK-A) tidak ikut dibuang', async () => {
    aktif = lingkungan({ jawab: (jalur) => (jalur === JALUR_KINERJA.peringkat ? galatHttp(403) : { data: { data: {}, meta: {} } }) });
    aktif.qc.setQueryData(['kepala-sekolah', USER, 'ringkasan'], { data: { ok: 1 } });
    aktif.amati(aktif.peringkat(1));
    await tunggu(aktif.qc);
    assert.deepEqual(aktif.qc.getQueryData(['kepala-sekolah', USER, 'ringkasan']), { data: { ok: 1 } });
  });
});

describe('KRITIS 1b: persona kepala hilang pada id dan token yang sama (setDaftarPersona)', () => {
  it('pencabutan membuang keluarga Kinerja Guru; persona kembali tidak memakai hasil lama', async () => {
    aktif = lingkungan();
    const { qc, store, panggilan } = aktif;
    const a = aktif.amati(aktif.peringkat(1));
    const b = aktif.amati(opsiPerangkatAjar({ klien: aktif.klien, userId: USER }));
    await tunggu(qc);
    assert.equal(qc.getQueryCache().findAll({ queryKey: kunciKinerjaGuru(USER) }).length, 2);
    a.destroy();
    b.destroy();
    const token = store.getState().user.accessToken;

    store.dispatch(sl.slice.setDaftarPersona([GURU]));
    assert.equal(store.getState().user.userId, USER, 'id sama');
    assert.equal(store.getState().user.accessToken, token, 'token sama');
    assert.equal(canAccessPortal(store.getState().user, 'kepala-sekolah'), false);
    assert.equal(qc.getQueryCache().findAll({ queryKey: kunciKinerjaGuru(USER) }).length, 0, 'peringkat dan nama guru dibuang');

    store.dispatch(sl.slice.setDaftarPersona([KEPALA, GURU]));
    const sebelum = panggilan.length;
    const ulang = aktif.amati(aktif.peringkat(1));
    assert.equal(ulang.getCurrentResult().data, undefined, 'tidak memakai hasil lama');
    await tunggu(qc);
    assert.equal(panggilan.length, sebelum + 1, 'GET baru dalam konteks akses baru');
  });

  it('perubahan persona yang tidak menyentuh kepala sekolah tidak membuang cache', async () => {
    aktif = lingkungan({ persona: [KEPALA] });
    const a = aktif.amati(aktif.peringkat(1));
    await tunggu(aktif.qc);
    a.destroy();
    aktif.store.dispatch(sl.slice.setDaftarPersona([KEPALA, { kode: 'presensi_pegawai', label: 'Presensi' }]));
    assert.equal(ada(aktif.qc, 1), true);
  });

  it('pembaruan token pada akun yang sama dan persona yang sama tidak membuang cache', async () => {
    aktif = lingkungan();
    const a = aktif.amati(aktif.peringkat(1));
    await tunggu(aktif.qc);
    a.destroy();
    aktif.store.dispatch(sl.slice.setUser({
      name: 'Kepala Uji', role: 'pegawai', userId: USER, accessToken: buatToken(), daftarPersona: [KEPALA],
    }));
    assert.equal(ada(aktif.qc, 1), true);
  });

  it('pembersihan logout dan ganti akun tetap berlaku', async () => {
    aktif = lingkungan();
    const a = aktif.amati(aktif.peringkat(1));
    await tunggu(aktif.qc);
    a.destroy();
    aktif.store.dispatch(sl.slice.clearUser());
    assert.equal(aktif.qc.getQueryCache().getAll().length, 0);

    aktif.store.dispatch(sl.slice.setUser({ name: 'A', role: 'pegawai', userId: USER, accessToken: buatToken(), daftarPersona: [KEPALA] }));
    const b = aktif.amati(aktif.peringkat(1));
    await tunggu(aktif.qc);
    b.destroy();
    aktif.store.dispatch(sl.slice.setUser({ name: 'B', role: 'pegawai', userId: 99, accessToken: buatToken(), daftarPersona: [KEPALA] }));
    assert.equal(aktif.qc.getQueryCache().getAll().length, 0, 'ganti akun');
  });
});

describe('KRITIS 1c: pindah dari portal kepala', () => {
  it('bersihkanKinerjaGuru membuang keluarga Kinerja Guru dan tidak menyentuh DK-A', async () => {
    aktif = lingkungan();
    aktif.qc.setQueryData(['kepala-sekolah', USER, 'ringkasan'], { data: { ok: 1 } });
    const a = aktif.amati(aktif.peringkat(1));
    await tunggu(aktif.qc);
    a.destroy();
    assert.equal(ada(aktif.qc, 1), true);
    bersihkanKinerjaGuru(aktif.qc);
    assert.equal(ada(aktif.qc, 1), false);
    assert.deepEqual(aktif.qc.getQueryData(['kepala-sekolah', USER, 'ringkasan']), { data: { ok: 1 } });
  });

  it('pemilih portal di ProfileMenu memanggil pembersihan SEBELUM berpindah halaman', () => {
    const isi = readFileSync(join(fileURLToPath(new URL('../..', import.meta.url)), 'layouts/full/vertical/header/ProfileMenu.jsx'), 'utf8');
    const awal = isi.indexOf('const handleSwitchPortal');
    const blok = isi.slice(awal, isi.indexOf('};', awal));
    assert.match(blok, /bersihkanKinerjaGuru\(queryClient, \{ userId: user\?\.userId \?\? undefined \}\)/);
    assert.ok(blok.indexOf('bersihkanKinerjaGuru') < blok.indexOf('navigate(path)'));
  });

  it('penjaga terpasang pada penyimpan dan cache aplikasi (index.jsx)', () => {
    const isi = readFileSync(join(fileURLToPath(new URL('../..', import.meta.url)), 'index.jsx'), 'utf8');
    assert.match(isi, /pasangPembersihCacheSesi\(\{ store, queryClient, saatBerakhir: akhiriSesiDashboardKepala \}\)/);
    assert.match(isi, /pasangPenjagaKinerjaGuru\(\{[\s\S]*store,[\s\S]*queryClient,[\s\S]*targetPenyimpanan: window,[\s\S]*saatSesiBerakhir: \(\) => store\.dispatch\(clearUser\(\)\)/);
  });
});

describe('KRITIS 1d: respons lama yang tiba terlambat tidak menulis ulang cache', () => {
  it('persona dicabut selagi permintaan terbang: jawaban sukses terlambat dibuang', async () => {
    const t = tertahan();
    aktif = lingkungan({ jawab: () => t.tahan(() => barisSukses(1)) });
    const p = aktif.amati(aktif.peringkat(1));
    await sampai(() => aktif.panggilan.length === 1, 'permintaan terkirim');
    aktif.store.dispatch(sl.slice.setDaftarPersona([GURU]));
    await t.lepasDanTunggu();
    assert.equal(ada(aktif.qc, 1), false, 'cache tidak ditulis ulang');
    assert.equal(p.getCurrentResult().data, undefined, 'pengamat tidak menerima data lama');
  });

  it('kueri lain menerima 403 selagi permintaan terbang: jawaban terlambat dibuang', async () => {
    const t = tertahan();
    aktif = lingkungan({
      jawab: async (jalur, params) => {
        if (params?.halaman === 3) return t.tahan(() => barisSukses(3));
        return galatHttp(403, { kode: 'AKSES_DITOLAK' });
      },
    });
    const tiga = aktif.amati(aktif.peringkat(3));
    await sampai(() => aktif.panggilan.length === 1, 'permintaan halaman 3 terkirim');
    aktif.amati(aktif.peringkat(2));
    await sampai(
      () => aktif.qc.getQueryState(kunciPeringkat(USER, masukanHalaman(2)))?.status === 'error',
      'halaman 2 menerima 403',
    );
    await t.lepasDanTunggu();
    assert.equal(ada(aktif.qc, 3), false);
    assert.equal(tiga.getCurrentResult().data, undefined);
  });

  it('logout selagi permintaan terbang: jawaban terlambat dibuang', async () => {
    const t = tertahan();
    aktif = lingkungan({ jawab: () => t.tahan(() => barisSukses(1)) });
    const p = aktif.amati(aktif.peringkat(1));
    await sampai(() => aktif.panggilan.length === 1, 'permintaan terkirim');
    aktif.store.dispatch(sl.slice.clearUser());
    await t.lepasDanTunggu();
    assert.equal(ada(aktif.qc, 1), false);
    assert.equal(p.getCurrentResult().data, undefined);
  });

  it('pindah portal selagi permintaan terbang: jawaban terlambat dibuang', async () => {
    const t = tertahan();
    aktif = lingkungan({ jawab: () => t.tahan(() => barisSukses(1)) });
    aktif.amati(aktif.peringkat(1));
    await sampai(() => aktif.panggilan.length === 1, 'permintaan terkirim');
    bersihkanKinerjaGuru(aktif.qc);
    await t.lepasDanTunggu();
    assert.equal(ada(aktif.qc, 1), false);
  });

  it('klien menolak jawaban yang tiba sesudah konteks berubah (generasi atau sesi), tanpa bergantung pada cache', async () => {
    for (const ubahKonteks of [() => naikkanGenerasiKonteks(), () => akhiriSesiDashboardKepala()]) {
      const t = tertahan();
      let mulai;
      const sudahMulai = new Promise((r) => { mulai = r; });
      const klien = { get: () => { mulai(); return t.tahan(() => barisSukses(1)); } };
      const janji = ambilPeringkat(klien, {});
      await sudahMulai;
      ubahKonteks();
      t.lepas();
      await assert.rejects(janji, (g) => g.info.jenis === 'konteks_berubah' && g.info.dataLamaAman === false);
    }
  });

  it('jawaban yang tiba dalam konteks yang sama diterima', async () => {
    const klien = { get: async () => barisSukses(1) };
    const hasil = await ambilPeringkat(klien, {});
    assert.equal(hasil.data.length, 1);
  });

  it('galat terlambat dari konteks lama tidak memasang tenggat 429', async () => {
    const t = tertahan();
    aktif = lingkungan({ jawab: () => t.tahan(() => galatHttp(429, { kode: 'BATAS_LAJU_DASHBOARD' }, { 'retry-after': '90' })) });
    aktif.amati(aktif.peringkat(1));
    await sampai(() => aktif.panggilan.length === 1, 'permintaan terkirim');
    bersihkanKinerjaGuru(aktif.qc);
    await t.lepasDanTunggu();
    assert.equal(penyimpanTenggat.sisaDetik('kinerja-peringkat'), 0);
  });
});

describe('Gagal tertutup sesudah AUDIT_GAGAL', () => {
  it('urutan 1: sukses, AUDIT_GAGAL, lalu galat berkode lain pada kunci yang sama: data lama tidak kembali', async () => {
    let n = 0;
    aktif = lingkungan({
      jawab: () => {
        n += 1;
        if (n === 1) return barisSukses(1);
        if (n === 2) return galatHttp(503, { kode: 'AUDIT_GAGAL' });
        if (n === 3) return galatHttp(503, { kode: 'LAYANAN_SEMENTARA' });
        if (n === 4) return galatHttp(500);
        return barisSukses(1);
      },
    });
    const p = aktif.amati(aktif.peringkat(1));
    await tunggu(aktif.qc);
    assert.ok(p.getCurrentResult().data);

    await p.refetch();
    await tunggu(aktif.qc);
    assert.equal(infoGalatKinerja(p.getCurrentResult()).jenis, 'audit_gagal');
    assert.equal(p.getCurrentResult().data, undefined, 'data lama tidak tampil pada galat pertama');

    await p.refetch();
    await tunggu(aktif.qc);
    assert.equal(infoGalatKinerja(p.getCurrentResult()).jenis, 'layanan_sementara');
    assert.equal(p.getCurrentResult().data, undefined, 'data lama tidak kembali pada galat kedua');

    await p.refetch();
    await tunggu(aktif.qc);
    assert.equal(p.getCurrentResult().data, undefined, 'galat ketiga pun tidak mengembalikan data lama');

    await p.refetch();
    await tunggu(aktif.qc);
    assert.ok(p.getCurrentResult().data, 'sukses baru yang lolos audit menampilkan data lagi');
    assert.equal(p.getCurrentResult().isError, false);
  });

  it('urutan 2: halaman 2 AUDIT_GAGAL, lalu kembali ke halaman 1 lewat cache hangat: tidak tampil, GET baru', async () => {
    aktif = lingkungan({
      jawab: (jalur, params) => (params?.halaman === 2 ? galatHttp(503, { kode: 'AUDIT_GAGAL' }) : barisSukses(params?.halaman ?? 1)),
    });
    const { qc, panggilan } = aktif;
    const satu = aktif.amati(aktif.peringkat(1));
    await tunggu(qc);
    assert.equal(ada(qc, 1), true);
    satu.destroy();

    const dua = aktif.amati(aktif.peringkat(2));
    await tunggu(qc);
    assert.equal(infoGalatKinerja(dua.getCurrentResult()).jenis, 'audit_gagal');
    assert.equal(ada(qc, 1), false, 'halaman 1 yang hangat dikosongkan');

    const sebelum = panggilan.length;
    dua.setOptions({ ...aktif.peringkat(1), gcTime: Infinity });
    assert.equal(dua.getCurrentResult().data, undefined, 'tidak ada hasil hangat untuk halaman 1');
    await tunggu(qc);
    assert.equal(panggilan.length, sebelum + 1, 'halaman 1 dimuat ulang dari server');
  });

  it('urutan 2b: sukses baru sesudah audit gagal ditampilkan, termasuk bila filter berubah', async () => {
    let audit = true;
    aktif = lingkungan({
      jawab: (jalur, params) => {
        if (params?.halaman === 2 && audit) return galatHttp(503, { kode: 'AUDIT_GAGAL' });
        return barisSukses(params?.halaman ?? 1);
      },
    });
    const p = aktif.amati(aktif.peringkat(2));
    await tunggu(aktif.qc);
    assert.equal(infoGalatKinerja(p.getCurrentResult()).jenis, 'audit_gagal');
    audit = false;
    p.setOptions({ ...aktif.amati(aktif.peringkat(1)).options });
    await tunggu(aktif.qc);
    assert.ok(ada(aktif.qc, 1));
  });

  it('hanya hasil peringkat yang dikosongkan: Perangkat Ajar dan Kepatuhan tidak terdampak', async () => {
    aktif = lingkungan({
      jawab: (jalur, params) => {
        if (jalur === JALUR_KINERJA.peringkat) return params?.halaman === 2 ? galatHttp(503, { kode: 'AUDIT_GAGAL' }) : barisSukses(1);
        if (jalur === JALUR_KINERJA.kepatuhan) return { data: { data: [], meta: { status: 'libur' } } };
        return { data: { data: { ringkasan: { total: 1 } }, meta: {} } };
      },
    });
    const kep = aktif.amati(opsiKepatuhan({ klien: aktif.klien, userId: USER, tanggal: '2026-12-10' }));
    const per = aktif.amati(opsiPerangkatAjar({ klien: aktif.klien, userId: USER }));
    aktif.amati(aktif.peringkat(1));
    await tunggu(aktif.qc);
    aktif.amati(aktif.peringkat(2));
    await tunggu(aktif.qc);
    assert.ok(kep.getCurrentResult().data);
    assert.ok(per.getCurrentResult().data);
    assert.ok(aktif.qc.getQueryData(kunciPerangkatAjar(USER)));
  });

  it('staleTime dipertahankan untuk perpindahan tab normal: kembali ke tab tanpa galat memakai cache tanpa GET', async () => {
    aktif = lingkungan();
    const a = aktif.amati(aktif.peringkat(1));
    await tunggu(aktif.qc);
    a.destroy();
    const sebelum = aktif.panggilan.length;
    const b = aktif.amati(aktif.peringkat(1));
    assert.ok(b.getCurrentResult().data, 'hasil segar langsung tersedia');
    await tunggu(aktif.qc);
    assert.equal(aktif.panggilan.length, sebelum, 'tanpa GET tambahan');
  });

  it('galat sementara biasa (bukan audit) tetap mempertahankan hasil tersimpan untuk pernyataan "pembaruan gagal"', async () => {
    let n = 0;
    aktif = lingkungan({ jawab: () => { n += 1; return n === 1 ? barisSukses(1) : galatHttp(503, { kode: 'LAYANAN_SEMENTARA' }); } });
    const p = aktif.amati(aktif.peringkat(1));
    await tunggu(aktif.qc);
    await p.refetch();
    await tunggu(aktif.qc);
    assert.equal(infoGalatKinerja(p.getCurrentResult()).jenis, 'layanan_sementara');
    assert.ok(p.getCurrentResult().data, 'galat sementara pertama tidak membuang hasil');
  });

  it('kosongkanHasilPeringkat tidak menyentuh keluarga lain', async () => {
    aktif = lingkungan({ jawab: (jalur) => (jalur === JALUR_KINERJA.peringkat ? barisSukses(1) : { data: { data: { ringkasan: { total: 1 } }, meta: {} } }) });
    const a = aktif.amati(aktif.peringkat(1));
    const b = aktif.amati(opsiPerangkatAjar({ klien: aktif.klien, userId: USER }));
    await tunggu(aktif.qc);
    a.destroy();
    b.destroy();
    kosongkanHasilPeringkat(aktif.qc);
    assert.equal(ada(aktif.qc, 1), false);
    assert.ok(aktif.qc.getQueryData(kunciPerangkatAjar(USER)));
  });
});

describe('Matriks akses: hanya persona kepala sekolah', () => {
  const pegawai = (...kode) => ({ role: 'pegawai', accessToken: 'x', daftarPersona: kode.map((k) => ({ kode: k })) });
  const KASUS = [
    ['kepala sekolah', pegawai('kepala_sekolah'), true],
    ['kepala sekolah merangkap guru dan presensi', pegawai('kepala_sekolah', 'guru_mapel', 'presensi_pegawai'), true],
    ['guru mapel', pegawai('guru_mapel'), false],
    ['waka kurikulum', pegawai('waka_kurikulum'), false],
    ['waka merangkap guru', pegawai('waka_kurikulum', 'guru_mapel'), false],
    ['kepala jurusan', pegawai('kepala_jurusan'), false],
    ['guru BK', pegawai('guru_bk'), false],
    ['admin sekolah', { role: 'admin sekolah', accessToken: 'x', daftarPersona: null }, false],
    ['admin sekolah dengan daftar persona kepala (tidak sah)', { role: 'admin sekolah', accessToken: 'x', daftarPersona: [{ kode: 'kepala_sekolah' }] }, false],
    ['super admin', { role: 'super admin', accessToken: 'x', daftarPersona: null }, false],
    ['guru mandiri', { role: 'guru mandiri', accessToken: 'x', daftarPersona: [{ kode: 'kepala_sekolah' }] }, false],
    ['kepala tanpa token (sudah keluar)', { role: 'pegawai', accessToken: null, daftarPersona: [{ kode: 'kepala_sekolah' }] }, false],
    ['tanpa pengguna', null, false],
  ];

  KASUS.forEach(([nama, user, diharapkan]) => {
    it(`${nama}: ${diharapkan ? 'boleh' : 'tidak boleh'} masuk portal kepala sekolah`, () => {
      assert.equal(canAccessPortal(user, 'kepala-sekolah') && Boolean(user?.accessToken), diharapkan);
      assert.equal(adalahKepalaAktif(user), diharapkan);
      assert.equal(getUserPortals(user).some((p) => p.key === 'kepala-sekolah') && Boolean(user?.accessToken), diharapkan);
    });
  });

  it('rute kinerja-guru dijaga requirePortal kepala-sekolah yang membaca registri yang sama', () => {
    const akar = fileURLToPath(new URL('../..', import.meta.url));
    const router = readFileSync(join(akar, 'routes/Router.jsx'), 'utf8');
    const mulai = router.indexOf("path: 'dashboard/kepala-sekolah'");
    const blok = router.slice(mulai, router.indexOf("path: 'dashboard/presensi-pegawai'"));
    assert.match(blok, /requirePortal="kepala-sekolah"/);
    assert.match(blok, /path: 'kinerja-guru'/);
    const penjaga = readFileSync(join(akar, 'components/protected-route/ProtectedRoutes.jsx'), 'utf8');
    assert.match(penjaga, /canAccessPortal\(user, requirePortal\)/);
  });
});

// ---------------------------------------------------------------------------------------------
// Pembersihan terpilih dibatasi pada id pemilik konteks (kunci posisi kedua)
// ---------------------------------------------------------------------------------------------

const LAIN = 8;
const kunciLain = (halaman) => kunciPeringkat(LAIN, masukanHalaman(halaman));

describe('pembersihan terpilih hanya untuk id pemilik konteks', () => {
  it('403 untuk id aktif tidak membuang DK-B id lain, dan hanya konteks id aktif yang disegarkan', async () => {
    aktif = lingkungan({ jawab: () => galatHttp(403, { kode: 'AKSES_DITOLAK' }) });
    const { qc } = aktif;
    qc.setQueryData(kunciLain(1), { data: [{ guru: { nama: 'Milik id lain' } }], meta: {} });
    qc.setQueryData(kunciPerangkatAjar(LAIN), { data: { ringkasan: {} }, meta: {} });
    const hitung = { 7: 0, 8: 0 };
    [7, 8].forEach((id) => aktif.amati({
      queryKey: ['konteks', id, '/api/v1/konteks'],
      queryFn: async () => { hitung[id] += 1; return { persona: [KEPALA] }; },
      staleTime: 60_000,
    }));
    await tunggu(qc);
    assert.deepEqual(hitung, { 7: 1, 8: 1 });
    aktif.amati(aktif.peringkat(1));
    await tunggu(qc);
    assert.deepEqual(hitung, { 7: 2, 8: 1 }, 'konteks id aktif disegarkan, id lain tidak');
    assert.ok(qc.getQueryData(kunciLain(1)), 'peringkat id lain tetap');
    assert.ok(qc.getQueryData(kunciPerangkatAjar(LAIN)), 'Perangkat Ajar id lain tetap');
  });

  it('persona berubah pada id aktif tidak membuang DK-B id lain', async () => {
    aktif = lingkungan();
    aktif.qc.setQueryData(kunciLain(1), { data: [{ guru: { nama: 'Milik id lain' } }], meta: {} });
    const a = aktif.amati(aktif.peringkat(1));
    await tunggu(aktif.qc);
    a.destroy();
    aktif.store.dispatch(sl.slice.setDaftarPersona([GURU]));
    assert.equal(ada(aktif.qc, 1), false, 'id aktif dibuang');
    assert.ok(aktif.qc.getQueryData(kunciLain(1)), 'id lain tetap');
  });

  it('audit gagal untuk id aktif tidak membuang halaman peringkat id lain', async () => {
    aktif = lingkungan({ jawab: (jalur, params) => (params?.halaman === 2 ? galatHttp(503, { kode: 'AUDIT_GAGAL' }) : barisSukses(1)) });
    aktif.qc.setQueryData(kunciLain(1), { data: [{ guru: { nama: 'Milik id lain' } }], meta: {} });
    aktif.amati(aktif.peringkat(2));
    await tunggu(aktif.qc);
    assert.ok(aktif.qc.getQueryData(kunciLain(1)));
  });

  it('bersihkanKinerjaGuru dan kosongkanHasilPeringkat menghormati userId; tanpa userId berlaku untuk semua id', async () => {
    aktif = lingkungan();
    const { qc } = aktif;
    const isi = () => {
      qc.setQueryData(kunciPeringkat(USER, masukanHalaman(1)), { data: [], meta: {} });
      qc.setQueryData(kunciLain(1), { data: [], meta: {} });
    };
    isi();
    kosongkanHasilPeringkat(qc, { userId: USER });
    assert.equal(qc.getQueryData(kunciPeringkat(USER, masukanHalaman(1))), undefined);
    assert.ok(qc.getQueryData(kunciLain(1)));
    isi();
    bersihkanKinerjaGuru(qc, { userId: LAIN });
    assert.ok(qc.getQueryData(kunciPeringkat(USER, masukanHalaman(1))));
    assert.equal(qc.getQueryData(kunciLain(1)), undefined);
    isi();
    bersihkanKinerjaGuru(qc);
    assert.equal(qc.getQueryCache().findAll({ queryKey: ['kepala-sekolah'] }).length, 0);
  });

  it('pergantian sesi tetap mengosongkan seluruh klien (cacheSesi)', async () => {
    aktif = lingkungan();
    aktif.qc.setQueryData(kunciLain(1), { data: [], meta: {} });
    aktif.store.dispatch(sl.slice.clearUser());
    assert.equal(aktif.qc.getQueryCache().getAll().length, 0);
  });
});

// ---------------------------------------------------------------------------------------------
// Sesi berubah di tab lain (peristiwa storage) dan kedaluwarsa pasif
// ---------------------------------------------------------------------------------------------

/** Target peristiwa tiruan pengganti window: mencatat pendengar dan memancarkan peristiwa storage. */
function targetTiruan() {
  const pendengar = new Set();
  return {
    addEventListener: (jenis, fn) => { if (jenis === 'storage') pendengar.add(fn); },
    removeEventListener: (jenis, fn) => { if (jenis === 'storage') pendengar.delete(fn); },
    pancarkan: (peristiwa) => [...pendengar].forEach((fn) => fn(peristiwa)),
    jumlah: () => pendengar.size,
  };
}
/** Nilai `persist:root` seperti yang ditulis penyimpan sesi: tiap irisan berupa teks JSON di dalam JSON. */
const nilaiPersist = (store) => JSON.stringify({ user: JSON.stringify(store.getState().user), customizer: '{}', _persist: '{"version":-1,"rehydrated":true}' });

describe('sesi berubah di tab lain (peristiwa storage), dua store', () => {
  /** Tab A (dipantau) dan tab B (tempat akun berubah), masing-masing store Redux nyata. */
  function duaTab() {
    const target = targetTiruan();
    let berakhir = 0;
    const tabA = lingkungan({ penjaga: { targetPenyimpanan: target, saatSesiBerakhir: () => { berakhir += 1; aktifA.store.dispatch(sl.slice.clearUser()); } } });
    const aktifA = tabA;
    const tabB = configureStore({ reducer: { user: sl.slice.default } });
    return { target, tabA, tabB, berakhir: () => berakhir };
  }
  let dua;
  afterEach(() => { dua?.tabA.bongkar(); dua = null; aktif = null; });

  async function hangatkan(tab) {
    const a = tab.amati(tab.peringkat(1));
    await tunggu(tab.qc);
    a.destroy();
    assert.equal(ada(tab.qc, 1), true);
  }

  it('login akun lain di tab B: tab A membuang peringkat, mengakhiri sesinya, dan tidak membuat GET baru', async () => {
    dua = duaTab();
    await hangatkan(dua.tabA);
    const sebelum = dua.tabA.panggilan.length;
    dua.tabB.dispatch(sl.slice.setUser({ name: 'Akun B', role: 'pegawai', userId: 99, accessToken: buatToken(), daftarPersona: [KEPALA] }));
    dua.target.pancarkan({ key: 'persist:root', newValue: nilaiPersist(dua.tabB), oldValue: null });
    assert.equal(ada(dua.tabA.qc, 1), false, 'hasil dibuang dari cache');
    assert.equal(dua.berakhir(), 1);
    assert.equal(dua.tabA.store.getState().user.accessToken, null, 'sesi tab A berakhir lewat jalur yang sudah ada');
    assert.equal(dua.tabA.qc.getQueryCache().getAll().length, 0);
    await tunggu(dua.tabA.qc);
    assert.equal(dua.tabA.panggilan.length, sebelum, 'tanpa GET baru');
  });

  it('observer aktif di tab A kehilangan hasilnya dan tidak menerima respons yang masih berjalan', async () => {
    const t = tertahan();
    const target = targetTiruan();
    aktif = lingkungan({ jawab: () => t.tahan(() => barisSukses(1)), penjaga: { targetPenyimpanan: target, saatSesiBerakhir: () => {} } });
    const p = aktif.amati(aktif.peringkat(1));
    await sampai(() => aktif.panggilan.length === 1, 'permintaan terkirim');
    target.pancarkan({ key: 'persist:root', newValue: null });
    await t.lepasDanTunggu();
    assert.equal(p.getCurrentResult().data, undefined);
    assert.equal(ada(aktif.qc, 1), false);
  });

  it('keluar di tab B (user kosong), kunci dihapus (newValue null), dan storage.clear (key null): sesi tab A berakhir', async () => {
    for (const peristiwa of [
      () => { const b = configureStore({ reducer: { user: sl.slice.default } }); return { key: 'persist:root', newValue: nilaiPersist(b) }; },
      () => ({ key: 'persist:root', newValue: null }),
      () => ({ key: null, newValue: null }),
      () => ({ key: 'persist:root', newValue: '{bukan json' }),
    ]) {
      dua = duaTab();
      await hangatkan(dua.tabA);
      dua.target.pancarkan(peristiwa());
      assert.equal(dua.berakhir(), 1);
      assert.equal(ada(dua.tabA.qc, 1), false);
      dua.tabA.bongkar();
      dua = null;
    }
  });

  it('akun sama dan token sama (irisan lain berubah): tidak ada pembersihan', async () => {
    dua = duaTab();
    await hangatkan(dua.tabA);
    dua.target.pancarkan({ key: 'persist:root', newValue: nilaiPersist(dua.tabA.store) });
    assert.equal(ada(dua.tabA.qc, 1), true);
    assert.equal(dua.berakhir(), 0);
  });

  it('akun sama tetapi token baru: hasil dibuang tanpa mengakhiri sesi', async () => {
    dua = duaTab();
    await hangatkan(dua.tabA);
    const baru = configureStore({ reducer: { user: sl.slice.default } });
    baru.dispatch(sl.slice.setUser({ name: 'Kepala Uji', role: 'pegawai', userId: USER, accessToken: `${buatToken()}baru`, daftarPersona: [KEPALA] }));
    dua.target.pancarkan({ key: 'persist:root', newValue: nilaiPersist(baru) });
    assert.equal(ada(dua.tabA.qc, 1), false);
    assert.equal(dua.berakhir(), 0);
    assert.ok(dua.tabA.store.getState().user.accessToken);
  });

  it('kunci lain diabaikan; pendengar dilepas bersama penjaga', async () => {
    dua = duaTab();
    await hangatkan(dua.tabA);
    dua.target.pancarkan({ key: 'persist:lain', newValue: null });
    dua.target.pancarkan({ key: 'tema', newValue: null });
    assert.equal(ada(dua.tabA.qc, 1), true);
    assert.equal(dua.target.jumlah(), 1);
    dua.tabA.bongkar();
    assert.equal(dua.target.jumlah(), 0);
    dua = null;
  });

  it('tab non-kepala tidak terpengaruh peristiwa storage', async () => {
    const target = targetTiruan();
    let berakhir = 0;
    aktif = lingkungan({ persona: [GURU], penjaga: { targetPenyimpanan: target, saatSesiBerakhir: () => { berakhir += 1; } } });
    target.pancarkan({ key: 'persist:root', newValue: null });
    assert.equal(berakhir, 0);
  });

  it('bacaSesiDariPenyimpanan: bentuk persist nyata dan masukan rusak', () => {
    assert.deepEqual(bacaSesiDariPenyimpanan(JSON.stringify({ user: JSON.stringify({ userId: 7, accessToken: 'x' }) })), { userId: 7, accessToken: 'x' });
    assert.deepEqual(bacaSesiDariPenyimpanan(JSON.stringify({ user: { userId: 7, accessToken: 'x' } })), { userId: 7, accessToken: 'x' });
    [null, undefined, '', '{', '[]', JSON.stringify({}), JSON.stringify({ user: 'bukan-json' }), JSON.stringify({ user: '5' })].forEach((v) => {
      assert.equal(bacaSesiDariPenyimpanan(v), null, String(v));
    });
  });
});

describe('kedaluwarsa pasif: halaman dibiarkan terbuka sampai token lewat exp', () => {
  const JEDA = 30_000;
  const SATU_JAM_MS = 3600 * 1000;
  let jamAwal;

  // Jam dan setInterval palsu: waktu maju hanya lewat `tick`, tanpa tidur dan tanpa lomba dengan penjadwal sungguhan.
  // setTimeout tetap sungguhan supaya TanStack Query berjalan normal. Dipasang SEBELUM lingkungan dibuat (penjaga memasang
  // setInterval-nya saat dibuat; token memakai Date.now yang dimulai dari waktu sungguhan) dan dilepas di afterEach.
  const pasangJam = () => {
    jamAwal = Date.now();
    mock.timers.enable({ apis: ['setInterval', 'Date'], now: jamAwal });
  };
  // `setTime` hanya memajukan Date; interval baru berjalan pada `tick` berikutnya (dan menyusul tik yang terlewat).
  const majuJam = (ms) => {
    mock.timers.setTime(Date.now() + ms);
  };
  afterEach(() => { mock.timers.reset(); });

  it('token kedaluwarsa: hasil dibuang, sesi berakhir lewat jalur yang sudah ada, tanpa GET baru', async () => {
    pasangJam();
    aktif = lingkungan({ penjaga: { jedaPeriksaMs: JEDA, saatSesiBerakhir: () => aktif.store.dispatch(sl.slice.clearUser()) } });
    const a = aktif.amati(aktif.peringkat(1));
    await tunggu(aktif.qc);
    assert.ok(a.getCurrentResult().data);
    const sebelum = aktif.panggilan.length;
    // Token berlaku 1 jam. Sebelum lewat exp, satu tik pemeriksaan tidak melakukan apa-apa.
    mock.timers.tick(JEDA);
    assert.ok(aktif.store.getState().user.accessToken, 'belum kedaluwarsa: sesi utuh');
    majuJam(3 * SATU_JAM_MS);
    mock.timers.tick(JEDA);
    assert.equal(aktif.store.getState().user.accessToken, null, 'sesi berakhir tanpa menunggu permintaan berikutnya');
    assert.equal(aktif.qc.getQueryCache().getAll().length, 0, 'cache kosong');
    // Perubahan state Redux membuat komponen dirender ulang dengan id kosong: kueri tidak aktif, tidak ada hasil, tidak ada GET.
    a.setOptions({ ...opsiPeringkat({ klien: aktif.klien, userId: aktif.store.getState().user.userId, masukan: masukanHalaman(1) }), gcTime: Infinity });
    assert.equal(a.getCurrentResult().data, undefined, 'tampilan dikosongkan');
    await tunggu(aktif.qc);
    assert.equal(aktif.panggilan.length, sebelum);
  });

  it('token masih berlaku: tidak ada pembersihan', async () => {
    let berakhir = 0;
    pasangJam();
    aktif = lingkungan({ penjaga: { jedaPeriksaMs: JEDA, saatSesiBerakhir: () => { berakhir += 1; } } });
    const a = aktif.amati(aktif.peringkat(1));
    await tunggu(aktif.qc);
    // Tiga tik pemeriksaan dalam rentang berlaku token (30 menit dari 1 jam).
    mock.timers.tick(JEDA * 3);
    assert.equal(berakhir, 0);
    assert.ok(a.getCurrentResult().data);
  });

  it('akun non-kepala: perilaku kedaluwarsa tidak diubah penjaga ini', () => {
    let berakhir = 0;
    pasangJam();
    aktif = lingkungan({ persona: [GURU], penjaga: { jedaPeriksaMs: JEDA, saatSesiBerakhir: () => { berakhir += 1; } } });
    majuJam(3 * SATU_JAM_MS);
    mock.timers.tick(JEDA * 3);
    assert.equal(berakhir, 0);
  });

  it('jeda 0 mematikan pewaktu', () => {
    let berakhir = 0;
    pasangJam();
    aktif = lingkungan({ penjaga: { jedaPeriksaMs: 0, saatSesiBerakhir: () => { berakhir += 1; } } });
    majuJam(3 * SATU_JAM_MS);
    mock.timers.tick(JEDA * 3);
    assert.equal(berakhir, 0);
  });

  it('pewaktu dilepas bersama penjaga: sesudah dilepas, token kedaluwarsa tidak memicu apa pun', () => {
    let berakhir = 0;
    pasangJam();
    aktif = lingkungan({ penjaga: { jedaPeriksaMs: JEDA, saatSesiBerakhir: () => { berakhir += 1; } } });
    // Kontrol positif: pewaktu yang sama memang berdetak dan mengakhiri sesi bila penjaga masih terpasang.
    majuJam(3 * SATU_JAM_MS);
    mock.timers.tick(JEDA);
    assert.ok(berakhir > 0, 'kontrol positif: penjaga terpasang memeriksa kedaluwarsa');
    const sebelumDilepas = berakhir;
    aktif.bongkar();
    majuJam(3 * SATU_JAM_MS);
    mock.timers.tick(JEDA * 5);
    assert.equal(berakhir, sebelumDilepas, 'sesudah dilepas, tidak ada pemeriksaan lagi');
  });
});
