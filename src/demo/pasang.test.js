// Sambungan adapter demo ke klien HTTP asli (`axiosInstance`, `apiMobile`, `klienVerifikasi`): dijawab dari rekaman,
// baik `VITE_API_URL` terisi maupun kosong. Host API uji tidak ada, jadi permintaan yang lolos ke jaringan akan gagal
// tanpa `response`.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji } from '../utils/ujiKomponen.js';

const SUMBER_TIRUAN = `
import { buatToko } from 'src/demo/adapter.js';
import { sumberContoh } from 'src/demo/uji/contoh.js';
export const sumber = sumberContoh();
export const toko = buatToko(sumber);
export const tanganiTulis = null;
`;

const muat = (env) => muatModulUji(
  {
    pasang: 'src/demo/pasang.js',
    web: 'src/utils/axiosInstance.js',
    mobile: 'src/components/wali-mobile/apiMobile.js',
    verifikasi: 'src/apps/verifikasi-dokumen/apiVerifikasiDokumen.js',
    toko: 'src/demo/sumber.js',
  },
  {
    env,
    tiruan: {
      '(^|/)sumber\\.js$': SUMBER_TIRUAN,
      'LapisanDemo\\.jsx$': 'export default function LapisanDemo() { return null; }',
      '(^|/)store/Store$': "export const store = { getState: () => ({ user: { accessToken: globalThis.__token ?? null } }), dispatch: () => {} };",
    },
  },
);

describe('pasangDemo pada klien HTTP aplikasi', () => {
  for (const [keadaan, env] of [['terisi', { VITE_API_URL: 'http://api.tidak-ada.invalid' }], ['kosong', { VITE_API_URL: undefined }]]) {
    it(`VITE_API_URL ${keadaan}: tiga klien dijawab rekaman, tulisan ditolak`, async () => {
      globalThis.__token = null;
      const m = await muat(env);
      m.pasang.pasangDemo({ getState: () => ({ user: { accessToken: globalThis.__token } }) });
      const web = m.web.default;

      const login = await web.post('/api/v1/login', { email: 'guru@demo.example.com', password: 'demo' });
      globalThis.__token = login.data.accessToken;
      // Interceptor asli menempelkan token tiruan (belum kedaluwarsa) dan adapter memakai rekaman perannya.
      assert.deepEqual((await web.get('/api/v1/daftar', { params: { b: 2, a: 1 } })).data.data, [1, 2]);
      await assert.rejects(web.put('/api/v1/lain', {}), (e) => e.response.data.msg === 'Mode demo: tidak disimpan');

      const mobile = m.mobile.default;
      const masukMobile = await mobile.post('/api/v1/mobile/auth/login', { email: 'guru@demo.example.com', password: 'demo' });
      assert.ok(masukMobile.data.accessToken);
      await assert.rejects(
        mobile.get('/api/v1/mobile/wali-siswa/anak', { headers: { Authorization: `Bearer ${masukMobile.data.accessToken}` } }),
        (e) => e.response.status === 404,
      );

      const cek = await m.verifikasi.periksaDokumen('PA/1', 'ABCDABCDABCD');
      assert.equal(cek.jenis, 'tidak-ditemukan');
      assert.equal(typeof m.verifikasi.klienVerifikasi.defaults.adapter, 'function');
    });
  }
});
