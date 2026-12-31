// Sesudah gabung gelombang 2: keluar akun mengosongkan keadaan salin semester (cache kueri dan mutasi) bersama kunci hasil
// belum pasti milik layar murid, wali, dan admin; jawaban penyalinan akun lama yang terlambat tidak menghidupkannya lagi.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient } from '@tanstack/react-query';
import { muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';
import { OPSI_MUTASI_SALIN, keadaanAwalSalin, kunciKueriPratinjau, kunciMutasiSalin } from './salinSemester.js';

const TARGET = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SUMBER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

let m;
before(async () => {
  const penyimpanan = () => ({ getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {} });
  globalThis.localStorage = penyimpanan();
  globalThis.sessionStorage = penyimpanan();
  globalThis.window = { location: { pathname: '/dashboard', href: '' } };
  m = await muatModulUji(
    { kunci: 'src/utils/hasilTidakPasti.js', keluar: 'src/hooks/useLogout.js' },
    {
      tiruan: {
        '(^|/)axiosInstance$': 'export default { delete: async () => {} };',
        '(^|/)store/Store$': 'export const persistor = { purge: async () => {} };',
      },
    },
  );
});

describe('keluar akun sesudah gabung gelombang 2', () => {
  it('penyalinan berjalan, pratinjau, dan kunci hasil belum pasti tidak terbawa ke akun berikutnya', async () => {
    const qc = new QueryClient();
    globalThis.__uji = { queryClient: qc, state: { user: {} }, dispatch: () => {}, navigate: () => {} };
    qc.setQueryData(kunciKueriPratinjau(TARGET, SUMBER, 1), { sumber_id: SUMBER });
    let selesaikan;
    const pengamat = new MutationObserver(qc, {
      ...OPSI_MUTASI_SALIN,
      mutationKey: kunciMutasiSalin(TARGET),
      mutationFn: () => new Promise((resolve) => { selesaikan = resolve; }),
    });
    const berjalan = pengamat.mutate({ targetId: TARGET, badan: { sumber_id: SUMBER } });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const kunci = m.kunci.penyimpanKunciHasilTidakPasti;
    kunci.pasang('murid:tambah', { pesan: 'belum pasti' });
    assert.equal(qc.isMutating({ mutationKey: kunciMutasiSalin(TARGET) }), 1);

    let keluar;
    renderDangkal(() => { keluar = m.keluar.default(); return null; });
    await keluar();
    selesaikan({ status: 201, data: {} });
    await berjalan;

    assert.equal(kunci.ambil('murid:tambah'), null);
    assert.equal(qc.getQueryCache().getAll().length, 0);
    assert.equal(qc.getMutationCache().getAll().length, 0);
    assert.equal(keadaanAwalSalin(qc.isMutating({ mutationKey: kunciMutasiSalin(TARGET) }) > 0).langkah, 'sumber');
  });
});
