// Pengiriman (bukan hanya hasil) terikat pada sesi dan lingkup saat aksi dimulai (SES-W putaran 3, butir 4). MutationObserver
// NYATA dengan opsi mutasi yang dipakai layar; klien HTTP tiruan yang mencatat setiap POST/PUT yang benar-benar dikirim.
import { Buffer } from 'node:buffer';
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient, onlineManager } from '@tanstack/react-query';
import { muatModulUji, renderDangkal } from './ujiKomponen.js';

const jwt = (isi) => `x.${Buffer.from(JSON.stringify(isi)).toString('base64url')}.y`;
const akun = (userId, sekolah) => ({
  name: `Guru ${userId}`, role: 'pegawai', userId, accessToken: jwt({ userId, role: 'pegawai', sekolah_id: sekolah, exp: 4102444800 }),
});
const jeda = (ms = 10) => new Promise((r) => { setTimeout(r, ms); });

let m;
let qc;
let store;
let lepasPembersih;
let lepasPenjaga;
let kiriman;
let mutasiDibuat;

before(async () => {
  m = await muatModulUji({
    lad: 'src/views/apps/guru-lad/LadProfil.jsx',
    admin: 'src/views/apps/admin-sekolah/presensi-pegawai/PengaturanPresensiPegawai.jsx',
    hariIni: 'src/views/apps/presensi-pegawai/PresensiHariIni.jsx',
    alur: 'src/apps/presensi-pegawai/alurPresensi.js',
    apiPresensi: 'src/apps/presensi-pegawai/apiPresensiPegawai.js',
    cache: 'src/utils/cacheSesi.js',
    penjaga: 'src/utils/penjagaSesi.js',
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

beforeEach(() => {
  store = m.rtk.configureStore({ reducer: { user: m.user.default } });
  store.dispatch(m.user.setUser({ ...akun(7, 1), daftarPersona: [] }));
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.mount();
  lepasPembersih = m.cache.pasangPembersihCacheSesi({ store, queryClient: qc });
  // Penjaga sesi aplikasi: perubahan sekolah (id dikenal pada kedua sisi) menaikkan generasi sesi.
  lepasPenjaga = m.penjaga.pasangPenjagaSesi({ store, queryClient: qc, saatSesiBerakhir: () => {}, jedaPeriksaMs: 0 });
  kiriman = [];
  mutasiDibuat = [];
  globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
  // Klien tiruan seperti axios nyata: tanpa jaringan, permintaan gagal dan TIDAK terkirim.
  const kirim = (metode) => async (url, badan, config) => {
    if (!onlineManager.isOnline()) throw Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
    if (config?.sesiMasihSama?.() === false) throw Object.assign(new Error('Sesi berganti'), { code: 'ERR_CANCELED' });
    kiriman.push({ metode, url, sekolah: store.getState().user.sekolahId });
    return { data: { data: { profil: {}, ...(badan ?? {}) } } };
  };
  globalThis.__klien = { get: async () => ({ data: { data: {} } }), post: kirim('post'), put: kirim('put'), delete: kirim('delete') };
  globalThis.__uji = {
    queryClient: qc,
    get state() { return store.getState(); },
    useQuery: () => ({ data: { profil: { nama_lengkap: 'Guru' } }, isLoading: false, isError: false, refetch: () => {} }),
    useMutation: (opsi) => { mutasiDibuat.push(opsi); return { mutate: () => {}, isPending: false }; },
  };
});
afterEach(() => { onlineManager.setOnline(true); lepasPenjaga(); lepasPembersih(); qc.clear(); qc.unmount(); delete globalThis.window; });

const ubahSekolah = (id) => store.dispatch(m.user.setDataSekolah({ sekolah_id: id }));

describe('mutasi LAD profil dan opsi jagaMutasiSesi', () => {
  const opsiLad = () => {
    const layar = renderDangkal(m.lad.default, {});
    layar.render();
    layar.bongkar();
    return mutasiDibuat.at(-1);
  };

  it('LadProfil memakai networkMode always: luring gagal langsung, tidak ada antrean dan tidak ada POST', async () => {
    const opsi = opsiLad();
    assert.equal(opsi.networkMode, 'always');
    onlineManager.setOnline(false);
    const o = new MutationObserver(qc, opsi);
    await o.mutate({ nama_lengkap: 'Guru Sekolah 1' }).catch(() => {});
    assert.equal(o.getCurrentResult().isPaused, false, 'tidak terjeda menunggu daring');
    assert.equal(o.getCurrentResult().status, 'error');
    ubahSekolah(2);
    onlineManager.setOnline(true);
    await qc.resumePausedMutations();
    await jeda(20);
    assert.equal(qc.getMutationCache().getAll().filter((x) => x.state.isPaused).length, 0);
    assert.deepEqual(kiriman, [], 'nol pengiriman sesudah daring dan sekolah ganti');
  });

  it('kontrol: sesi sama mengirim PUT satu kali', async () => {
    const opsi = opsiLad();
    const o = new MutationObserver(qc, opsi);
    await o.mutate({ nama_lengkap: 'Guru' });
    assert.equal(kiriman.length, 1);
    assert.equal(kiriman[0].metode, 'put');
  });

  it('jagaMutasiSesi memaksa networkMode always walau pemanggil meminta online: luring gagal langsung, tidak terjeda, 0 POST', async () => {
    let dipanggil = 0;
    const opsi = m.cache.jagaMutasiSesi({
      networkMode: 'online',
      mutationFn: async () => { dipanggil += 1; return globalThis.__klien.post('/lad/profil', { nama: 'Murid Rahasia' }); },
    });
    assert.equal(opsi.networkMode, 'always', 'tidak dapat diganti pemanggil');
    onlineManager.setOnline(false);
    const o = new MutationObserver(qc, opsi);
    await o.mutate({}).catch(() => {});
    assert.equal(o.getCurrentResult().isPaused, false, 'tidak terjeda menunggu daring');
    assert.equal(o.getCurrentResult().status, 'error');
    ubahSekolah(2);
    onlineManager.setOnline(true);
    await qc.resumePausedMutations();
    await jeda(20);
    assert.equal(dipanggil, 1, 'dijalankan sekali, langsung (tidak diantre), dan gagal karena tanpa jaringan');
    assert.deepEqual(kiriman, [], 'tidak ada POST sesudah daring dan sekolah ganti');
    assert.equal(qc.getMutationCache().getAll().filter((x) => x.state.isPaused).length, 0);
  });

  describe('generasi terikat pada eksekusi mutasi (opsi observer dibuat ulang)', () => {
    const buatOpsi = (gerbang) => m.cache.jagaMutasiSesi({
      onMutate: async () => { await gerbang; },
      mutationFn: async () => globalThis.__klien.post('/lad/profil', { nama: 'Murid Rahasia' }),
    });

    it('mutasi dimulai di sekolah 1, opsi diganti (render ulang), sekolah berganti, lalu mutasi dilanjutkan: 0 POST', async () => {
      let lepas;
      const gerbang = new Promise((r) => { lepas = r; });
      const o = new MutationObserver(qc, buatOpsi(gerbang));
      const variabel = { nama_lengkap: 'Guru Sekolah 1' };
      const proses = o.mutate(variabel).catch(() => {});
      await jeda(5);
      // Render ulang membuat opsi (closure) baru; TanStack mengganti mutationFn mutasi yang sedang berjalan dengan closure itu.
      o.setOptions(buatOpsi(gerbang));
      ubahSekolah(2);
      lepas();
      await proses;
      assert.deepEqual(kiriman, [], 'closure baru tidak membawa catatan lama, tetapi generasi terikat pada eksekusi');
      assert.equal(o.getCurrentResult().status, 'error');
    });

    it('kontrol: opsi diganti tanpa perubahan sekolah tetap mengirim satu kali', async () => {
      let lepas;
      const gerbang = new Promise((r) => { lepas = r; });
      const o = new MutationObserver(qc, buatOpsi(gerbang));
      const proses = o.mutate({ nama_lengkap: 'Guru' }).catch(() => {});
      await jeda(5);
      o.setOptions(buatOpsi(gerbang));
      lepas();
      await proses;
      assert.equal(kiriman.length, 1);
    });

    it('variabel PRIMITIF (id, seperti hapus jam kerja): opsi diganti dan sekolah berganti selagi onMutate menunggu: 0 POST', async () => {
      let lepas;
      const gerbang = new Promise((r) => { lepas = r; });
      const buat = () => m.cache.jagaMutasiSesi({
        onMutate: async () => { await gerbang; },
        mutationFn: async (id) => globalThis.__klien.delete(`/jam-kerja/${id}`),
      });
      const o = new MutationObserver(qc, buat());
      const proses = o.mutate(42).catch(() => {});
      await jeda(5);
      o.setOptions(buat());
      ubahSekolah(2);
      lepas();
      await proses;
      assert.deepEqual(kiriman, []);
      assert.equal(o.getCurrentResult().status, 'error');
    });

    it('OBJEK YANG SAMA dipakai dua kali: eksekusi pertama (sekolah lama) dibatalkan, eksekusi kedua (sekolah baru) terkirim', async () => {
      let lepas;
      const gerbang = new Promise((r) => { lepas = r; });
      let gerbangDipakai = gerbang;
      const buat = () => m.cache.jagaMutasiSesi({
        onMutate: async () => { await gerbangDipakai; },
        mutationFn: async () => globalThis.__klien.post('/lad/profil', { nama: 'x' }),
      });
      const variabel = { nama_lengkap: 'Dipakai Ulang' };
      const pertama = new MutationObserver(qc, buat());
      const prosesPertama = pertama.mutate(variabel).catch(() => {});
      await jeda(5);
      ubahSekolah(2);
      gerbangDipakai = Promise.resolve();
      const kedua = new MutationObserver(qc, buat());
      await kedua.mutate(variabel);
      lepas();
      await prosesPertama;
      assert.equal(kiriman.length, 1, 'hanya eksekusi kedua');
      assert.equal(kiriman[0].sekolah, 2);
      assert.equal(pertama.getCurrentResult().status, 'error');
    });

    it('opsi yang membuat mutasi menunggu dimatikan: retry 0, scope dibuang, networkMode always', () => {
      const opsi = m.cache.jagaMutasiSesi({ retry: 3, scope: { id: 'serial' }, networkMode: 'online', mutationFn: async () => {} });
      assert.equal(opsi.retry, 0);
      assert.equal(opsi.scope, undefined);
      assert.equal(opsi.networkMode, 'always');
    });

    it('kontrol: onMutate menunggu tanpa perubahan sekolah tetap mengirim, dengan id primitif', async () => {
      const o = new MutationObserver(qc, m.cache.jagaMutasiSesi({
        onMutate: async () => { await jeda(5); },
        mutationFn: async (id) => globalThis.__klien.delete(`/jam-kerja/${id}`),
      }));
      await o.mutate(42);
      assert.equal(kiriman.length, 1);
    });

    it('mutasi kedua (variabel lain) yang dimulai SESUDAH sekolah berganti terkirim atas nama sekolah baru', async () => {
      let lepas;
      const gerbang = new Promise((r) => { lepas = r; });
      const lama = new MutationObserver(qc, buatOpsi(gerbang));
      const prosesLama = lama.mutate({ nama_lengkap: 'Lama' }).catch(() => {});
      await jeda(5);
      ubahSekolah(2);
      const baru = new MutationObserver(qc, buatOpsi(Promise.resolve()));
      await baru.mutate({ nama_lengkap: 'Baru' });
      lepas();
      await prosesLama;
      assert.equal(kiriman.length, 1, 'hanya mutasi sekolah baru');
      assert.equal(kiriman[0].sekolah, 2);
    });
  });

  it('PengaturanPresensiPegawai (simpan dan hapus jam kerja) memakai networkMode always', () => {
    globalThis.__uji.useQuery = () => ({ data: { lintang: 1, bujur: 1, radius_m: 100, jam_kerja: null }, isPending: false, isError: false, refetch: () => {}, isFetching: false });
    const layar = renderDangkal(m.admin.default, {});
    layar.render();
    layar.bongkar();
    mutasiDibuat.forEach((opsi) => assert.equal(opsi.networkMode, 'always'));
  });
});

describe('Presensi Hari Ini: kerja antara lokasi dan POST', () => {
  const awal = {
    tanggal: '2026-12-12', zona: 'Asia/Jakarta', keadaan: 'BISA_MASUK', jam_masuk: '07:00:00', jam_pulang: '15:00:00', masuk_at: null, pulang_at: null, tanda: [],
  };
  const hasil = { ...awal, keadaan: 'SUDAH_MASUK', masuk_at: '2026-12-12T00:05:00Z' };
  const klikUtama = (layar) => {
    const cari = (nilai, ke = []) => {
      if (Array.isArray(nilai)) { nilai.forEach((x) => cari(x, ke)); return ke; }
      if (!nilai || typeof nilai !== 'object') return ke;
      if (nilai.props?.fullWidth && nilai.props?.size === 'large') ke.push(nilai);
      Object.values(nilai.props ?? {}).forEach((x) => cari(x, ke));
      return ke;
    };
    return cari(layar.render())[0].props.onClick;
  };
  let lepasLokasi;
  beforeEach(() => {
    globalThis.__uji.useQuery = () => ({ data: awal, isPending: false, isError: false, refetch: () => {}, isFetching: false });
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { geolocation: { getCurrentPosition: (ok) => { lepasLokasi = () => ok({ coords: { latitude: -6.2, longitude: 106.8, accuracy: 10 } }); } } },
    });
  });
  afterEach(() => { delete globalThis.navigator; });

  it('sekolah berganti selagi izin lokasi menunggu: POST Masuk tidak dikirim atas nama sesi baru, dan tidak ada pesan', async () => {
    const layar = renderDangkal(m.hariIni.default, {});
    const proses = klikUtama(layar)();
    await jeda(5);
    assert.ok(lepasLokasi, 'lokasi diminta');
    ubahSekolah(2);
    store.dispatch(m.user.setDaftarPersona([{ kode: 'guru_mapel', label: 'Guru' }]));
    lepasLokasi();
    await proses;
    assert.deepEqual(kiriman, [], '0 POST');
    assert.doesNotMatch(JSON.stringify(layar.render()), /Masuk tercatat/);
    layar.bongkar();
  });

  it('kontrol: tanpa perubahan, lokasi kembali lalu POST Masuk terkirim satu kali', async () => {
    const layar = renderDangkal(m.hariIni.default, {});
    const proses = klikUtama(layar)();
    await jeda(5);
    lepasLokasi();
    await proses;
    assert.equal(kiriman.length, 1);
    assert.equal(kiriman[0].url.endsWith('/masuk'), true);
    layar.bongkar();
  });

  it('presensiMasuk dan presensiPulang menolak sebelum POST bila masihSah false dan menandai permintaan dengan sesiMasihSama', async () => {
    const geo = { getCurrentPosition: (ok) => ok({ coords: { latitude: 1, longitude: 2, accuracy: 3 } }) };
    // Klien polos tanpa interceptor: hanya pemeriksaan eksplisit sebelum POST yang dapat mencegah pengiriman.
    let polos = 0;
    const klienPolos = { post: async () => { polos += 1; return { data: { data: hasil } }; } };
    await assert.rejects(m.alur.presensiMasuk({ klien: klienPolos, geo, masihSah: () => false }), { code: 'ERR_CANCELED' });
    await assert.rejects(m.alur.presensiPulang({ klien: klienPolos, masihSah: () => false }), { code: 'ERR_CANCELED' });
    assert.equal(polos, 0);
    assert.deepEqual(kiriman, []);
    let diterima = null;
    const klien = { post: async (u, b, c) => { diterima = c; return { data: { data: hasil } }; } };
    await m.alur.presensiMasuk({ klien, geo, masihSah: () => true });
    assert.equal(typeof diterima.sesiMasihSama, 'function');
    assert.equal(diterima.sesiMasihSama(), true);
  });

  it('interceptor klien HTTP nyata menolak permintaan bertanda sesiMasihSama yang sudah tidak sah (tanpa token ditempel)', async () => {
    const { buatRequestInterceptor } = await import('./axiosInterceptors.js');
    const cegat = buatRequestInterceptor({ getAccessToken: () => 'tok', isTokenExpired: () => false, forceLogout: () => {} });
    await assert.rejects(Promise.resolve(cegat({ url: '/api/v1/presensi-pegawai/masuk', headers: {}, sesiMasihSama: () => false })), { code: 'ERR_CANCELED' });
    const config = await cegat({ url: '/api/v1/presensi-pegawai/masuk', headers: {}, sesiMasihSama: () => true });
    assert.equal(config.headers.Authorization, 'Bearer tok');
  });
});
