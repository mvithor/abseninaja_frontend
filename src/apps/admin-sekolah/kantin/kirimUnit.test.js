// Tinjauan P3-2: tambah atau ubah unit kantin dengan ketukan ganda hanya satu permintaan.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, mutasiTiruan, satu, tunggu } from '../../admin-kantin/ujiKantin.js';

let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    unit: 'src/views/apps/admin-sekolah/kantin/UnitKantinPage.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

test('dua ketukan Simpan Unit menjadi satu permintaan; sesudah dijawab boleh lagi', async () => {
  const terkirim = [];
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useQuery: () => ({ data: undefined }),
    http: async (permintaan) => {
      terkirim.push(permintaan);
      return { data: { msg: 'Berhasil.' } };
    },
  };
  const r = renderDangkal(m.unit.default, {});
  const { onSimpan } = satu(r, 'UnitKantinFormDialog').props;
  onSimpan({ nama_kantin: 'Kantin A' });
  onSimpan({ nama_kantin: 'Kantin A' });
  await tunggu();
  assert.deepEqual(terkirim.map((p) => p.metode), ['post']);
  onSimpan({ nama_kantin: 'Kantin B' });
  await tunggu();
  assert.equal(terkirim.length, 2);
});
