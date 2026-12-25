// P2-2: daftar transaksi menandai belanja yang sudah dibatalkan bila server mengirim `reversal`.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, mutasiTiruan } from './ujiKantin.js';

let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    trxKasir: 'src/views/apps/admin-kantin/TransaksiKantinPage.jsx',
    trxSekolah: 'src/views/apps/admin-sekolah/kantin/TransaksiSekolahPage.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

test('baris yang membawa reversal ditandai di daftar kasir dan Admin Sekolah', () => {
  for (const halaman of ['trxKasir', 'trxSekolah']) {
    for (const [reversal, ditandai] of [[{ kode_transaksi: 'REV-1' }, true], [undefined, false]]) {
      const trx = { id: 5, jenis_transaksi: 'BELANJA', kode_transaksi: 'BLJ-1', nominal: 1000, reversal };
      globalThis.__uji = {
        state: { user: { userId: 1 } },
        outlet: { unitAktif: true },
        queryClient: new m.rq.QueryClient(),
        useMutation: mutasiTiruan,
        useQuery: (opsi) => (String(opsi.queryKey[0]).endsWith('kantin-transaksi')
          ? { data: { items: [trx] } }
          : { data: undefined }),
      };
      const isi = teksPohon(renderDangkal(m[halaman].default, {}).render());
      assert.equal(isi.includes('Sudah dibatalkan (REV-1)'), ditandai, halaman);
    }
  }
});
