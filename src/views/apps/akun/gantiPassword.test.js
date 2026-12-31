// Sandi lama salah: server baru menjawab 422 SANDI_LAMA_SALAH (server lama 401). Keduanya harus tampil di form.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { adalahGalat401Bisnis } from '../../../utils/galatSesi.js';

let m;
before(async () => {
  m = await muatModulUji(
    { ganti: 'src/views/apps/akun/GantiPassword.jsx' },
    { tiruan: { 'utils/axiosInstance$': 'export default {};' } },
  );
});

const gagal = (status, data) => {
  let mutasi;
  globalThis.__uji = {
    useMutation: (opsi) => {
      mutasi = opsi;
      return { mutate: () => {}, isPending: false };
    },
  };
  const layar = renderDangkal(m.ganti.default);
  mutasi.onError({ config: { url: '/api/v1/auth/ganti-sandi' }, response: { status, data } });
  return cariNama(layar.render(), 'Alerts').props.error;
};

describe('GantiPassword: sandi lama salah', () => {
  it('422 menampilkan msg server', () => {
    assert.equal(gagal(422, { kode: 'SANDI_LAMA_SALAH', msg: 'Sandi lama tidak cocok.' }), 'Sandi lama tidak cocok.');
  });

  it('422 tanpa msg dan 401 server lama tetap memakai kalimat klien', () => {
    assert.equal(gagal(422, { kode: 'SANDI_LAMA_SALAH' }), 'Sandi lama salah.');
    assert.equal(gagal(401, { kode: 'SANDI_LAMA_SALAH', msg: 'teks server' }), 'Sandi lama salah.');
  });

  it('401 server lama tetap tidak mengeluarkan pengguna', () => {
    const galat = { config: { url: '/api/v1/auth/ganti-sandi' }, response: { status: 401, data: { kode: 'SANDI_LAMA_SALAH' } } };
    assert.equal(adalahGalat401Bisnis(galat), true);
  });
});
