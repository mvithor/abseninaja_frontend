// Masuk web sebagai guru yang hanya memegang `guru_arsip`, lalu muat ulang dan pergantian konteks.
// Yang dipakai sungguhan: AuthLogin, userSlice, registri portal, dan ProtectedRoute.
import { Buffer } from 'node:buffer';
import { before, beforeEach, describe, it, mock } from 'node:test';
import { setImmediate as giliranBerikut } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, namaElemen, renderDangkal } from '../../../utils/ujiKomponen.js';

const jwt = (isi) => `x.${Buffer.from(JSON.stringify(isi)).toString('base64url')}.y`;
const klaim = (lain = {}) => ({
  userId: 7, name: 'Guru Uji', role: 'pegawai', personas: [], isKepalaJurusan: false, isGuruMapel: false,
  exp: 4102444800, ...lain,
});
const ARSIP = { kode: 'guru_arsip', label: 'Guru Arsip', portal: '/dashboard/guru-arsip', tahun_ajaran_id: null };
const MAPEL = { kode: 'guru_mapel', label: 'Guru Mapel', portal: '/dashboard/guru-sekolah', tahun_ajaran_id: null };

let m;
let navigasi;
let jawab;

before(async () => {
  m = await muatModulUji({
    toko: 'src/store/Store',
    aksi: 'src/store/apps/user/userSlice',
    masuk: 'src/views/authentication/authForms/AuthLogin.jsx',
    pagar: 'src/components/protected-route/ProtectedRoutes.jsx',
    portal: 'src/portals/registry.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { post: (u, d) => globalThis.__uji.post(u, d), get: () => new Promise(() => {}) };',
      '(^|/)store/Store$': `
        import { configureStore } from '@reduxjs/toolkit';
        import user from 'src/store/apps/user/userSlice';
        export const store = configureStore({ reducer: { user } });
      `,
      '(^|/)Alerts$': 'export default function Alerts() { return null; }',
      'DummyAkunHint$': 'export default function DummyAkunHint() { return null; }',
    },
  });
});

const dispatch = (aksi) => m.toko.store.dispatch(aksi);
const sesi = () => m.toko.store.getState().user;

beforeEach(() => {
  dispatch(m.aksi.clearUser());
  navigasi = [];
  globalThis.__uji = {
    get state() { return m.toko.store.getState(); },
    dispatch,
    navigate: (...a) => navigasi.push(a),
    queryClient: new QueryClient(),
    location: { pathname: '/login', search: '' },
    useQuery: () => ({ data: undefined, isLoading: false }),
    post: async () => ({ data: jawab }),
  };
});

/** Isi form, kirim, lalu majukan jeda "Mengarahkan...". Mengembalikan pesan galat yang tampil. */
async function masuk(data) {
  jawab = data;
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const h = renderDangkal(m.masuk.default);
    const kolom = (id) => cariSemua(h.render(), (el) => el.props.id === id)[0];
    kolom('email').props.onChange({ target: { value: 'guru@uji.test' } });
    kolom('password').props.onChange({ target: { value: 'rahasia-uji' } });
    const form = cariSemua(h.render(), (el) => el.props.component === 'form')[0];
    await form.props.onSubmit({ preventDefault: () => {} });
    for (let i = 0; i < 5; i += 1) await giliranBerikut();
    mock.timers.tick(2000);
    return cariNama(h.render(), 'Alerts')?.props.error ?? '';
  } finally {
    mock.timers.reset();
  }
}

/** Hasil pagar portal pada `pathname`: tujuan pengalihan, atau `null` bila halaman dirender. */
function pagar(requirePortal, pathname) {
  globalThis.__uji.location = { pathname, search: '' };
  const pohon = renderDangkal(m.pagar.default, { allowedRoles: ['pegawai'], requirePortal }).render();
  if (namaElemen(pohon) === 'Outlet') return null;
  assert.equal(namaElemen(pohon), 'Navigate', 'pagar tidak boleh menghasilkan layar kosong');
  return pohon.props.to;
}

describe('login guru yang hanya memegang guru_arsip', () => {
  it('masuk dan mendarat di /dashboard/guru-arsip', async () => {
    const galat = await masuk({ accessToken: jwt(klaim()), daftarPersona: [ARSIP] });
    assert.equal(galat, '');
    assert.equal(sesi().isLoggedIn, true);
    assert.deepEqual(sesi().personas, []);
    assert.equal(sesi().isGuruMapel, false);
    assert.deepEqual(navigasi, [['/dashboard/guru-arsip']]);
  });

  it('pegawai tanpa persona apa pun tetap ditolak tanpa sesi', async () => {
    const galat = await masuk({ accessToken: jwt(klaim()), daftarPersona: [] });
    assert.match(galat, /belum memiliki akses ke dashboard/);
    assert.equal(sesi().accessToken, null);
    assert.deepEqual(navigasi, []);
  });

  it('server lama tanpa daftarPersona: klaim guru_arsip pada token tidak membuka apa pun', async () => {
    const galat = await masuk({ accessToken: jwt(klaim({ personas: ['guru_arsip'] })) });
    assert.match(galat, /belum memiliki akses ke dashboard/);
    assert.equal(sesi().accessToken, null);
  });

  it('guru mapel tetap mendarat di portal Guru', async () => {
    await masuk({ accessToken: jwt(klaim({ personas: ['guru_mapel'], isGuruMapel: true })), daftarPersona: [MAPEL] });
    assert.deepEqual(navigasi, [['/dashboard/guru-sekolah']]);
  });
});

describe('akses bertahan dan berpindah tanpa login ulang', () => {
  beforeEach(async () => { await masuk({ accessToken: jwt(klaim()), daftarPersona: [ARSIP] }); });

  it('muat ulang halaman: sesi yang disimpan lalu dibaca lagi tetap membuka Arsip', () => {
    // redux-persist menyimpan slice sebagai JSON dan menggantinya utuh saat REHYDRATE.
    const tersimpan = JSON.parse(JSON.stringify(sesi()));
    assert.equal(m.portal.getDefaultPortal(tersimpan).path, '/dashboard/guru-arsip');
    assert.equal(pagar('guru-arsip', '/dashboard/guru-arsip'), null);
  });

  it('konteks berpindah guru_arsip ke guru_mapel lalu kembali, tanpa putaran', () => {
    dispatch(m.aksi.setDaftarPersona([MAPEL]));
    assert.equal(pagar('guru-arsip', '/dashboard/guru-arsip'), '/dashboard/guru-sekolah');
    assert.equal(pagar('guru', '/dashboard/guru-sekolah'), null);

    dispatch(m.aksi.setDaftarPersona([ARSIP]));
    assert.equal(pagar('guru', '/dashboard/guru-sekolah/perangkat-ajar'), '/dashboard/guru-arsip');
    assert.equal(pagar('guru-arsip', '/dashboard/guru-arsip'), null);
  });

  it('jawaban konteks yang bukan daftar tidak menghapus akses', () => {
    dispatch(m.aksi.setDaftarPersona(undefined));
    assert.equal(pagar('guru-arsip', '/dashboard/guru-arsip'), null);
  });
});

describe('data sekolah dari respons login (SS-W)', () => {
  const KEPSEK = { kode: 'kepala_sekolah', label: 'Kepala Sekolah', portal: '/dashboard/kepala-sekolah', tahun_ajaran_id: null };
  const tokenKepsek = () => jwt(klaim({ personas: ['kepala_sekolah'] }));

  it('nama sekolah, bentuk pendidikan, dan fitur aktif disimpan di sesi lewat form login sungguhan', async () => {
    const galat = await masuk({
      accessToken: tokenKepsek(), daftarPersona: [KEPSEK], sekolahId: 12, sekolahNama: ' MTs Contoh ', bentukPendidikan: 'MTs', fiturAktif: ['lad', 'presensi_pegawai'],
    });
    assert.equal(galat, '');
    assert.equal(sesi().sekolahNama, 'MTs Contoh');
    assert.equal(sesi().bentukPendidikan, 'MTs');
    assert.deepEqual(sesi().fiturAktif, ['lad', 'presensi_pegawai']);
    assert.deepEqual(navigasi, [['/dashboard/kepala-sekolah']]);
  });

  it('server lama tanpa ketiga bidang: login tetap berhasil dengan nilai cadangan', async () => {
    const galat = await masuk({ accessToken: tokenKepsek(), daftarPersona: [KEPSEK] });
    assert.equal(galat, '');
    assert.equal(sesi().isLoggedIn, true);
    assert.deepEqual([sesi().sekolahNama, sesi().bentukPendidikan, sesi().fiturAktif], [null, null, []]);
  });

  it('akun tanpa sekolah (null, null, []) dan bentuk asing tidak memecahkan login', async () => {
    await masuk({ accessToken: tokenKepsek(), daftarPersona: [KEPSEK], sekolahNama: null, bentukPendidikan: 'XYZ', fiturAktif: [] });
    assert.equal(sesi().isLoggedIn, true);
    assert.deepEqual([sesi().sekolahNama, sesi().bentukPendidikan, sesi().fiturAktif], [null, 'XYZ', []]);
  });

  it('login berikutnya tanpa bidang itu tidak mewarisi sekolah akun sebelumnya', async () => {
    await masuk({ accessToken: tokenKepsek(), daftarPersona: [KEPSEK], sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs', fiturAktif: ['presensi_pegawai'] });
    await masuk({ accessToken: tokenKepsek(), daftarPersona: [KEPSEK] });
    assert.deepEqual([sesi().sekolahNama, sesi().bentukPendidikan, sesi().fiturAktif], [null, null, []]);
  });
});
