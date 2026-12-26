// Pengajuan izin mengirim `siswa_id` di badan: penanda pilih anak ikut dikirim bila server mengumumkan fiturnya.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({ pantau: 'src/components/wali-mobile/useMobileWali.js' }, {
    tiruan: {
      'apiMobile$': 'export default { post: async (...a) => { globalThis.__kirim.push(a); return { data: {} }; } };',
      'sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif', userId: 7 });",
    },
  });
});

describe('pengajuan izin', () => {
  const kirim = async (fitur) => {
    let mutasi;
    globalThis.__kirim = [];
    globalThis.__uji = {
      useQuery: () => ({ data: { data: [], meta: { fitur } } }),
      useMutation: (opsi) => { mutasi = opsi; return {}; },
      queryClient: { invalidateQueries: () => {} },
    };
    renderDangkal(() => m.pantau.useAjukanIzin()).render();
    await mutasi.mutationFn('badan');
    return globalThis.__kirim[0];
  };

  it('server yang bisa memilih anak menerima X-Client-Features', async () => {
    const [url, badan, opsi] = await kirim(['wali-pilih-anak-v1']);
    assert.match(url, /\/perizinan$/);
    assert.equal(badan, 'badan');
    assert.deepEqual(opsi.headers, { 'X-Client-Features': 'wali-pilih-anak-v1' });
  });

  it('server lama: tanpa header, seperti semula', async () => {
    assert.equal((await kirim([]))[2], undefined);
    assert.equal((await kirim(undefined))[2], undefined);
  });
});
