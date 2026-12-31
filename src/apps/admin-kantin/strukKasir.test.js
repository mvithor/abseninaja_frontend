// P3-3: struk sesudah bayar memakai nama murid dan unit yang sedang dipilih.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, ketik, mutasiTiruan, satu, semua, tombol, tunggu } from './ujiKantin.js';

const ID = '11111111-2222-4333-8444-555555555555';
let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    pos: 'src/views/apps/admin-kantin/KasirPosPage.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

test('struk sesudah bayar membawa murid yang dipilih dan unit kantin walau jawaban server tidak memuatnya', async () => {
  const murid = { id: ID, nama: 'Ani', nis: '001', status: 'aktif' };
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { profil: { kantin: { nama_kantin: 'Kantin Timur' } }, unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useInfiniteQuery: () => ({
      data: { pages: [{ items: [{ id: 1, nama_menu: 'Nasi', harga: 1000, kategori: 'makanan' }] }] },
    }),
    useQuery: (opsi) => (opsi.queryKey[0] === 'kantin-dompet' && opsi.queryKey[3]?.siswa_id
      ? { data: { siswa: murid, dompet: { saldo: 5000, is_aktif: true, punya_pin: true }, pemakaian_hari_ini: 0 } }
      : { data: undefined }),
    http: async () => ({ data: { data: { transaksi: { id: 9, kode_transaksi: 'BLJ-9', nominal: 1000 } } } }),
  };
  const r = renderDangkal(m.pos.default, {});
  satu(r, 'Autocomplete').props.onChange(null, { id: ID });
  semua(r.render(), 'CardActionArea')[0].props.onClick();
  tombol(r, 'Bayar Sekarang (Verifikasi PIN)').props.onClick();
  ketik(r, 'pin_checkout', '012345');
  cariSemua(r.render(), (el) => el.props.component === 'form'
    && cariSemua(el, (anak) => anak.props.id === 'pin_checkout').length > 0)[0]
    .props.onSubmit({ preventDefault: () => {} });
  await tunggu();

  const { transaksi } = satu(r, 'StrukTransaksiDialog').props;
  assert.equal(transaksi.kode_transaksi, 'BLJ-9');
  assert.equal(transaksi.siswa.nama, 'Ani');
  assert.equal(transaksi.siswa.nis, '001');
  assert.equal(transaksi.kantin.nama_kantin, 'Kantin Timur');
});
