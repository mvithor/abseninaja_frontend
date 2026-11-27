// Perilaku sambungan layar ubah semester (HIGH-2, MEDIUM-B3 N8): batas "daftar tahun ajaran segar" ditetapkan sekali saat
// layar dipasang, sehingga jawaban sesudahnya membuka form.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    { layar: 'src/views/apps/admin-sekolah/semester-ajaran/SemesterAjaranEdit.jsx' },
    {
      tiruan: {
        '(^|/)axiosInstance$': 'export default {};',
        '(^|/)Alerts$': 'export default function Alerts() { return null; }',
        '(^|/)usePotretFormEdit$': `
          export default function usePotretFormEdit() {
            return { potret: { id: 's1', versi: 1, data: { id: 's1' } }, status: 'siap', galat: null, cobaLagi: () => {} };
          }
        `,
      },
    },
  );
});

describe('SemesterAjaranEdit menunggu daftar tahun ajaran yang dimuat sesudah dipasang', () => {
  it('cache lama tidak membuka form; jawaban baru membukanya', () => {
    const cache = { dataUpdateCount: 2, errorUpdateCount: 0 };
    let kueri = { status: 'success', fetchStatus: 'fetching', data: [] };
    globalThis.__uji = {
      params: { id: 's1' },
      queryClient: { getQueryState: () => ({ ...cache }) },
      useQuery: () => kueri,
    };
    const r = renderDangkal(m.layar.default);
    const form = () => cariSemua(r.render(), (_el, n) => n === 'IsiSemesterAjaranEdit').length;
    assert.equal(form(), 0, 'sedang memuat');
    kueri = { ...kueri, fetchStatus: 'idle' };
    assert.equal(form(), 0, 'hanya cache lama');
    cache.dataUpdateCount = 3;
    assert.equal(form(), 1, 'jawaban sesudah dipasang');
  });
});
