// Sambungan hook dan layar pengumuman: URL per peran, penandaan dibaca sesudah rincian dibuka, dan 404.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

let m;
let permintaan;
let cache;
let dibatalkan;

before(async () => {
  m = await muatModulUji({
    hook: 'src/apps/pengumuman/usePengumuman.js',
    tampilan: 'src/apps/pengumuman/TampilanPengumuman.jsx',
    notif: 'src/views/apps/wali/NotifikasiWali.jsx',
  }, {
    tiruan: {
      'utils/axiosInstance$': 'export default { get: (...a) => globalThis.__uji.get(...a) };',
    },
  });
});

const jalankan = async (hook, ...argumen) => {
  let opsi;
  globalThis.__uji.useQuery = (o) => { opsi = o; return {}; };
  hook(...argumen);
  return { opsi, hasil: await opsi.queryFn({ signal: undefined }) };
};

beforeEach(() => {
  permintaan = [];
  cache = [];
  dibatalkan = [];
  globalThis.__uji = {
    state: { user: { userId: 7, timezone_sekolah: 'Asia/Jakarta' } },
    queryClient: {
      setQueriesData: (saringan, ubah) => cache.push({ saringan, ubah }),
      invalidateQueries: (saringan) => dibatalkan.push(saringan.queryKey.join('/')),
    },
    get: async (url, opsi) => {
      permintaan.push([url, opsi?.params]);
      if (url.endsWith('/pengumuman')) return { data: { data: [], meta: { total: 0 } } };
      return { data: { data: { id: 'a', judul: 'Rapat', isi: 'Isi' } } };
    },
  };
});

describe('hook pengumuman', () => {
  it('daftar memanggil satu rute per peran dengan ?halaman=, tanpa memanggil rincian', async () => {
    await jalankan(m.hook.useDaftarPengumuman, 'wali', 2);
    await jalankan(m.hook.useDaftarPengumuman, 'guru', 1);
    assert.deepEqual(permintaan, [['/api/v1/wali/pengumuman', { halaman: 2 }], ['/api/v1/guru/pengumuman', { halaman: 1 }]]);
  });

  it('membuka rincian wali menandai daftar tersimpan dibaca dan menyegarkan notifikasi', async () => {
    const { opsi } = await jalankan(m.hook.useRincianPengumuman, 'wali', 'a');
    assert.deepEqual(permintaan, [['/api/v1/wali/pengumuman/a', undefined]]);
    assert.deepEqual(opsi.queryKey, ['pengumuman', 'wali', 7, 'rincian', 'a']);
    assert.deepEqual(cache[0].saringan.queryKey, ['pengumuman', 'wali', 7, 'daftar']);
    assert.equal(cache[0].ubah({ butir: [{ id: 'a', belumDibaca: true }] }).butir[0].belumDibaca, false);
    assert.deepEqual(dibatalkan, ['wali-mobile/notif', 'wali-mobile/notif-summary']);
  });

  it('rincian guru tidak menyentuh kueri wali', async () => {
    await jalankan(m.hook.useRincianPengumuman, 'guru', 'a');
    assert.equal(permintaan[0][0], '/api/v1/guru/pengumuman/a');
    assert.deepEqual(dibatalkan, []);
  });

  it('galat 4xx tidak dicoba ulang', async () => {
    const { opsi } = await jalankan(m.hook.useDaftarPengumuman, 'wali', 1);
    assert.equal(opsi.retry(0, { response: { status: 404 } }), false);
    assert.equal(opsi.retry(0, { response: { status: 502 } }), true);
  });
});

describe('layar pengumuman', () => {
  const galat = (status) => ({ isPending: false, isError: true, error: { response: { status } }, refetch: () => {} });
  const teks = (komponen, props) => {
    const el = renderDangkal(komponen, props).render();
    // Penampil galat adalah komponen anak: dijalankan satu tingkat.
    return el.type.name === 'Galat' ? teksPohon(el.type(el.props)) : teksPohon(el);
  };

  it('daftar 404 tampil sebagai belum tersedia; galat lain menawarkan coba lagi', () => {
    const props = { halaman: 1, onHalaman: () => {}, dasar: '/x' };
    assert.match(teks(m.tampilan.DaftarPengumuman, { ...props, query: galat(404) }), /belum tersedia/);
    assert.match(teks(m.tampilan.DaftarPengumuman, { ...props, query: galat(500) }), /gagal dimuat/);
  });

  it('daftar berisi menautkan tiap butir ke rincian dengan penanda belum dibaca', () => {
    const query = { isPending: false, data: { jumlahHalaman: 1, butir: [{ id: 'a', judul: 'Rapat', belumDibaca: true }, { id: 'b', judul: 'Libur', belumDibaca: false }] } };
    const pohon = renderDangkal(m.tampilan.DaftarPengumuman, { query, halaman: 1, onHalaman: () => {}, dasar: '/dashboard/wali/pengumuman' }).render();
    assert.deepEqual(cariSemua(pohon, (el) => el.props.to).map((el) => el.props.to), ['/dashboard/wali/pengumuman/a', '/dashboard/wali/pengumuman/b']);
    assert.equal(cariSemua(pohon, (el) => el.props['aria-label'] === 'Belum dibaca').length, 1);
  });
});
