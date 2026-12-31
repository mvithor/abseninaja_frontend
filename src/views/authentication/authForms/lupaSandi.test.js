// "Lupa sandi?" di halaman masuk hanya menampilkan petunjuk: tanpa form dan tanpa panggilan API.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

const PETUNJUK = 'Hubungi admin sekolah untuk mengatur ulang sandi';

let m;
before(async () => {
  m = await muatModulUji(
    { login: 'src/views/authentication/authForms/AuthLogin.jsx' },
    {
      tiruan: {
        'utils/axiosInstance$': `const catat = async (...a) => { globalThis.__uji.api.push(a); return { data: {} }; };
          export default { get: catat, post: catat, put: catat };`,
        'wali-mobile/apiMobile$': 'export const siapkanSesiPemantauan = async () => {};',
        'wali-mobile/sesiMobile$': 'export const potretSesiMobile = () => null;',
        'utils/deviceId$': "export const ambilDeviceId = () => 'perangkat-uji';",
      },
    },
  );
});

describe('halaman masuk: lupa sandi', () => {
  it('petunjuk tampil sesudah "Lupa sandi?" ditekan, tanpa form baru dan tanpa panggilan API', () => {
    globalThis.__uji = { api: [], queryClient: { clear: () => {} }, state: { user: {} } };
    const layar = renderDangkal(m.login.default, { title: 'Masuk' });
    const tombol = () => cariSemua(layar.render(), (el) => el.props.children === 'Lupa sandi?')[0];
    const jumlahForm = () => cariSemua(layar.render(), (el) => el.props.component === 'form').length;

    assert.ok(tombol(), 'tombol "Lupa sandi?" harus ada');
    assert.equal(tombol().props.type, 'button', 'tidak boleh mengirim form masuk');
    assert.equal(tombol().props['aria-expanded'], false);
    assert.doesNotMatch(teksPohon(layar.render()), new RegExp(PETUNJUK));

    tombol().props.onClick();
    assert.equal(tombol().props['aria-expanded'], true);
    assert.match(teksPohon(layar.render()), new RegExp(PETUNJUK));
    assert.equal(jumlahForm(), 1);
    assert.deepEqual(globalThis.__uji.api, []);

    tombol().props.onClick();
    assert.doesNotMatch(teksPohon(layar.render()), new RegExp(PETUNJUK));
  });
});
