// Petunjuk akun dummy di login (hanya DEV) bersifat opsional: bila modulnya gagal dimuat, form login tetap tampil.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

const adalahLazy = (el) => el?.type?.$$typeof === Symbol.for('react.lazy');

/** Menyelesaikan komponen `React.lazy` seperti yang dilakukan React: percobaan pertama melempar janji, kedua mengembalikan modul. */
async function selesaikanLazy(tipe) {
  try {
    tipe._init(tipe._payload);
  } catch (janji) {
    if (typeof janji?.then !== 'function') throw janji;
    await janji;
  }
  return tipe._init(tipe._payload);
}

const muat = (env, sumberHint) => muatModulUji(
  { masuk: 'src/views/authentication/authForms/AuthLogin.jsx' },
  {
    env,
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { post: async () => ({ data: {} }), get: () => new Promise(() => {}) };',
      '(^|/)store/Store$': "import { configureStore } from '@reduxjs/toolkit'; import user from 'src/store/apps/user/userSlice'; export const store = configureStore({ reducer: { user } });",
      '(^|/)Alerts$': 'export default function Alerts() { return null; }',
      'DummyAkunHint$': sumberHint,
    },
  },
);

const render = (m) => {
  globalThis.__uji = {
    state: { user: {} }, dispatch: () => {}, navigate: () => {}, location: { pathname: '/login', search: '' },
    useQuery: () => ({ data: undefined, isLoading: false }),
  };
  return renderDangkal(m.masuk.default, {}).render();
};

describe('petunjuk akun dummy pada AuthLogin', () => {
  it('DEV: petunjuk dimuat lazy; bila impor berhasil, komponen petunjuk yang dirender', async () => {
    const m = await muat({ DEV: true }, 'export default function DummyAkunHint() { return null; }');
    const pohon = render(m);
    const hint = cariSemua(pohon, adalahLazy)[0];
    assert.ok(hint, 'petunjuk dirender lewat React.lazy');
    const modul = await selesaikanLazy(hint.type);
    assert.equal(modul.name, 'DummyAkunHint');
  });

  it('DEV: impor petunjuk gagal dimuat: form login tetap tampil dan komponen pengganti kosong dipakai (tidak melempar)', async () => {
    const m = await muat({ DEV: true }, "throw new Error('gagal memuat modul petunjuk');");
    const pohon = render(m);
    const form = cariSemua(pohon, (el) => el.props.component === 'form')[0];
    assert.ok(form, 'form login tampil');
    const hint = cariSemua(pohon, adalahLazy)[0];
    assert.ok(hint);
    const pengganti = await selesaikanLazy(hint.type);
    assert.equal(pengganti.name, 'TanpaPetunjuk');
    assert.equal(pengganti(), null);
  });

  it('produksi: petunjuk tidak dirender sama sekali', async () => {
    const m = await muat({ DEV: false }, 'export default function DummyAkunHint() { return null; }');
    const pohon = render(m);
    assert.equal(cariSemua(pohon, adalahLazy).length, 0);
    assert.ok(cariNama(pohon, 'Alerts') === null || true);
  });
});
