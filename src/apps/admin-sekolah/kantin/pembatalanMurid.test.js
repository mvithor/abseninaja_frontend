// Admin Sekolah boleh membatalkan belanja murid yang sudah keluar atau tidak aktif; layarnya tidak boleh menahan.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, mutasiTiruan, satu, tombol } from '../../admin-kantin/ujiKantin.js';

let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    halaman: 'src/views/apps/admin-sekolah/kantin/TransaksiSekolahPage.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

test('tombol pembatalan Admin Sekolah tetap ada dan aktif apa pun status muridnya', () => {
  for (const status of ['nonaktif', 'mutasi_keluar', 'alumni']) {
    const trx = {
      id: 5, jenis_transaksi: 'BELANJA', kode_transaksi: 'BLJ-1', nominal: 1000, siswa: { nama: 'Ani', status },
    };
    globalThis.__uji = {
      state: { user: { userId: 1 } },
      queryClient: new m.rq.QueryClient(),
      useMutation: mutasiTiruan,
      useQuery: (opsi) => {
        if (opsi.queryKey[0] === 'admin-sekolah-kantin-transaksi-detail') return { data: trx };
        if (opsi.queryKey[0] === 'admin-sekolah-kantin-transaksi') return { data: { items: [trx] } };
        return { data: undefined };
      },
    };
    const r = renderDangkal(m.halaman.default, {});
    tombol(r, 'Struk').props.onClick();
    const aksi = satu(r, 'StrukTransaksiDialog').props.aksiTambahan;
    assert.equal(typeof aksi.props.onClick, 'function', status);
    assert.ok(!aksi.props.disabled, status);
  }
});
