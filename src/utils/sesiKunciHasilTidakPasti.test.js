// R-H1: kunci hasil belum pasti (beserta nama di dalamnya) tidak terbawa ke akun atau sekolah lain.
import { Buffer } from 'node:buffer';
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from './ujiKomponen.js';

const penyimpananTiruan = () => {
  const isi = new Map();
  return {
    getItem: (k) => isi.get(k) ?? null,
    setItem: (k, v) => isi.set(k, String(v)),
    removeItem: (k) => isi.delete(k),
    clear: () => isi.clear(),
  };
};

let m;
const aksiRedux = [];

before(async () => {
  globalThis.localStorage = penyimpananTiruan();
  globalThis.sessionStorage = penyimpananTiruan();
  globalThis.window = { location: { pathname: '/login', href: '' } };
  m = await muatModulUji({
    kunci: 'src/utils/hasilTidakPasti.js',
    keluar: 'src/hooks/useLogout.js',
    http: 'src/utils/axiosInstance.js',
    masuk: 'src/views/authentication/authForms/AuthLogin.jsx',
  }, {
    tiruan: {
      '(^|/)store/Store$': `
        export const store = { getState: () => globalThis.__uji.state, dispatch: (a) => globalThis.__uji.dispatch(a) };
        export const persistor = { purge: async () => {} };
      `,
      '(^|/)Alerts$': 'export default function Alerts() { return null; }',
      'DummyAkunHint$': 'export default function DummyAkunHint() { return null; }',
    },
  });
});

const isiKunciAkunA = () => {
  const p = m.kunci.penyimpanKunciHasilTidakPasti;
  p.pasang('murid:tambah', { pesan: 'belum pasti', konteks: { nama: 'Ahmad Sekolah A' } });
  return p;
};

beforeEach(() => {
  aksiRedux.length = 0;
  globalThis.__uji = {
    state: { user: { accessToken: null, deviceId: 'd' } },
    dispatch: (a) => aksiRedux.push(a),
    navigate: () => {},
    queryClient: { clear: () => {} },
    location: { pathname: '/login', search: '' },
  };
});

test('keluar lewat useLogout mengosongkan kunci', async () => {
  const p = isiKunciAkunA();
  let keluar;
  renderDangkal(() => { keluar = m.keluar.default(); return null; });
  await keluar();
  assert.equal(p.ambil('murid:tambah'), null);
});

test('keluar paksa karena 401 mengosongkan kunci, juga saat sudah di halaman login', async () => {
  const p = isiKunciAkunA();
  const http = m.http.default;
  await assert.rejects(http.get('/api/v1/apa-saja', {
    adapter: async (config) => { throw Object.assign(new Error('401'), { config, response: { status: 401, data: {} } }); },
  }));
  assert.equal(p.ambil('murid:tambah'), null);
  assert.ok(aksiRedux.some((a) => a.type === 'user/clearUser'));
});

test('keluar paksa karena token kedaluwarsa mengosongkan kunci', async () => {
  const p = isiKunciAkunA();
  globalThis.__uji.state = { user: { accessToken: 'bukan-jwt' } };
  await assert.rejects(m.http.default.get('/api/v1/apa-saja'));
  assert.equal(p.ambil('murid:tambah'), null);
});

const jwtTiruan = (isi) => `x.${Buffer.from(JSON.stringify(isi)).toString('base64url')}.y`;

const kirimLogin = async (jawab) => {
  m.http.default.defaults.adapter = jawab;
  const r = renderDangkal(m.masuk.default, {});
  const isian = (id) => cariSemua(r.render(), (el) => el.props.id === id)[0];
  isian('email').props.onChange({ target: { value: 'b@sekolah.sch.id' } });
  isian('password').props.onChange({ target: { value: 'rahasia123' } });
  const form = cariSemua(r.render(), (el) => el.props.component === 'form')[0];
  await form.props.onSubmit({ preventDefault: () => {} });
};

test('masuk sebagai akun lain mengosongkan kunci sebelum sesi baru dipasang', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const p = isiKunciAkunA();
  let saatSetUser;
  globalThis.__uji.dispatch = (a) => {
    aksiRedux.push(a);
    if (a.type === 'user/setUser') saatSetUser = p.ambil('murid:tambah');
  };
  await kirimLogin(async (config) => ({
    config,
    status: 200,
    headers: {},
    data: { accessToken: jwtTiruan({ userId: 20, name: 'Admin B', role: 'admin sekolah', exp: 4102444800 }) },
  }));
  assert.ok(aksiRedux.some((a) => a.type === 'user/setUser'));
  assert.equal(saatSetUser, null);
  assert.equal(p.ambil('murid:tambah'), null);
});

test('percobaan masuk yang gagal (sesi dikosongkan) juga mengosongkan kunci', async () => {
  const p = isiKunciAkunA();
  await kirimLogin(async (config) => {
    throw Object.assign(new Error('401'), { config, response: { status: 401, data: { msg: 'salah' } } });
  });
  assert.equal(p.ambil('murid:tambah'), null);
});

test('halaman login dengan ?expired mengosongkan kunci', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const p = isiKunciAkunA();
  globalThis.__uji.location = { pathname: '/login', search: '?expired=true' };
  renderDangkal(m.masuk.default, {});
  assert.equal(p.ambil('murid:tambah'), null);
});

test('jawaban permintaan sesi lama tidak memasang kunci pada sesi baru', () => {
  const { penyimpanKunciHasilTidakPasti: p, catatHasilMutasiPadaKunci, OPSI_MUTASI_TANPA_JEDA } = m.kunci;
  const { sesiKunci } = OPSI_MUTASI_TANPA_JEDA.onMutate();
  p.bersihkan();
  catatHasilMutasiPadaKunci({
    kunci: 'murid:tambah', hasilTidakPasti: true, pesan: 'x', konteks: { nama: 'Ahmad Sekolah A' }, sesi: sesiKunci,
  });
  assert.equal(p.ambil('murid:tambah'), null);
  // Jawaban pasti dari sesi lama juga tidak boleh melepas kunci milik sesi baru.
  p.pasang('murid:tambah', { pesan: 'milik B' });
  catatHasilMutasiPadaKunci({ kunci: 'murid:tambah', hasilTidakPasti: false, sesi: sesiKunci });
  assert.equal(p.ambil('murid:tambah').pesan, 'milik B');
});

test('muat ulang yang selesai sesudah sesi berganti tidak melepas kunci sesi baru', async () => {
  const { penyimpanKunciHasilTidakPasti: p, muatUlangLaluBukaKunci } = m.kunci;
  p.pasang('admin:2', { pesan: 'milik A' });
  const hasil = await muatUlangLaluBukaKunci({
    kunci: 'admin:2',
    muatUlang: async () => { p.bersihkan(); p.pasang('admin:2', { pesan: 'milik B' }); },
  });
  assert.equal(hasil.berhasil, false);
  assert.equal(p.ambil('admin:2').pesan, 'milik B');
  p.bersihkan();
});
