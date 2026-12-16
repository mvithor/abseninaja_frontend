// Sambungan hook, layar, notifikasi, dan rute pengumuman: URL per peran, isolasi akun, penandaan dibaca, isi teks polos,
// dan salinan cache yang tidak boleh tampil sesudah server menutup akses.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

const TIRUAN_ROUTER = `
const u = () => globalThis.__uji;
export const useNavigate = () => (ke) => { u().navigasi.push(ke); };
export const useParams = () => u().params || {};
export const useLocation = () => ({ pathname: '/', search: '' });
export const useSearchParams = () => [new URLSearchParams(u().search || ''), (ubah) => { u().search = ubah(new URLSearchParams(u().search || '')).toString(); }];
export const Link = function Link() { return null; };
export const Navigate = function Navigate() { return null; };
export const Outlet = function Outlet() { return null; };
`;

let m;
let permintaan;
let cache;
let dibatalkan;

before(async () => {
  m = await muatModulUji({
    hook: 'src/apps/pengumuman/usePengumuman.js',
    tampilan: 'src/apps/pengumuman/TampilanPengumuman.jsx',
    halaman: 'src/apps/pengumuman/useHalamanUrl.js',
    notif: 'src/views/apps/wali/NotifikasiWali.jsx',
    sesi: 'src/utils/cacheSesi',
  }, {
    tiruan: {
      '^react-router-dom$': TIRUAN_ROUTER,
      'utils/axiosInstance$': 'export default { get: (...a) => globalThis.__uji.get(...a) };',
      'wali-mobile/useMobileWali$': `
        export const useNotifikasi = () => ({});
        export const useNotifSummary = () => ({ data: undefined });
        export const useTandaiNotif = () => ({ satu: { mutate: (id) => globalThis.__uji.dibaca.push(id) }, semua: {} });`,
      'wali-mobile/sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif', timeZone: 'Asia/Jakarta' });",
      'wali-mobile/apiMobile$|^\\./apiMobile$': 'export const masukMobile = () => {};',
    },
  });
});

beforeEach(() => {
  permintaan = [];
  cache = [];
  dibatalkan = [];
  globalThis.__uji = {
    state: { user: { userId: 7, sekolahId: 's-1', timezone_sekolah: 'Asia/Jakarta' } },
    navigasi: [],
    dibaca: [],
    queryClient: {
      setQueriesData: (saringan, ubah) => cache.push({ saringan, ubah }),
      invalidateQueries: (saringan) => dibatalkan.push(saringan.queryKey.join('/')),
    },
    get: async (url, opsi) => {
      permintaan.push([url, opsi?.params]);
      if (url.endsWith('/pengumuman')) return { data: { data: [], meta: { halaman: 1, per_halaman: 20, total: 0 } } };
      return { data: { data: { id: 'a', judul: 'Rapat', isi: 'Isi', terkirim_at: null, dibaca_at: null, sekolah_nama: 'MTs' } } };
    },
  };
});

const opsiDari = (hook, ...argumen) => {
  let opsi;
  globalThis.__uji.useQuery = (o) => { opsi = o; return {}; };
  hook(...argumen);
  return opsi;
};

describe('hook pengumuman', () => {
  it('daftar memanggil satu rute per peran dengan ?halaman=, tanpa memanggil rincian', async () => {
    await opsiDari(m.hook.useDaftarPengumuman, 'wali', 2).queryFn({});
    await opsiDari(m.hook.useDaftarPengumuman, 'guru', 1).queryFn({});
    assert.deepEqual(permintaan, [['/api/v1/wali/pengumuman', { halaman: 2 }], ['/api/v1/guru/pengumuman', { halaman: 1 }]]);
  });

  it('kunci memuat akun, dan sekolah untuk guru; selalu diperiksa ulang saat dibuka', () => {
    assert.deepEqual(opsiDari(m.hook.useDaftarPengumuman, 'wali', 1).queryKey, ['pengumuman', 'wali', 7, null, 'daftar', 1]);
    assert.deepEqual(opsiDari(m.hook.useRincianPengumuman, 'guru', 'a').queryKey, ['pengumuman', 'guru', 7, 's-1', 'rincian', 'a']);
    assert.equal(opsiDari(m.hook.useDaftarPengumuman, 'wali', 1).refetchOnMount, 'always');
    assert.equal(opsiDari(m.hook.useRincianPengumuman, 'wali', 'a').refetchOnMount, 'always');
  });

  it('tidak meminta apa pun tanpa akun atau tanpa id', () => {
    assert.equal(opsiDari(m.hook.useRincianPengumuman, 'wali', undefined).enabled, false);
    globalThis.__uji.state = { user: {} };
    assert.equal(opsiDari(m.hook.useDaftarPengumuman, 'wali', 1).enabled, false);
    assert.equal(opsiDari(m.hook.useRincianPengumuman, 'wali', 'a').enabled, false);
  });

  it('data halaman sebelumnya hanya dipertahankan untuk peran, akun, dan sekolah yang sama', () => {
    const { placeholderData } = opsiDari(m.hook.useDaftarPengumuman, 'guru', 2);
    const dari = (queryKey) => placeholderData('lama', { queryKey });
    assert.equal(dari(['pengumuman', 'guru', 7, 's-1', 'daftar', 1]), 'lama');
    assert.equal(dari(['pengumuman', 'guru', 8, 's-1', 'daftar', 1]), undefined);
    assert.equal(dari(['pengumuman', 'guru', 7, 's-2', 'daftar', 1]), undefined);
    assert.equal(dari(['pengumuman', 'wali', 7, null, 'daftar', 1]), undefined);
    assert.equal(placeholderData('lama', undefined), undefined);
  });

  it('membuka rincian wali menandai daftar tersimpan dibaca dan menyegarkan notifikasi', async () => {
    await opsiDari(m.hook.useRincianPengumuman, 'wali', 'a').queryFn({});
    assert.deepEqual(permintaan, [['/api/v1/wali/pengumuman/a', undefined]]);
    assert.deepEqual(cache[0].saringan.queryKey, ['pengumuman', 'wali', 7, null, 'daftar']);
    assert.equal(cache[0].ubah({ butir: [{ id: 'a', belumDibaca: true }] }).butir[0].belumDibaca, false);
    assert.deepEqual(dibatalkan, ['wali-mobile/notif', 'wali-mobile/notif-summary']);
  });

  it('jawaban yang tiba sesudah sesi berganti tidak menyentuh cache', async () => {
    const asli = globalThis.__uji.get;
    globalThis.__uji.get = async (...a) => { m.sesi.naikkanGenerasiSesi(); return asli(...a); };
    await opsiDari(m.hook.useRincianPengumuman, 'wali', 'a').queryFn({});
    assert.deepEqual(cache, []);
    assert.deepEqual(dibatalkan, []);
  });

  it('rincian guru menyegarkan notifikasi guru tanpa menyentuh kueri wali, dan galat 4xx tidak dicoba ulang', async () => {
    const opsi = opsiDari(m.hook.useRincianPengumuman, 'guru', 'a');
    await opsi.queryFn({});
    assert.equal(permintaan[0][0], '/api/v1/guru/pengumuman/a');
    assert.deepEqual(dibatalkan, ['guru-notifikasi']);
    assert.equal(opsi.retry(0, { response: { status: 404 } }), false);
    assert.equal(opsi.retry(0, { response: { status: 502 } }), true);
  });
});

const galat = (status, data) => ({ isPending: false, isError: true, data, error: { response: { status } }, refetch: () => {} });

/** Pohon komponen dengan penampil galat (komponen lokal) dijalankan satu tingkat. */
const pohon = (komponen, props) => {
  const el = renderDangkal(komponen, props).render();
  return namaElemen(el) === 'Galat' ? el.type(el.props) : el;
};
const tombol = (p) => cariSemua(p, (_el, n) => n === 'Button').map(teksPohon);

const RINCIAN = { id: 'a', judul: 'Rapat', isi: '<script>alert(1)</script>\nBaris 2', sekolahNama: 'MTs Contoh', terkirimAt: null };
const DAFTAR = { jumlahHalaman: 1, butir: [{ id: 'a/b', judul: 'Rapat', belumDibaca: true }, { id: 'b', judul: 'Libur', belumDibaca: false }] };
const PROPS_DAFTAR = { halaman: 1, onHalaman: () => {}, dasar: '/dashboard/wali/pengumuman' };

describe('layar pengumuman', () => {
  it('isi tampil sebagai teks polos, tidak pernah sebagai HTML', () => {
    const p = pohon(m.tampilan.RincianPengumuman, { query: { isPending: false, data: RINCIAN } });
    assert.equal(cariSemua(p, (el) => el.props.dangerouslySetInnerHTML !== undefined).length, 0);
    assert.ok(cariSemua(p, (el) => el.props.children === RINCIAN.isi).length === 1, 'isi dikirim utuh sebagai anak teks');
  });

  it('403 dan 404 menyembunyikan salinan lama dari cache', () => {
    for (const status of [403, 404]) {
      const rincian = pohon(m.tampilan.RincianPengumuman, { query: galat(status, RINCIAN) });
      assert.doesNotMatch(teksPohon(rincian), /Rapat|Baris 2/, `rincian ${status}`);
      assert.deepEqual(tombol(rincian), [], 'mencoba lagi percuma');
      const daftar = pohon(m.tampilan.DaftarPengumuman, { ...PROPS_DAFTAR, query: galat(status, DAFTAR) });
      assert.equal(cariSemua(daftar, (el) => el.props.to).length, 0, `daftar ${status}`);
    }
  });

  it('pesan 404 dan 403 berbeda; galat server menawarkan coba lagi', () => {
    assert.match(teksPohon(pohon(m.tampilan.DaftarPengumuman, { ...PROPS_DAFTAR, query: galat(404) })), /belum tersedia/);
    assert.match(teksPohon(pohon(m.tampilan.RincianPengumuman, { query: galat(404) })), /menariknya/);
    assert.match(teksPohon(pohon(m.tampilan.RincianPengumuman, { query: galat(403) })), /akun ini/);
    const gagal = pohon(m.tampilan.RincianPengumuman, { query: galat(500) });
    const [aksi] = cariSemua(gagal, (_el, n) => n === 'Button');
    assert.equal(teksPohon(aksi), 'Coba lagi');
  });

  it('daftar menautkan tiap butir ke rincian (id di-encode) dengan penanda belum dibaca', () => {
    const p = pohon(m.tampilan.DaftarPengumuman, { ...PROPS_DAFTAR, query: { isPending: false, data: DAFTAR } });
    assert.deepEqual(cariSemua(p, (el) => el.props.to).map((el) => el.props.to), ['/dashboard/wali/pengumuman/a%2Fb', '/dashboard/wali/pengumuman/b']);
    assert.equal(cariSemua(p, (el) => el.props['aria-label'] === 'Belum dibaca').length, 1);
  });

  it('?halaman= yang tidak sah atau di luar batas server kembali ke 1', () => {
    const baca = (nilai) => {
      globalThis.__uji.search = `halaman=${nilai}`;
      let halaman;
      renderDangkal(() => { [halaman] = m.halaman.default(); return null; });
      return halaman;
    };
    assert.deepEqual(['-1', 'abc', '1.5', '0', '100001', '999999', '3', '100000'].map(baca), [1, 1, 1, 1, 1, 1, 3, 100000]);
  });
});

describe('notifikasi wali', () => {
  const klik = (butir) => {
    const halaman = renderDangkal(m.notif.default, {}).render();
    const [keadaan] = cariSemua(halaman, (_el, n) => n === 'KeadaanPantau');
    const [item] = cariSemua(keadaan.props.children({ pages: [[butir]] }), (_el, n) => n === 'ItemNotif');
    const [sentuh] = cariSemua(renderDangkal(item.type, item.props).render(), (_el, n) => n === 'ButtonBase');
    sentuh.props.onClick();
    return globalThis.__uji.navigasi;
  };
  const butir = { id: 3, type: 'INFO', title: 'Rapat', short: 'x', created_at: null, read_at: null };

  it('butir ber-info_id membuka rincian pengumumannya dan ditandai dibaca', () => {
    assert.deepEqual(klik({ ...butir, info_id: 'a-1' }), ['/dashboard/wali/pengumuman/a-1']);
    assert.deepEqual(globalThis.__uji.dibaca, [3]);
  });

  it('tanpa info_id, atau info_id berupa titik, tidak berpindah', () => {
    assert.deepEqual(klik(butir), []);
    assert.deepEqual(klik({ ...butir, info_id: '..' }), []);
    assert.deepEqual(klik({ ...butir, info_id: '.' }), []);
  });
});

describe('rute', () => {
  const router = readFileSync(new URL('../../routes/Router.jsx', import.meta.url), 'utf8');
  const blok = (awal, akhir) => router.slice(router.indexOf(awal), router.indexOf(akhir, router.indexOf(awal)));
  const rute = (teks) => Object.fromEntries([...teks.matchAll(/path: '([^']*)', element: <(\w+)/g)].map((x) => [x[1], x[2]]));

  it('wali: daftar dan rincian pengumuman serta rincian izin terpasang di portal wali', () => {
    const r = rute(blok("path: '/dashboard/wali',", 'element: <FullLayout/>'));
    assert.equal(r.pengumuman, 'PengumumanWali');
    assert.equal(r['pengumuman/:id'], 'PengumumanDetailWali');
    assert.equal(r['izin/:siswaId/:izinId'], 'IzinDetailWali');
    assert.equal(r['izin/ajukan'], 'AjukanIzinWali');
  });

  it('guru: daftar dan rincian terpasang di portal guru', () => {
    const r = rute(blok("path: 'dashboard/guru-sekolah',", "path: 'dashboard/guru-lad',"));
    assert.equal(r.pengumuman, 'GuruPengumuman');
    assert.equal(r['pengumuman/:id'], 'GuruPengumumanDetail');
  });
});
