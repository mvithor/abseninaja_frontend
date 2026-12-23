// Portal wali dengan dua akun dan dua tab di satu peramban: sesi pemantauan (token mobile), cache kueri, simpanan lokal, dan
// login terikat pada akun web tab. Setiap "tab" adalah bundel tersendiri dengan Store, klien HTTP, hook, dan AuthLogin NYATA;
// hanya jaringan dan penyimpanan yang tiruan.
import { Buffer } from 'node:buffer';
import { setImmediate as giliranBerikut, setTimeout as tidur } from 'node:timers/promises';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from './ujiKomponen.js';

const KUNCI_SESI = 'persist:root';
const KUNCI_MOBILE = 'abseninaja_wali_mobile';
const [A, B] = [11, 22];

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (klaim) => `${b64({ alg: 'none' })}.${b64({ exp: 4102444800, ...klaim })}.x`;
const akun = (userId, role = 'wali siswa') => ({
  name: `Akun ${userId}`, role, userId, deviceId: `web-${userId}`, email: `u${userId}@sekolah.sch.id`,
  accessToken: jwt({ userId, name: `Akun ${userId}`, role, email: `u${userId}@sekolah.sch.id` }),
});
const tokenMobile = (userId, tambahan = {}) => jwt({ userId, sumber: 'mobile', ...tambahan });

const isi = new Map();
const penyimpanan = {
  getItem: (k) => isi.get(k) ?? null,
  setItem: (k, v) => { isi.set(k, String(v)); },
  removeItem: (k) => { isi.delete(k); },
  clear: () => { isi.clear(); },
  key: (i) => [...isi.keys()][i] ?? null,
  get length() { return isi.size; },
};

const sesi = new Map();
const penyimpananSesi = {
  getItem: (k) => sesi.get(k) ?? null,
  setItem: (k, v) => { sesi.set(k, String(v)); },
  removeItem: (k) => { sesi.delete(k); },
  clear: () => { sesi.clear(); },
  key: (i) => [...sesi.keys()][i] ?? null,
  get length() { return sesi.size; },
};
const RAHASIA = 'rahasia-keluarga-A';
const NAMA_ANAK = 'Murid Contoh A';
const semuaSimpanan = () => [...isi, ...sesi].flat().join('\n');
const isiDraf = (tab, userId) => sesi.set(`abseninaja_wali_draf_${userId}_s1_ekonomi`, JSON.stringify({ isian: { pekerjaan_ayah: RAHASIA }, versi: null }));

let pendengarStorage = [];
const dibuka = [];
const asli = {};

before(() => {
  ['localStorage', 'sessionStorage', 'window'].forEach((nama) => { asli[nama] = Object.getOwnPropertyDescriptor(globalThis, nama); });
  const pasang = (nama, value) => Object.defineProperty(globalThis, nama, { configurable: true, writable: true, value });
  pasang('localStorage', penyimpanan);
  pasang('sessionStorage', penyimpananSesi);
  pasang('window', {
    location: { pathname: '/dashboard/wali', href: '', reload: () => {} },
    addEventListener: (jenis, fn) => { if (jenis === 'storage') pendengarStorage.push(fn); },
    open: (...argumen) => { dibuka.push(argumen); },
  });
});

after(() => {
  Object.entries(asli).forEach(([nama, deskriptor]) => {
    if (deskriptor) Object.defineProperty(globalThis, nama, deskriptor);
    else delete globalThis[nama];
  });
});

beforeEach(() => {
  isi.clear();
  sesi.clear();
  pendengarStorage = [];
  dibuka.length = 0;
  globalThis.window.location.pathname = '/dashboard/wali';
  globalThis.window.location.href = '';
});

const giliran = async (n = 20) => { for (let i = 0; i < n; i += 1) await giliranBerikut(); };
const siarkan = (key) => pendengarStorage.forEach((fn) => fn({ key }));
const tunda = () => {
  let lepas;
  const janji = new Promise((resolve) => { lepas = resolve; });
  return { janji, lepas };
};

async function bukaTab() {
  const m = await muatModulUji({
    toko: 'src/store/Store.js',
    aksi: 'src/store/apps/user/userSlice.js',
    http: 'src/utils/axiosInstance.js',
    mobile: 'src/components/wali-mobile/apiMobile.js',
    sesi: 'src/components/wali-mobile/sesiMobile.js',
    pasang: 'src/apps/wali/pasangSesiWali.js',
    pantau: 'src/components/wali-mobile/useMobileWali.js',
    anak: 'src/components/wali-data/useAnakWali.js',
    izin: 'src/apps/wali/pantau/izinLokal.js',
    draf: 'src/apps/wali/useDraf.js',
    kartu: 'src/apps/wali/pantau/komponen.jsx',
    masuk: 'src/views/authentication/authForms/AuthLogin.jsx',
    keluar: 'src/hooks/useLogout.js',
    validasi: 'src/apps/waka-kurikulum/validasi/kanalValidasi.js',
    cache: 'src/utils/cacheSesi.js',
  }, {
    tiruan: {
      '(^|/)Alerts$': 'export default function Alerts() { return null; }',
      'DummyAkunHint$': 'export default function DummyAkunHint() { return null; }',
      // Alat uji tidak menyediakan useSearchParams; AuthLogin memakai navigate dan location dari sumber yang sama.
      '^react-router-dom$': `
        const u = () => globalThis.__uji || {};
        export const useNavigate = () => u().navigate || (() => {});
        export const useLocation = () => u().location;
        export const useSearchParams = () => [new URLSearchParams(), () => {}];
        export const useParams = () => ({});
        export const Link = function Link() { return null; };
      `,
    },
  });
  const tab = { ...m, kiriman: [], navigasi: [], kueri: [], mutasi: [], jawab: async () => ({}), queryClient: new QueryClient() };
  const adaptor = async (config) => {
    tab.kiriman.push({
      url: config.url, auth: config.headers.Authorization ?? null,
      badan: typeof config.data === 'string' ? JSON.parse(config.data) : null,
    });
    const hasil = await tab.jawab(config);
    if (hasil?.status >= 400) throw Object.assign(new Error(String(hasil.status)), { config, response: hasil });
    return { status: 200, statusText: 'OK', headers: {}, data: {}, config, ...hasil };
  };
  tab.http.default.defaults.adapter = adaptor;
  tab.mobile.default.defaults.adapter = adaptor;
  tab.user = () => tab.toko.store.getState().user;
  tab.pasang.pasangSesiWali(tab.toko.store);
  for (let i = 0; i < 100 && !tab.toko.store.getState()._persist?.rehydrated; i += 1) await tidur(1);
  return tab;
}

const simpan = async (tab) => {
  await tab.toko.persistor.flush();
  await giliran();
};

const masukWeb = async (tab, userId, role) => {
  tab.toko.store.dispatch(tab.aksi.setUser(akun(userId, role)));
  await simpan(tab);
};

/** Sesi web dan sesi pemantauan milik `userId` aktif di `tab`. */
const masukLengkap = async (tab, userId) => {
  await masukWeb(tab, userId);
  tab.sesi.simpanSesiMobile({ accessToken: tokenMobile(userId), email: akun(userId).email, userId });
};

const pakai = (tab, tambahan = {}) => {
  globalThis.__uji = {
    state: tab.toko.store.getState(),
    dispatch: (a) => tab.toko.store.dispatch(a),
    navigate: (...a) => tab.navigasi.push(a),
    queryClient: tab.queryClient,
    location: { pathname: '/login', search: '' },
    useQuery: (opsi) => { tab.kueri.push(opsi); return { data: undefined }; },
    useMutation: (opsi) => { tab.mutasi.push(opsi); return { mutate: () => {} }; },
    ...tambahan,
  };
};

/** Menjalankan satu hook dan mengembalikan opsi kueri yang dipasangnya. */
const kueriDari = (tab, hook) => {
  pakai(tab);
  tab.kueri.length = 0;
  renderDangkal(() => { hook(); return null; });
  return tab.kueri.at(-1);
};

const keadaan = (tab) => {
  let hasil;
  pakai(tab);
  renderDangkal(() => { hasil = tab.sesi.useSesiMobile(); return null; });
  return hasil;
};

const mintaPantau = (tab) => tab.mobile.default.get('/api/v1/mobile/wali-siswa/profile/nama-anak');

const masukLewatFormulir = async (tab, t, userId) => {
  pakai(tab);
  const r = renderDangkal(tab.masuk.default, {});
  const isian = (id) => cariSemua(r.render(), (el) => el.props.id === id)[0];
  isian('email').props.onChange({ target: { value: akun(userId).email } });
  isian('password').props.onChange({ target: { value: 'sandi-lama' } });
  const pewaktu = [];
  t.mock.method(globalThis, 'setTimeout', (fn) => { pewaktu.push(fn); return 0; });
  await cariSemua(r.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault: () => {} });
  t.mock.restoreAll();
  return pewaktu;
};

describe('(a) sesi pemantauan terikat pada akun web', () => {
  it('ganti akun A → B tanpa keluar: token A dibuang sebelum sesi B ditulis, dan tidak pernah dikirim', async () => {
    const tab = await bukaTab();
    await masukLengkap(tab, A);
    assert.equal(keadaan(tab).status, 'aktif');

    tab.toko.store.dispatch(tab.aksi.setUser(akun(B)));
    assert.equal(isi.has(KUNCI_MOBILE), false, 'sudah hilang serentak dengan dispatch');
    assert.doesNotMatch(isi.get(KUNCI_SESI), new RegExp(akun(B).accessToken.split('.')[1]), 'sesi B belum tertulis');
    assert.equal(keadaan(tab).status, 'kosong');
    await assert.rejects(mintaPantau(tab), { kode: 'TANPA_SESI' });
    assert.deepEqual(tab.kiriman, []);
  });

  it('token mobile A yang tersimpan tidak dipakai pada sesi web B, dan B tidak ikut dikeluarkan', async () => {
    const tab = await bukaTab();
    await masukWeb(tab, B);
    penyimpanan.setItem(KUNCI_MOBILE, JSON.stringify({ accessToken: tokenMobile(A), userId: A }));
    siarkan(KUNCI_MOBILE);
    assert.equal(tab.sesi.ambilSesiMobile(), null);
    assert.equal(keadaan(tab).status, 'kosong');
    await assert.rejects(mintaPantau(tab), { kode: 'TANPA_SESI' });
    assert.equal(tab.user().userId, B);
    assert.equal(globalThis.window.location.href, '');
  });

  it('sesi tanpa id pemilik, atau token yang klaimnya milik akun lain, dianggap tidak ada', async () => {
    const tab = await bukaTab();
    await masukWeb(tab, B);
    penyimpanan.setItem(KUNCI_MOBILE, JSON.stringify({ accessToken: tokenMobile(A) }));
    assert.equal(tab.sesi.ambilSesiMobile(), null);
    penyimpanan.setItem(KUNCI_MOBILE, JSON.stringify({ accessToken: tokenMobile(A), userId: B }));
    assert.equal(tab.sesi.ambilSesiMobile(), null);
  });

  it('pesan gagal milik A, dan token tanpa klaim akun milik A, tidak tampil pada B', async () => {
    const tab = await bukaTab();
    await masukWeb(tab, B);
    penyimpanan.setItem(KUNCI_MOBILE, JSON.stringify({ gagal: 'Pesan untuk akun A', userId: A }));
    assert.deepEqual([keadaan(tab).status, keadaan(tab).pesan], ['kosong', undefined]);
    penyimpanan.setItem(KUNCI_MOBILE, JSON.stringify({ accessToken: jwt({ sumber: 'mobile' }), userId: A }));
    assert.equal(tab.sesi.tokenMobile(), null);
    assert.equal(keadaan(tab).status, 'kosong');
  });

  it('web B masuk, mobile B masih tertunda: tidak ada token, cache, atau data A', async () => {
    const tab = await bukaTab();
    await masukLengkap(tab, A);
    const kunciA = kueriDari(tab, tab.pantau.useNamaAnak).queryKey;
    assert.deepEqual(kunciA, ['wali-mobile', 'nama-anak', A]);

    await masukWeb(tab, B);
    const server = tunda();
    tab.jawab = async () => server.janji;
    const login = tab.mobile.siapkanSesiPemantauan('wali siswa', { email: akun(B).email, password: 'sandi-b' });
    await giliran();
    assert.equal(keadaan(tab).status, 'menyiapkan');
    const kueri = kueriDari(tab, tab.pantau.useNamaAnak);
    assert.deepEqual(kueri.queryKey, ['wali-mobile', 'nama-anak', B]);
    assert.equal(kueri.enabled, false);

    server.lepas({ data: { accessToken: tokenMobile(B) } });
    assert.equal(await login, true);
    assert.equal(keadaan(tab).status, 'aktif');
    assert.equal(kueriDari(tab, tab.pantau.useNamaAnak).enabled, true);
  });

  it('data halaman sebelumnya hanya dipertahankan bila milik akun yang sama', async () => {
    const tab = await bukaTab();
    await masukLengkap(tab, B);
    const { placeholderData } = kueriDari(tab, () => tab.pantau.useTugas({ status: '', mapel: '' }));
    assert.equal(placeholderData('data-b', { queryKey: ['wali-mobile', 'tugas', B] }), 'data-b');
    assert.equal(placeholderData('data-a', { queryKey: ['wali-mobile', 'tugas', A] }), undefined);
  });

  it('jawaban login mobile A yang tiba sesudah B masuk dibuang (tab yang sama)', async () => {
    const tab = await bukaTab();
    await masukWeb(tab, A);
    const server = tunda();
    tab.jawab = async () => server.janji;
    const loginA = tab.mobile.siapkanSesiPemantauan('wali siswa', { email: akun(A).email, password: 'sandi-a' });
    await giliran();
    await masukWeb(tab, B);
    server.lepas({ data: { accessToken: tokenMobile(A) } });
    assert.equal(await loginA, false);
    assert.equal(isi.has(KUNCI_MOBILE), false);
    assert.equal(keadaan(tab).status, 'kosong');
  });

  it('dua tab: jawaban login mobile A di tab usang tidak menimpa sesi B yang masuk di tab lain', async () => {
    const lama = await bukaTab();
    await masukWeb(lama, A);
    const server = tunda();
    lama.jawab = async () => server.janji;
    const loginA = lama.mobile.masukMobile({ email: akun(A).email, password: 'sandi-a' });
    await giliran();

    const baru = await bukaTab();
    await masukLengkap(baru, B);
    const tersimpan = isi.get(KUNCI_MOBILE);
    server.lepas({ data: { accessToken: tokenMobile(A) } });
    assert.equal(await loginA, false);
    assert.equal(isi.get(KUNCI_MOBILE), tersimpan);
    assert.equal(lama.sesi.ambilSesiMobile(), null, 'tab usang tidak membaca sesi B');
  });

  it('GET isian anak diulang mengikuti Retry-After, dan halaman isian selalu mengambil data baru', async () => {
    const tab = await bukaTab();
    await masukWeb(tab, A);
    const sibuk = { response: { status: 503, headers: { 'retry-after': '7' } } };
    [tab.anak.useDaftarAnak, () => tab.anak.useDataAnak('s1')].forEach((hook) => {
      assert.equal(kueriDari(tab, hook).retryDelay(0, sibuk), 7000);
    });
    assert.equal(kueriDari(tab, () => tab.anak.useDataAnak('s1', { segar: true })).refetchOnMount, 'always');
    assert.equal(kueriDari(tab, () => tab.anak.useDataAnak('s1')).refetchOnMount, undefined);
  });

  it('cache isian anak berkunci akun, hanya wali yang memintanya, dan jawaban simpan milik akun lama tidak ditulis', async () => {
    const tab = await bukaTab();
    await masukWeb(tab, A);
    assert.deepEqual(kueriDari(tab, tab.anak.useDaftarAnak).queryKey, ['wali-anak', A]);
    assert.deepEqual(kueriDari(tab, () => tab.anak.useDataAnak('s1')).queryKey, ['wali-data', 's1', A]);

    pakai(tab);
    tab.mutasi.length = 0;
    renderDangkal(() => { tab.anak.useSimpanBagian('s1'); return null; });
    const opsi = tab.mutasi.at(-1);
    const konteks = await opsi.onMutate({});
    await masukWeb(tab, B);
    const ditulis = [];
    tab.queryClient.setQueryData = (...x) => ditulis.push(x);
    // Penjaga generasi: di aplikasi, pasangPembersihCacheSesi menaikkan generasi saat akun berganti.
    const { naikkanGenerasiSesi } = tab.cache;
    naikkanGenerasiSesi();
    await opsi.onSuccess({ data: { rahasia: 'milik A' } }, {}, konteks);
    assert.deepEqual(ditulis, []);
  });

  ['pegawai', 'admin sekolah', 'super admin', 'siswa', 'admin kantin', 'admin mitra industri'].forEach((peran) => {
    it(`peran "${peran}": hook isian anak tidak aktif, jadi tidak ada permintaan /api/v1/wali/`, async () => {
      const tab = await bukaTab();
      await masukWeb(tab, A, peran);
      assert.equal(kueriDari(tab, tab.anak.useDaftarAnak).enabled, false);
      assert.equal(kueriDari(tab, () => tab.anak.useDataAnak('s1')).enabled, false);
    });
  });
});

describe('(b) simpanan lokal dipisah per akun', () => {
  it('izin terkirim: B tidak melihat milik A; kunci lama tanpa pemilik dibuang saat akun masuk', async () => {
    penyimpanan.setItem('abseninaja_wali_izin_terkirim', JSON.stringify([{ id: 'lama' }]));
    const tab = await bukaTab();
    await masukWeb(tab, A);
    assert.equal(isi.has('abseninaja_wali_izin_terkirim'), false);
    tab.izin.simpanIzinLokal(A, { id: 'z-a' }, { nama_anak: 'Anak A' });
    assert.deepEqual(tab.izin.bacaIzinLokal(A).map((x) => x.id), ['z-a']);
    assert.deepEqual(tab.izin.bacaIzinLokal(B), []);
    assert.deepEqual(tab.izin.bacaIzinLokal(null), []);

    await masukWeb(tab, B);
    assert.deepEqual(tab.izin.bacaIzinLokal(B), []);
    assert.equal([...isi.keys()].some((k) => k.startsWith('abseninaja_wali_izin_terkirim')), false, 'milik A dibersihkan');
  });

  it('draf isian anak yang sama: disimpan di sessionStorage, dan B tidak memulihkan draf A', async () => {
    const tab = await bukaTab();
    await masukWeb(tab, A);
    isiDraf(tab, A);
    assert.equal(tab.draf.adaDraf(A, 's1', 'ekonomi'), true);
    assert.equal([...isi.values()].some((v) => v.includes(RAHASIA)), false, 'tidak ada draf di localStorage');

    await masukWeb(tab, B);
    assert.equal(tab.draf.adaDraf(B, 's1', 'ekonomi'), false);
    assert.equal(sesi.size, 0);
    pakai(tab);
    let form;
    renderDangkal(() => { [form] = tab.draf.useDraf('s1', 'ekonomi', { pekerjaan_ayah: '' }); return null; });
    assert.deepEqual(form, { pekerjaan_ayah: '' });
  });
});

describe('(S1) isian dan nama anak A tidak tertinggal di perangkat', () => {
  const tanamA = async () => {
    const tab = await bukaTab();
    await masukLengkap(tab, A);
    isiDraf(tab, A);
    tab.izin.simpanIzinLokal(A, { id: 'z' }, { nama_anak: NAMA_ANAK });
    assert.match(semuaSimpanan(), new RegExp(RAHASIA));
    assert.match(semuaSimpanan(), new RegExp(NAMA_ANAK));
    return tab;
  };
  const bersih = () => {
    assert.doesNotMatch(semuaSimpanan(), new RegExp(`${RAHASIA}|${NAMA_ANAK}`));
    // Penanda "sesi-berakhir" (sidik identitas, bukan isian) boleh ada sesudah keluar paksa.
    assert.deepEqual([...sesi.keys()].filter((k) => k.startsWith('abseninaja_wali')), []);
  };

  it('keluar biasa', async () => {
    const tab = await tanamA();
    pakai(tab);
    let keluar;
    renderDangkal(() => { keluar = tab.keluar.default(); return null; });
    await keluar();
    bersih();
  });

  it('keluar paksa (401)', async () => {
    const tab = await tanamA();
    tab.http.forceLogout();
    bersih();
  });

  it('kedaluwarsa web (penjaga sesi mengosongkan sesi)', async () => {
    const tab = await tanamA();
    tab.toko.store.dispatch(tab.aksi.clearUser());
    bersih();
  });

  it('login B gagal di halaman masuk', async (t) => {
    const tab = await tanamA();
    tab.jawab = async () => ({ status: 401, data: { msg: 'salah' } });
    await masukLewatFormulir(tab, t, B);
    assert.equal(tab.user().accessToken, null);
    bersih();
  });

  it('aplikasi dibuka tanpa sesi: sisa draf dan daftar izin dibuang', async () => {
    sesi.set(`abseninaja_wali_draf_${A}_s1_ekonomi`, RAHASIA);
    penyimpanan.setItem(`abseninaja_wali_izin_terkirim:${A}`, NAMA_ANAK);
    await bukaTab();
    bersih();
  });

  it('tab usang yang berhenti membuang drafnya, tetapi tidak daftar izin sesi yang masih berjalan di tab lain', async () => {
    const lama = await tanamA();
    const baru = await bukaTab();
    baru.toko.store.dispatch(baru.aksi.setUser({ ...akun(A), accessToken: jwt({ userId: A, role: 'wali siswa', jti: 'kedua' }) }));
    await simpan(baru);
    lama.toko.store.dispatch(lama.aksi.clearUser());
    assert.equal(sesi.size, 0);
    assert.match(semuaSimpanan(), new RegExp(NAMA_ANAK));
  });

  it('sesi A berakhir: hanya draf A yang dibuang, draf akun lain di tab yang sama tetap', async () => {
    const tab = await tanamA();
    isiDraf(tab, B);
    isiDraf(tab, 111); // id berawalan sama dengan A
    tab.toko.store.dispatch(tab.aksi.clearUser());
    assert.deepEqual([...sesi.keys()].filter((k) => k.startsWith('abseninaja_wali')).sort(), [
      'abseninaja_wali_draf_111_s1_ekonomi', `abseninaja_wali_draf_${B}_s1_ekonomi`,
    ]);
  });

  it('tab tersisih yang menerima akun A tidak menghapus daftar izin akun B yang masuk di tab lain', async () => {
    const lama = await bukaTab(); // tanpa sesi, tidak menerima peristiwa storage
    const baru = await bukaTab();
    await masukWeb(baru, B);
    baru.izin.simpanIzinLokal(B, { id: 'z-b' }, { nama_anak: 'Anak B' });
    lama.toko.store.dispatch(lama.aksi.setUser(akun(A)));
    await simpan(lama); // tuntas di sini, supaya tulisannya tidak bocor ke uji berikutnya
    assert.deepEqual(baru.izin.bacaIzinLokal(B).map((x) => x.id), ['z-b']);
  });

  it('login dari keadaan keluar tetap membuang sisa daftar izin akun lain', async () => {
    const tab = await bukaTab();
    penyimpanan.setItem(`abseninaja_wali_izin_terkirim:${B}`, NAMA_ANAK);
    await masukWeb(tab, A);
    assert.equal(isi.has(`abseninaja_wali_izin_terkirim:${B}`), false);
  });
});

describe('(c) jawaban 401 terlambat dari tab usang', () => {
  it('tanpa peristiwa storage pun kunci mobile akun baru tidak dihapus', async () => {
    const lama = await bukaTab();
    await masukLengkap(lama, A);
    const server = tunda();
    lama.jawab = async () => server.janji;
    const permintaan = mintaPantau(lama);
    permintaan.catch(() => {});
    await giliran();
    assert.equal(lama.kiriman.at(-1).auth, `Bearer ${tokenMobile(A)}`);

    // Tab lain mengganti sesi; tab usang belum menerima peristiwa apa pun.
    const milikB = JSON.stringify({ accessToken: tokenMobile(B), userId: B });
    penyimpanan.setItem(KUNCI_MOBILE, milikB);
    server.lepas({ status: 401, data: {} });
    await assert.rejects(permintaan);
    await giliran();
    assert.equal(isi.get(KUNCI_MOBILE), milikB);
    assert.equal(globalThis.window.location.href, '');
  });

  it('akun yang sama dengan token baru di tab lain: 401 token lama tidak membuang token baru', async () => {
    const lama = await bukaTab();
    await masukLengkap(lama, A);
    const server = tunda();
    lama.jawab = async () => server.janji;
    const permintaan = mintaPantau(lama);
    permintaan.catch(() => {});
    await giliran();
    const baru = JSON.stringify({ accessToken: tokenMobile(A, { jti: 'baru' }), userId: A });
    penyimpanan.setItem(KUNCI_MOBILE, baru);
    server.lepas({ status: 401, data: {} });
    await assert.rejects(permintaan);
    await giliran();
    assert.equal(isi.get(KUNCI_MOBILE), baru);
  });
});

describe('(d) sesi web berakhir: token mobile ikut dibuang oleh tab pemiliknya', () => {
  it('keluar paksa', async () => {
    const tab = await bukaTab();
    await masukLengkap(tab, A);
    tab.http.forceLogout();
    assert.equal(isi.has(KUNCI_MOBILE), false);
  });

  it('kedaluwarsa (clearUser oleh penjaga sesi)', async () => {
    const tab = await bukaTab();
    await masukLengkap(tab, A);
    tab.toko.store.dispatch(tab.aksi.clearUser());
    assert.equal(isi.has(KUNCI_MOBILE), false);
  });

  it('tab usang yang berakhir tidak membuang sesi yang dibuat tab lain untuk akun yang sama', async () => {
    const lama = await bukaTab();
    await masukLengkap(lama, A);
    const baru = await bukaTab();
    baru.toko.store.dispatch(baru.aksi.setUser({ ...akun(A), accessToken: jwt({ userId: A, role: 'wali siswa', jti: 'kedua' }) }));
    await simpan(baru);
    baru.sesi.simpanSesiMobile({ accessToken: tokenMobile(A, { jti: 'kedua' }), userId: A });
    const tersimpan = isi.get(KUNCI_MOBILE);
    lama.toko.store.dispatch(lama.aksi.clearUser());
    assert.equal(isi.get(KUNCI_MOBILE), tersimpan);
  });
});

describe('(e) login wali tidak menunggu API mobile', () => {
  const renderKartu = (tab) => {
    pakai(tab);
    const k = keadaan(tab);
    pakai(tab);
    const r = renderDangkal(tab.kartu.KartuSesiPantau, {});
    const pohon = () => r.render({ sesi: k.status, pesan: k.pesan });
    return { k, pohon, cari: (cocok) => cariSemua(pohon(), cocok)[0] };
  };

  it('mobile menggantung: formulir selesai dan beralih; lalu gagal, peringatan tampil, dan dicoba lagi tanpa keluar', { timeout: 10_000 }, async (t) => {
    const tab = await bukaTab();
    const server = tunda();
    tab.jawab = async (config) => (config.url === '/api/v1/login'
      ? { data: { accessToken: akun(A).accessToken } }
      : server.janji);
    const pewaktu = await masukLewatFormulir(tab, t, A);
    await giliran();
    assert.equal(pewaktu.length, 1, 'pengalihan dijadwalkan walau login mobile belum dijawab');
    pewaktu[0]();
    assert.deepEqual(tab.navigasi, [['/dashboard/wali']]);
    assert.equal(keadaan(tab).status, 'menyiapkan');
    assert.match(teksPohon(renderKartu(tab).pohon()), /Menyiapkan pemantauan anak/);

    server.lepas({ status: 500, data: {} });
    await giliran();
    await simpan(tab);
    let kartu = renderKartu(tab);
    assert.equal(kartu.k.status, 'gagal');
    assert.equal(teksPohon(kartu.cari((_el, nama) => nama === 'Alert')), 'Server sedang bermasalah. Silakan coba lagi.');

    tab.jawab = async () => ({ data: { accessToken: tokenMobile(A) } });
    kartu.cari((el) => el.props.type === 'password').props.onChange({ target: { value: 'sandi-baru' } });
    kartu.cari((el) => el.props.component === 'form').props.onSubmit({ preventDefault: () => {} });
    await giliran();
    assert.deepEqual(tab.kiriman.at(-1).badan.email, akun(A).email);
    assert.equal(tab.kiriman.at(-1).badan.password, 'sandi-baru');
    assert.equal(keadaan(tab).status, 'aktif');
    assert.equal(tab.user().userId, A, 'sesi web tidak diakhiri');
    assert.equal(tab.kiriman.filter((k) => k.url === '/api/v1/login').length, 1);
    assert.doesNotMatch([...isi.values()].join('\n'), /sandi-(lama|baru)/, 'kata sandi tidak disimpan');
  });
});

describe('(S3) dua login berimpit', () => {
  it('jawaban login web tab yang lebih lambat tidak menghapus sesi mobile yang baru ditulis tab lain', async (t) => {
    const lambat = await bukaTab();
    const server = tunda();
    lambat.jawab = async (config) => (config.url === '/api/v1/login' ? server.janji : { status: 500, data: {} });
    const masukLambat = masukLewatFormulir(lambat, t, A);
    await giliran();

    const cepat = await bukaTab();
    await masukLengkap(cepat, B);
    const milikB = isi.get(KUNCI_MOBILE);
    let potretSaatDikirim = null;
    lambat.jawab = async (config) => {
      if (config.url === '/api/v1/mobile/auth/login') potretSaatDikirim = isi.get(KUNCI_MOBILE) ?? null;
      return { status: 500, data: {} };
    };
    server.lepas({ data: { accessToken: akun(A).accessToken } });
    await masukLambat;
    await giliran();
    assert.equal(potretSaatDikirim, milikB, 'kunci bersama masih utuh sesudah jawaban web tab lambat');
  });

  it('tanpa tab lain, sisa sesi mobile tetap dibuang saat akun baru masuk', async (t) => {
    const tab = await bukaTab();
    penyimpanan.setItem(KUNCI_MOBILE, JSON.stringify({ accessToken: tokenMobile(A), userId: A }));
    const server = tunda();
    tab.jawab = async (config) => (config.url === '/api/v1/login' ? { data: { accessToken: akun(B).accessToken } } : server.janji);
    await masukLewatFormulir(tab, t, B);
    assert.equal(isi.has(KUNCI_MOBILE), false);
  });
});

describe('(f) tab validasi', () => {
  it('dibuka tanpa pegangan ke tab asal', async () => {
    const tab = await bukaTab();
    tab.validasi.bukaTabValidasi('7', '9', '3');
    assert.deepEqual(dibuka, [['/dashboard/waka-kurikulum/perangkat-ajar/guru/7/validasi/9?semester=3', '_blank', 'noopener,noreferrer']]);
  });
});
