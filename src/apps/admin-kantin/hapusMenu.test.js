// P3-2: hapus menu dengan ketukan ganda hanya satu permintaan, dan tidak diantre saat luring.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, mutasiTiruan, satu, tunggu } from './ujiKantin.js';

let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    halaman: 'src/views/apps/admin-kantin/MenuKantinPage.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

test('dua ketukan Hapus Menu menjadi satu DELETE', async () => {
  const terkirim = [];
  const opsiDipakai = [];
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: (opsi) => { opsiDipakai.push(opsi); return mutasiTiruan(opsi); },
    useQuery: () => ({ data: undefined }),
    http: async (permintaan) => {
      terkirim.push(permintaan);
      return { data: { msg: 'Menu dihapus.' } };
    },
  };
  const r = renderDangkal(m.halaman.default, {});
  satu(r, 'MenuTable').props.onHapus({ id: 7, nama_menu: 'Nasi' });
  const { onKonfirmasi } = satu(r, 'DialogKonfirmasi').props;
  onKonfirmasi();
  onKonfirmasi();
  await tunggu();
  assert.equal(terkirim.length, 1);
  assert.equal(terkirim[0].metode, 'delete');

  const hapus = opsiDipakai.find((opsi) => !opsi.mutationKey);
  assert.equal(hapus.networkMode, 'always');
  assert.equal(hapus.retry, false);
});
