// Jawaban mutasi yang tiba SESUDAH keluar atau ganti akun tidak boleh menulis cache atau menjalankan efek samping
// (SES-W butir 3). TanStack Query NYATA (QueryClient, MutationObserver), store Redux nyata dengan pembersih sesi aplikasi,
// dan opsi mutasi yang dipakai layar sebenarnya (LadProfil, FormPengaturan, PresensiHariIni).
import { Buffer } from 'node:buffer';
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient } from '@tanstack/react-query';
import { cariNama, muatModulUji, renderDangkal } from './ujiKomponen.js';

const jwt = (isi) => `x.${Buffer.from(JSON.stringify(isi)).toString('base64url')}.y`;
const akun = (userId) => ({
  name: `Guru ${userId}`, role: 'pegawai', userId, accessToken: jwt({ userId, role: 'pegawai', exp: 4102444800 }),
});
const jeda = (ms = 5) => new Promise((r) => { setTimeout(r, ms); });

let m;
before(async () => {
  m = await muatModulUji({
    lad: 'src/views/apps/guru-lad/LadProfil.jsx',
    ladApi: 'src/apps/guru-lad/api.js',
    admin: 'src/views/apps/admin-sekolah/presensi-pegawai/PengaturanPresensiPegawai.jsx',
    hariIni: 'src/views/apps/presensi-pegawai/PresensiHariIni.jsx',
    alur: 'src/apps/presensi-pegawai/alurPresensi.js',
    apiPresensi: 'src/apps/presensi-pegawai/apiPresensiPegawai.js',
    cache: 'src/utils/cacheSesi.js',
    user: 'src/store/apps/user/userSlice.js',
    rtk: '@reduxjs/toolkit',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': `export default {
        get: (...a) => globalThis.__klien.get(...a), post: (...a) => globalThis.__klien.post(...a),
        put: (...a) => globalThis.__klien.put(...a), delete: (...a) => globalThis.__klien.delete(...a),
      };`,
      'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
      'hooks/useLogout$': 'export default () => () => {};',
    },
  });
});

let store;
let qc;
let lepasPembersih;
let mutasiDibuat;

/** Satu sesi aplikasi: store dengan reducer pengguna nyata dan pembersih sesi yang dipasang index.jsx. */
beforeEach(() => {
  store = m.rtk.configureStore({ reducer: { user: m.user.default } });
  store.dispatch(m.user.setUser(akun(7)));
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  lepasPembersih = m.cache.pasangPembersihCacheSesi({ store, queryClient: qc });
  mutasiDibuat = [];
  globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
  globalThis.__klien = { get: async () => ({ data: { data: {} } }), post: async () => ({ data: { data: {} } }), put: async () => ({ data: { data: {} } }), delete: async () => ({}) };
  globalThis.__uji = {
    queryClient: qc,
    get state() { return store.getState(); },
    useQuery: () => ({ data: { profil: { nama_lengkap: 'Guru Tujuh', nip: '19800101' } }, isLoading: false, isError: false, refetch: () => {} }),
    useMutation: (opsi) => { mutasiDibuat.push(opsi); return { mutate: () => {}, isPending: false }; },
  };
});
afterEach(() => { lepasPembersih(); qc.clear(); delete globalThis.window; });

const logout = () => store.dispatch(m.user.clearUser());
/** Menjalankan opsi mutasi layar pada MutationObserver nyata dengan jawaban yang ditahan. */
function jalankan(opsi, variabel = {}) {
  let lepas;
  const tahan = new Promise((resolve, reject) => { lepas = { sukses: resolve, gagal: reject }; });
  const pengamat = new MutationObserver(qc, { ...opsi, mutationFn: () => tahan });
  const selesai = pengamat.mutate(variabel).catch(() => {});
  return { lepas, selesai };
}
const kosong = () => qc.getQueryCache().getAll().length === 0;

describe('jagaMutasiSesi (TanStack nyata)', () => {
  const buat = (sisipan = {}) => {
    const log = [];
    const opsi = m.cache.jagaMutasiSesi({
      mutationKey: ['uji'],
      onMutate: () => ({ sesiKunci: 11 }),
      onSuccess: (h, v, konteks) => { log.push(['sukses', konteks.sesiKunci, konteks.generasiSesi !== undefined]); qc.setQueryData(['profil', 7], h); },
      onError: () => log.push(['galat']),
      onSettled: () => log.push(['selesai']),
      ...sisipan,
    });
    return { opsi, log };
  };

  it('tanpa keluar: onSuccess berjalan, hasil onMutate asli tetap ada, dan generasi digabung', async () => {
    const { opsi, log } = buat();
    const a = jalankan(opsi);
    a.lepas.sukses({ nama: 'Guru Tujuh' });
    await a.selesai;
    assert.deepEqual(log, [['sukses', 11, true], ['selesai']]);
    assert.deepEqual(qc.getQueryData(['profil', 7]), { nama: 'Guru Tujuh' });
  });

  it('mutasi berjalan, keluar (clear), respons tiba: cache tetap kosong dan efek samping tidak jalan', async () => {
    const { opsi, log } = buat();
    const a = jalankan(opsi);
    await jeda();
    logout();
    assert.ok(kosong());
    a.lepas.sukses({ nama: 'Guru Tujuh' });
    await a.selesai;
    await jeda();
    assert.ok(kosong(), 'cache tetap kosong');
    assert.deepEqual(log.filter((l) => l[0] === 'sukses'), [], 'onSuccess milik sesi lama tidak berjalan');
    assert.deepEqual(log.filter((l) => l[0] === 'selesai').length, 1, 'onSettled tetap berjalan (melepas kunci kirim)');
  });

  it('akun yang sama masuk lagi sebelum jawaban tiba: jawaban sesi lama tetap diabaikan', async () => {
    const { opsi, log } = buat();
    const a = jalankan(opsi);
    await jeda();
    logout();
    store.dispatch(m.user.setUser(akun(7)));
    a.lepas.sukses({ nama: 'Guru Tujuh' });
    await a.selesai;
    assert.ok(kosong());
    assert.equal(log.filter((l) => l[0] === 'sukses').length, 0);
  });

  it('ganti akun langsung (tanpa keluar): jawaban akun lama diabaikan', async () => {
    const { opsi, log } = buat();
    const a = jalankan(opsi);
    await jeda();
    store.dispatch(m.user.setUser(akun(8)));
    a.lepas.sukses({ nama: 'Guru Tujuh' });
    await a.selesai;
    assert.ok(kosong());
    assert.equal(log.length, 1);
  });

  it('galat dari sesi lama tidak memanggil onError; sesi yang sama tetap memanggilnya', async () => {
    const lama = buat();
    const a = jalankan(lama.opsi);
    await jeda();
    logout();
    a.lepas.gagal(new Error('x'));
    await a.selesai;
    assert.equal(lama.log.filter((l) => l[0] === 'galat').length, 0);
    store.dispatch(m.user.setUser(akun(7)));
    const baru = buat();
    const b = jalankan(baru.opsi);
    b.lepas.gagal(new Error('x'));
    await b.selesai;
    assert.equal(baru.log.filter((l) => l[0] === 'galat').length, 1);
  });

  it('opsi tanpa onMutate, onSuccess, dan onError tetap valid', async () => {
    const opsi = m.cache.jagaMutasiSesi({ mutationKey: ['kosong'] });
    assert.equal(opsi.onSuccess, undefined);
    assert.equal(opsi.onError, undefined);
    const a = jalankan(opsi);
    a.lepas.sukses(1);
    await a.selesai;
  });

  it('rekamSesi: sah selama generasi sama, tidak sah sesudah sesi berakhir', () => {
    const sah = m.cache.rekamSesi();
    assert.equal(sah(), true);
    logout();
    assert.equal(sah(), false);
  });
});

describe('LadProfil: simpan profil laporan', () => {
  const pasang = () => {
    const layar = renderDangkal(m.lad.default, {});
    layar.render();
    const opsi = mutasiDibuat.at(-1);
    return { layar, opsi };
  };
  const kunciProfil = () => [...m.ladApi.kunciLad.profil, 7];
  const hasilServer = { profil: { nama_lengkap: 'Guru Tujuh Baru', nip: '19800101' }, pesan: 'ok' };

  it('kontrol positif: sesi sama, cache terisi dan pesan sukses tampil', async () => {
    const { layar, opsi } = pasang();
    const a = jalankan(opsi, { nama_lengkap: 'Guru Tujuh Baru' });
    a.lepas.sukses(hasilServer);
    await a.selesai;
    assert.deepEqual(qc.getQueryData(kunciProfil()), hasilServer);
    assert.match(JSON.stringify(layar.render()), /Profil laporan tersimpan\./);
    layar.bongkar();
  });

  it('keluar sebelum respons: profil (nama dan NIP) tidak muncul lagi di cache dan formulir tidak diisi', async () => {
    const { layar, opsi } = pasang();
    const a = jalankan(opsi, { nama_lengkap: 'Guru Tujuh Baru' });
    await jeda();
    logout();
    a.lepas.sukses(hasilServer);
    await a.selesai;
    await jeda();
    assert.ok(kosong(), 'cache kosong');
    assert.equal(qc.getQueryData(kunciProfil()), undefined);
    assert.doesNotMatch(JSON.stringify(layar.render()), /Profil laporan tersimpan\.|Guru Tujuh Baru/);
    layar.bongkar();
  });
});

describe('Pengaturan Presensi Pegawai: simpan pengaturan', () => {
  const dataAwal = { lintang: -6.2, bujur: 106.8, radius_m: 150, jam_kerja: null };
  const pasangForm = () => {
    globalThis.__uji.useQuery = () => ({ data: dataAwal, isPending: false, isError: false, refetch: () => {}, isFetching: false });
    const halaman = renderDangkal(m.admin.default, {});
    const form = cariNama(halaman.render(), 'FormPengaturan');
    mutasiDibuat.length = 0;
    const f = renderDangkal(form.type, form.props);
    f.render();
    halaman.bongkar();
    return { f, opsi: mutasiDibuat.at(-1) };
  };
  const hasilServer = { lintang: -6.3, bujur: 106.9, radius_m: 300, jam_kerja: null };
  const kunci = () => m.apiPresensi.kunciPengaturan(7);

  it('kontrol positif: pengaturan tersimpan ke cache', async () => {
    const { f, opsi } = pasangForm();
    const a = jalankan(opsi, { radius_m: 300 });
    a.lepas.sukses(hasilServer);
    await a.selesai;
    assert.deepEqual(qc.getQueryData(kunci()), hasilServer);
    f.bongkar();
  });

  it('keluar sebelum respons: pengaturan tidak ditulis ke cache dan jam kerja tidak ditandai usang', async () => {
    const { f, opsi } = pasangForm();
    const a = jalankan(opsi, { radius_m: 300 });
    await jeda();
    logout();
    a.lepas.sukses(hasilServer);
    await a.selesai;
    await jeda();
    assert.ok(kosong());
    assert.equal(qc.getQueryData(kunci()), undefined);
    f.bongkar();
  });
});

describe('Presensi Hari Ini: Masuk dan Pulang', () => {
  const hasil = { tanggal: '2026-12-12', zona: 'Asia/Jakarta', keadaan: 'SUDAH_MASUK', masuk_at: '2026-12-12T00:05:00Z' };
  const awal = { tanggal: '2026-12-12', zona: 'Asia/Jakarta', keadaan: 'BISA_MASUK', jam_masuk: '07:00:00', jam_pulang: '15:00:00', masuk_at: null, pulang_at: null, tanda: [] };

  const pasang = (jawab) => {
    globalThis.__uji.useQuery = () => ({ data: awal, isPending: false, isError: false, refetch: () => {}, isFetching: false });
    globalThis.__klien.post = jawab;
    const layar = renderDangkal(m.hariIni.default, {});
    return { layar };
  };
  const klikUtama = (layar) => {
    const cari = (nilai, hasilCari = []) => {
      if (Array.isArray(nilai)) { nilai.forEach((x) => cari(x, hasilCari)); return hasilCari; }
      if (!nilai || typeof nilai !== 'object') return hasilCari;
      if (nilai.props?.fullWidth && nilai.props?.size === 'large') hasilCari.push(nilai);
      Object.values(nilai.props ?? {}).forEach((x) => cari(x, hasilCari));
      return hasilCari;
    };
    return cari(layar.render())[0].props.onClick;
  };

  it('terapkanHasilPresensi: sah menulis, tidak sah tidak menulis apa pun', () => {
    assert.equal(m.alur.terapkanHasilPresensi(qc, 7, hasil, () => false), false);
    assert.ok(kosong());
    assert.equal(m.alur.terapkanHasilPresensi(qc, 7, hasil), true);
    assert.deepEqual(qc.getQueryData(m.apiPresensi.kunciHariIni(7)), hasil);
  });

  it('keluar selagi Masuk dikirim: hasil presensi akun lama tidak masuk cache dan tidak tampil', async () => {
    let lepas;
    const { layar } = pasang(() => new Promise((r) => { lepas = () => r({ data: { data: hasil } }); }));
    const proses = klikUtama(layar)();
    await jeda();
    logout();
    lepas();
    await proses;
    await jeda();
    assert.ok(kosong(), 'cache kosong');
    assert.doesNotMatch(JSON.stringify(layar.render()), /Masuk tercatat/);
    layar.bongkar();
  });

  it('kontrol positif: tanpa keluar, hasil dipasang dan pesan tampil', async () => {
    let lepas;
    const { layar } = pasang(() => new Promise((r) => { lepas = () => r({ data: { data: hasil } }); }));
    const proses = klikUtama(layar)();
    await jeda();
    lepas();
    await proses;
    assert.deepEqual(qc.getQueryData(m.apiPresensi.kunciHariIni(7)), hasil);
    assert.match(JSON.stringify(layar.render()), /Masuk tercatat/);
    layar.bongkar();
  });
});
