// S11: foto menu tampil di kartu kasir dan di daftar menu unit Admin Sekolah, dengan pengganti bila tidak ada.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, mutasiTiruan, semua } from './ujiKantin.js';

const URL_FOTO = 'https://contoh.invalid/nasi.jpg';
const MENU = [
  { id: 1, nama_menu: 'Nasi', harga: 1000, kategori: 'makanan', foto_url: URL_FOTO },
  { id: 2, nama_menu: 'Teh', harga: 500, kategori: 'minuman', foto_url: null },
];
let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    pos: 'src/views/apps/admin-kantin/KasirPosPage.jsx',
    unit: 'src/apps/admin-sekolah/kantin/unit/MenuUnitDialog.jsx',
    foto: 'src/apps/admin-kantin/menu/FotoMenu.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

const siapkan = () => {
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { profil: { kantin: {} }, unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useInfiniteQuery: () => ({ data: { pages: [{ items: MENU }] } }),
    useQuery: (opsi) => (String(opsi.queryKey[0]).endsWith('menu-unit') ? { data: { items: MENU } } : { data: undefined }),
  };
};

const fotoDari = (pohon) => cariSemua(pohon, (_el, nama) => nama === 'FotoMenu').map((el) => el.props);

test('kartu kasir dan daftar menu unit memuat foto tiap menu', () => {
  siapkan();
  const kartu = semua(renderDangkal(m.pos.default, {}).render(), 'CardActionArea');
  assert.deepEqual(kartu.map((k) => fotoDari(k)[0]?.src ?? null), [URL_FOTO, null]);

  siapkan();
  const dialog = renderDangkal(m.unit.default, { buka: true, kantin: { id: 1 }, onTutup: () => {} });
  assert.deepEqual(fotoDari(dialog.render()).map((p) => [p.nama, p.src ?? null]), [['Nasi', URL_FOTO], ['Teh', null]]);
});

test('tanpa foto atau foto gagal dimuat memakai ikon pengganti pada kotak berukuran tetap', () => {
  siapkan();
  for (const src of [URL_FOTO, null]) {
    const [kotak] = semua(renderDangkal(m.foto.default, { src, nama: 'Nasi' }).render(), 'Avatar');
    assert.equal(kotak.props.src, src || undefined);
    assert.equal(kotak.props.alt, 'Nasi');
    // MUI Avatar menampilkan anaknya bila tidak ada src atau gambar gagal dimuat.
    assert.ok(kotak.props.children);
    assert.equal(kotak.props.sx.width, kotak.props.sx.height);
    assert.equal(kotak.props.sx.flexShrink, 0);
  }
});
