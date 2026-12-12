// Akses penyimpanan yang melempar (SecurityError pada getter, kuota penuh, ditolak) tidak boleh menghentikan boot, logout, atau
// pembersihan sesi (SES-W putaran 3, butir 3). Store NYATA dimuat sementara getter `localStorage` dan `sessionStorage` melempar.
import { Buffer } from 'node:buffer';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { muatModulUji, renderDangkal } from '../utils/ujiKomponen.js';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (klaim) => `${b64({ alg: 'none' })}.${b64({ ...klaim, exp: 4102444800 })}.x`;
const AKUN = (userId) => ({ name: `P${userId}`, role: 'admin sekolah', userId, deviceId: `d${userId}`, accessToken: token({ userId, role: 'admin sekolah' }) });

const lemparkan = () => { throw Object.assign(new Error('The operation is insecure.'), { name: 'SecurityError' }); };
const asli = {};
const rusakkan = () => {
  ['localStorage', 'sessionStorage'].forEach((nama) => {
    asli[nama] = Object.getOwnPropertyDescriptor(globalThis, nama);
    Object.defineProperty(globalThis, nama, { configurable: true, get: lemparkan });
  });
};
const pulihkan = () => {
  ['localStorage', 'sessionStorage'].forEach((nama) => {
    if (asli[nama]) Object.defineProperty(globalThis, nama, asli[nama]);
    else delete globalThis[nama];
  });
};

let m;
let navigasi;
let kiriman;

before(async () => {
  rusakkan();
  globalThis.window = { location: { pathname: '/login', href: '' } };
  // Bootstrap: Store, adaptor, dan migrasi dimuat saat getter melempar; memuat modul tidak boleh melempar.
  m = await muatModulUji({
    toko: 'src/store/Store.js',
    aksi: 'src/store/apps/user/userSlice.js',
    cache: 'src/utils/cacheSesi.js',
    soketSesi: 'src/utils/soketSesi.js',
    keluar: 'src/hooks/useLogout.js',
    http: 'src/utils/axiosInstance.js',
    adaptor: 'src/store/penyimpananBerpemilik.js',
    kepemilikan: 'src/utils/kepemilikanSesi.js',
    persistensi: 'src/store/persistensi.js',
  });
  m.http.default.defaults.adapter = async (config) => {
    kiriman.push({ url: config.url, auth: config.headers.Authorization ?? null });
    if (config.url === '/api/v1/ditolak') throw Object.assign(new Error('401'), { config, response: { status: 401, data: {} } });
    return { status: 200, statusText: 'OK', headers: {}, data: {}, config };
  };
});
after(() => { pulihkan(); delete globalThis.window; });

beforeEach(() => {
  navigasi = [];
  kiriman = [];
  globalThis.__uji = { dispatch: (a) => m.toko.store.dispatch(a), navigate: (...a) => navigasi.push(a), queryClient: new QueryClient() };
});

describe('penyimpanan yang melempar', () => {
  it('bootstrap: Store dimuat, state awal kosong, dan login lokal tetap berjalan tanpa penyimpanan', () => {
    assert.equal(m.toko.store.getState().user.accessToken, null);
    m.toko.store.dispatch(m.aksi.setUser(AKUN(1)));
    assert.equal(m.toko.store.getState().user.accessToken !== null, true);
    m.toko.store.dispatch(m.aksi.clearUser());
  });

  it('clearUser lewat pembersih sesi: cache dikosongkan, pemutus soket dan callback tetap berjalan', () => {
    const qc = new QueryClient();
    qc.setQueryData(['siswa', 1], [{ nama: 'Murid' }]);
    let soket = 0;
    let berakhir = 0;
    const cabut = m.soketSesi.daftarkanPemutusSoket(() => { soket += 1; });
    const lepas = m.cache.pasangPembersihCacheSesi({ store: m.toko.store, queryClient: qc, saatBerakhir: () => { berakhir += 1; } });
    m.toko.store.dispatch(m.aksi.setUser(AKUN(2)));
    assert.doesNotThrow(() => m.toko.store.dispatch(m.aksi.clearUser()));
    assert.equal(m.toko.store.getState().user.accessToken, null);
    assert.equal(qc.getQueryData(['siswa', 1]), undefined);
    assert.equal(soket, 1, 'pemutus soket berjalan');
    assert.equal(berakhir, 1, 'callback berjalan');
    lepas();
    cabut();
  });

  it('hapusSisaPenyimpanan: getter yang melempar dan nilai bawaan tidak melempar', () => {
    assert.doesNotThrow(() => m.cache.hapusSisaPenyimpanan());
    assert.doesNotThrow(() => m.cache.hapusSisaPenyimpanan(undefined));
    assert.doesNotThrow(() => m.cache.hapusSisaPenyimpanan({ removeItem: () => { throw new Error('ditolak'); } }));
  });

  it('logout (useLogout): sesi lokal, cache, soket, dan navigasi tetap selesai walau localStorage dan sessionStorage melempar', async () => {
    m.toko.store.dispatch(m.aksi.setUser(AKUN(3)));
    let soket = 0;
    const cabut = m.soketSesi.daftarkanPemutusSoket(() => { soket += 1; });
    const lepas = m.cache.pasangPembersihCacheSesi({ store: m.toko.store, queryClient: globalThis.__uji.queryClient });
    let keluar;
    renderDangkal(() => { keluar = m.keluar.default(); return null; });
    globalThis.__uji.queryClient.setQueryData(['siswa', 1], [{ nama: 'Murid Rahasia' }]);
    await keluar();
    assert.equal(m.toko.store.getState().user.accessToken, null);
    assert.equal(globalThis.__uji.queryClient.getQueryData(['siswa', 1]), undefined);
    assert.deepEqual(navigasi, [['/login', { replace: true }]]);
    assert.equal(soket, 1);
    lepas();
    cabut();
  });

  it('keluar paksa (401 pada axiosInstance): sesi dikosongkan dan pemutus soket berjalan', async () => {
    m.toko.store.dispatch(m.aksi.setUser(AKUN(4)));
    let soket = 0;
    const cabut = m.soketSesi.daftarkanPemutusSoket(() => { soket += 1; });
    const lepas = m.cache.pasangPembersihCacheSesi({ store: m.toko.store, queryClient: globalThis.__uji.queryClient });
    await assert.rejects(m.http.default.get('/api/v1/ditolak'));
    assert.equal(m.toko.store.getState().user.accessToken, null);
    assert.equal(soket, 1);
    lepas();
    cabut();
  });
});

describe('adaptor: kepemilikan dicatat hanya sesudah operasi berhasil', () => {
  const sinkronKuota = (isi = new Map()) => ({
    isi,
    getItem: (k) => isi.get(k) ?? null,
    setItem: (k, v) => { if (k === 'persist:sesi' && globalThis.__kuotaPenuh) throw new Error('QuotaExceededError'); isi.set(k, v); },
    removeItem: (k) => { if (globalThis.__hapusDitolak) throw new Error('ditolak'); isi.delete(k); },
  });
  const isiSesi = (akun) => JSON.stringify({ accessToken: JSON.stringify(akun.accessToken), userId: String(akun.userId) });
  const pasang = (sinkron, sekarang) => {
    const k = m.kepemilikan.buatKepemilikanSesi();
    k.pasangIdentitasSekarang(() => sekarang);
    return { k, a: m.adaptor.buatPenyimpananBerpemilik(sinkron, k) };
  };
  const idDari = (akun) => m.kepemilikan.identitasDariIsi(isiSesi(akun));

  it('kuota penuh: setItem tidak melempar, kepemilikan tidak berpindah ke akun baru, dan tab mengikuti penyimpanan', async () => {
    const lama = AKUN(1);
    const baru = AKUN(2);
    const sinkron = sinkronKuota(new Map([['persist:sesi', isiSesi(lama)]]));
    const { k, a } = pasang(sinkron, idDari(baru));
    await a.getItem('persist:sesi');
    assert.deepEqual(k.ambilDikenal(), idDari(lama));
    globalThis.__kuotaPenuh = true;
    await assert.doesNotReject(a.setItem('persist:sesi', isiSesi(baru)));
    globalThis.__kuotaPenuh = false;
    assert.deepEqual(k.ambilDikenal(), idDari(lama), 'penyimpanan masih berisi akun lama: kepemilikan tetap');
    assert.equal(sinkron.isi.get('persist:sesi'), isiSesi(lama));
    assert.equal(k.menungguTulis(), false, 'penulisan gagal tidak membutakan penjaga');
  });

  it('setItem berhasil mencatat kepemilikan; penghapusan yang ditolak tidak mengubahnya', async () => {
    const akun = AKUN(1);
    const sinkron = sinkronKuota(new Map([['persist:sesi', isiSesi(akun)]]));
    const { k, a } = pasang(sinkron, idDari(akun));
    await a.getItem('persist:sesi');
    globalThis.__hapusDitolak = true;
    await assert.doesNotReject(a.removeItem('persist:sesi'));
    globalThis.__hapusDitolak = false;
    assert.deepEqual(k.ambilDikenal(), idDari(akun));
    assert.ok(sinkron.isi.has('persist:sesi'));
    await a.removeItem('persist:sesi');
    assert.equal(k.ambilDikenal(), null);
    assert.equal(sinkron.isi.has('persist:sesi'), false);
  });

  it('getItem dan pembacaan kepemilikan yang melempar tidak melempar keluar', async () => {
    const k = m.kepemilikan.buatKepemilikanSesi();
    const a = m.adaptor.buatPenyimpananBerpemilik({ getItem: lemparkan, setItem: lemparkan, removeItem: lemparkan }, k);
    assert.equal(await a.getItem('persist:sesi'), null);
    await assert.doesNotReject(a.setItem('persist:sesi', isiSesi(AKUN(1))));
    await assert.doesNotReject(a.removeItem('persist:sesi'));
    await assert.doesNotReject(a.setItem('persist:root', '{}'));
  });

  it('penyimpanan polos (preferensi) menelan galat; ambilPenyimpananSinkron mengembalikan penyimpanan kosong saat getter melempar', async () => {
    const polos = m.adaptor.buatPenyimpananPolos({ getItem: lemparkan, setItem: lemparkan, removeItem: lemparkan });
    assert.equal(await polos.getItem('persist:root'), null);
    await assert.doesNotReject(polos.setItem('persist:root', '{}'));
    await assert.doesNotReject(polos.removeItem('persist:root'));
    const kosong = m.adaptor.ambilPenyimpananSinkron();
    assert.equal(kosong.getItem('x'), null);
    assert.doesNotThrow(() => kosong.clear());
  });

  it('migrasi sesi tidak melempar saat penyimpanan menolak', () => {
    assert.equal(m.persistensi.migrasiSesiKeKunciSendiri({ getItem: lemparkan, setItem: lemparkan }), false);
  });
});
