// 403 DIKELOLA_ABSENINAJA (28.7.1) adalah penolakan satu tindakan, bukan akhir sesi dan bukan penolakan akses LAD:
// pesannya tampil, pengguna tetap masuk, dan halaman LAD tetap ada.
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { buatResponseErrorInterceptor } from '../../utils/axiosInterceptors.js';
import { pesanDariRespons } from './galat.js';

const MSG = 'Pada akun sekolah, daftar murid hanya diisi admin di Abseninaja';
const galat403 = () => Object.assign(new Error('Request failed with status code 403'), {
  isAxiosError: true,
  config: { url: '/api/v1/lad/kelas/1/siswa', headers: { Authorization: 'Bearer token-aktif' } },
  response: { status: 403, headers: {}, data: { msg: MSG, kode: 'DIKELOLA_ABSENINAJA', izin: 'kelola_murid' } },
});

let m;
before(async () => {
  m = await muatModulUji(
    { akses: 'src/apps/guru-lad/useAksesLad.js', impor: 'src/apps/guru-lad/impor/impor.js' },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};', '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = () => {};' } },
  );
});

test('pencegat axios tidak mengeluarkan pengguna dan meneruskan galat apa adanya', async () => {
  let keluar = 0;
  const pencegat = buatResponseErrorInterceptor({
    forceLogout: () => { keluar += 1; }, getAccessToken: () => 'token-aktif', logError: () => {},
  });
  const galat = galat403();
  await assert.rejects(pencegat(galat), (e) => e === galat);
  assert.equal(keluar, 0);
});

test('useAksesLad hanya menilai probe ping: penolakan tindakan tidak mencabut akses', () => {
  const dipakai = [];
  globalThis.__uji = {
    state: { user: { role: 'pegawai' } },
    useQuery: (o) => {
      dipakai.push(o.queryKey);
      return { data: { msg: 'LAD aktif', izin: { buat_kelas: false }, kemampuan: ['sinkron'] }, error: null, isLoading: false };
    },
  };
  let hasil;
  renderDangkal(() => { hasil = m.akses.default(); return null; });
  assert.deepEqual(dipakai, [['lad', 'akses']]);
  assert.equal(hasil.boleh, true);
  assert.equal(hasil.ditolak, false);
  assert.deepEqual(hasil.izin, { buat_kelas: false });
  assert.deepEqual(hasil.kemampuan, ['sinkron']);
});

test('msg server tampil di form kelas dan murid serta di dialog impor', () => {
  assert.equal(pesanDariRespons(galat403().response.data), MSG);
  assert.equal(m.impor.analisisGalatImporBlanko(galat403(), { adalahSimpan: true }).pesan, MSG);
  assert.equal(m.impor.analisisGalatImporBlanko(galat403(), { adalahSimpan: false }).hasilTidakPasti, false);
});
