// Opsi kueri `usePotretFormEdit`: pemakai yang tidak memberi `retry` harus tetap memakai bawaan QueryClient.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;

before(async () => {
  m = await muatModulUji({ potret: 'src/components/berkas/usePotretFormEdit.js' });
});

/** Opsi yang diteruskan hook ke `useQuery`. */
function opsiKueri(argumen) {
  let opsi;
  globalThis.__uji = {
    queryClient: new QueryClient(),
    useQuery: (isi) => {
      opsi = isi;
      return { status: 'pending', fetchStatus: 'fetching', dataUpdatedAt: 0, refetch: () => {} };
    },
  };
  renderDangkal(() => m.potret.default(argumen)).render();
  return opsi;
}

describe('usePotretFormEdit: opsi retry', () => {
  const dasar = { id: 1, queryKey: ['x', 1], queryFn: async () => ({}), mutationKey: ['simpan-edit', 'x', '1'] };

  it('tanpa retry: opsi kueri sama seperti sebelumnya, tanpa kunci retry yang menimpa bawaan', () => {
    assert.deepEqual(opsiKueri(dasar), {
      queryKey: dasar.queryKey, queryFn: dasar.queryFn, refetchOnMount: 'always', staleTime: 0,
    });
  });

  it('retry yang diberikan, termasuk false, diteruskan ke kueri', () => {
    const ulangi = () => false;
    assert.equal(opsiKueri({ ...dasar, retry: ulangi }).retry, ulangi);
    assert.equal(opsiKueri({ ...dasar, retry: false }).retry, false);
  });
});
