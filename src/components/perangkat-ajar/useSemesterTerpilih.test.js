// Daftar semester yang tertahan tanpa jaringan harus bisa dibedakan dari "belum ada semester".
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    { hook: 'src/components/perangkat-ajar/useSemesterTerpilih.js' },
    { tiruan: { 'utils/axiosInstance$': 'export default { get: async () => ({ data: {} }) };' } },
  );
});

const hasil = (kueri) => {
  globalThis.__uji = { searchParams: [new URLSearchParams(), () => {}], useQuery: () => kueri };
  let nilai;
  renderDangkal(() => { nilai = m.hook.useSemesterTerpilih('/api'); return null; });
  return nilai;
};

describe('useSemesterTerpilih', () => {
  it('luring hanya saat kueri ditahan dan belum punya daftar', () => {
    assert.equal(hasil({ data: undefined, fetchStatus: 'paused', isLoading: false }).luring, true);
    assert.equal(hasil({ data: [{ id: 's-1', is_aktif: true }], fetchStatus: 'paused' }).luring, false);
    assert.equal(hasil({ data: undefined, fetchStatus: 'fetching', isLoading: true }).luring, false);
  });
});
