// S11: katalog kasir tidak berhenti di 100 menu; cari dan kategori di server, halaman berikutnya dimuat saat diminta.
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, mutasiTiruan, semua, tunggu } from './ujiKantin.js';

let m;
let terkirim;
let opsiMenu;
let hasilMenu;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    pos: 'src/views/apps/admin-kantin/KasirPosPage.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

const menu = (id) => ({ id, nama_menu: `Menu ${id}`, harga: 1000, kategori: 'makanan', is_tersedia: true });
const halaman = (nomor, dari, sampai, total) => ({
  items: Array.from({ length: sampai - dari + 1 }, (_, i) => menu(dari + i)),
  pagination: { page: nomor, limit: 100, total, total_halaman: Math.ceil(total / 100) },
});

beforeEach(() => {
  terkirim = [];
  opsiMenu = null;
  hasilMenu = { data: { pages: [halaman(1, 1, 100, 101)] }, hasNextPage: true };
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { profil: { kantin: {} }, unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useQuery: () => ({ data: undefined }),
    useInfiniteQuery: (opsi) => { opsiMenu = opsi; return hasilMenu; },
    http: async (permintaan) => {
      terkirim.push(permintaan);
      return { data: { data: halaman(permintaan.params.page, 101, 101, 101) } };
    },
  };
});

const pos = () => renderDangkal(m.pos.default, {});
const namaKartu = (r) => semua(r.render(), 'CardActionArea')
  .map((kartu) => cariSemua(kartu, (el, n) => n === 'Typography' && el.props.variant === 'subtitle2').map(teksPohon).join(''));
const tombolMuat = (r) => semua(r.render(), 'Button').find((el) => teksPohon(el).includes('Muat Menu Lainnya'));
const keranjang = (r) => semua(r.render(), 'DashboardCard').map((el) => el.props.title).find((t) => t?.startsWith('2.'));

test('kata cari dan kategori dikirim ke server per halaman, satu permintaan per halaman', async () => {
  const r = pos();
  await opsiMenu.queryFn({ pageParam: opsiMenu.initialPageParam });
  assert.deepEqual(terkirim.at(-1).params, { is_tersedia: true, limit: 100, page: 1 });

  cariSemua(r.render(), (_el, n) => n === 'SearchButton')[0].props.onChange({ target: { value: '  nasi  ' } });
  cariSemua(r.render(), (el) => el.props.label === 'Minuman' && el.props.clickable)[0].props.onClick();
  r.render();
  r.render();
  await opsiMenu.queryFn({ pageParam: 2 });
  await tunggu();
  assert.deepEqual(terkirim.at(-1).params, { is_tersedia: true, limit: 100, q: 'nasi', kategori: 'minuman', page: 2 });
  assert.ok(opsiMenu.queryKey.some((bagian) => bagian?.q === 'nasi' && bagian?.kategori === 'minuman'));
});

test('halaman berikutnya ada selama nomor halaman di bawah total_halaman', () => {
  pos();
  assert.equal(opsiMenu.getNextPageParam(halaman(1, 1, 100, 101)), 2);
  assert.equal(opsiMenu.getNextPageParam(halaman(2, 101, 101, 101)), undefined);
  assert.equal(opsiMenu.getNextPageParam({ items: [] }), undefined);
});

test('menu ke-101 tampil sesudah dimuat, tanpa menu ganda, dan keranjang tidak hilang saat daftar berganti', () => {
  let diminta = 0;
  hasilMenu.fetchNextPage = () => { diminta += 1; };
  const r = pos();
  assert.equal(namaKartu(r).length, 100);
  semua(r.render(), 'CardActionArea')[0].props.onClick();
  tombolMuat(r).props.onClick();
  assert.equal(diminta, 1);

  // Menu 100 muncul lagi di halaman kedua (daftar berubah di antara dua permintaan).
  hasilMenu = { data: { pages: [halaman(1, 1, 100, 101), halaman(2, 100, 101, 101)] }, hasNextPage: false };
  assert.equal(namaKartu(r).length, 101);
  assert.equal(namaKartu(r).at(-1), 'Menu 101');
  assert.equal(tombolMuat(r), undefined);

  hasilMenu = { data: { pages: [halaman(1, 50, 51, 2)] }, hasNextPage: false };
  assert.deepEqual(namaKartu(r), ['Menu 50', 'Menu 51']);
  assert.equal(keranjang(r), '2. Keranjang Belanja (1)');
});

test('gagal memuat halaman berikutnya tidak menghilangkan menu yang sudah tampil', () => {
  hasilMenu = { ...hasilMenu, isError: true, error: new Error('putus') };
  const r = pos();
  assert.equal(namaKartu(r).length, 100);
  assert.ok(semua(r.render(), 'Alert').some((el) => el.props.severity === 'error'));
  assert.ok(tombolMuat(r));
});
