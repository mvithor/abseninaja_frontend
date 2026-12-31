// Sambungan lonceng admin sekolah: rute sendiri, server lama tanpa rute, panel, halaman "Lihat semua", dan pemasangannya.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { focusManager, MutationObserver, onlineManager, QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { pakaiIsiDesain } from '../../../theme/admin/rute.js';

const API = '/api/v1/admin-sekolah/notifikasi';
const ADMIN = '/dashboard/admin-sekolah';
const jwt = (exp = 4_000_000_000) => `x.${btoa(JSON.stringify({ exp })).replace(/=+$/, '')}.y`;
const akun = (lain = {}) => ({ role: 'admin sekolah', accessToken: jwt(), userId: 3, sekolahId: 's-1', ...lain });
const galatHttp = (status) => Object.assign(new Error('x'), { response: { status, headers: {} } });

const butir = (id, halaman, isian = {}) => ({
  id, type: 'INFO', title: `Judul ${id}`, short: `Isi ${id}`, long: '', template_key: 'ADMIN_IZIN_PEGAWAI', read_at: null,
  created_at: '2026-12-24T03:00:00.000Z', keadaan: 'menunggu', tujuan: { halaman, id: null, tanggal: null }, ...isian,
});
const BUTIR = [
  butir(1, 'izin_pegawai', { tujuan: { halaman: 'izin_pegawai', id: 41, tanggal: null } }),
  butir(2, 'lain', { keadaan: 'ditangani', read_at: '2026-12-24T04:00:00.000Z' }),
];

let m;
before(async () => {
  globalThis.window = { location: { pathname: ADMIN, search: '' }, addEventListener() {}, removeEventListener() {} };
  globalThis.document = { getElementById: () => null };
  m = await muatModulUji({
    lonceng: 'src/apps/admin-sekolah/notifikasi/LoncengAdmin.jsx',
    halaman: 'src/views/apps/admin-sekolah/notifikasi/NotifikasiAdmin.jsx',
    daftar: 'src/views/apps/guru-sekolah/NotifikasiGuru.jsx',
    pengganti: 'src/views/apps/admin-sekolah/guru-piket/GuruPenggantiPage.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.get(...a),'
        + ' patch: (...a) => globalThis.__uji.patch(...a), post: (...a) => globalThis.__uji.post(...a) };',
      'useSchoolTimezone$': 'export const useSchoolTimezone = () => "Asia/Jakarta";',
      'guru-piket/HalamanPenggantian$': 'export default function HalamanPenggantian() { return null; }',
    },
  });
});

const dunia = (lain = {}) => {
  const catatan = { kueri: [], get: [], patch: [], post: [], pindah: [], janji: [] };
  const klien = new QueryClient();
  klien.invalidateQueries = async () => {};
  klien.setQueryData = () => {};
  globalThis.__uji = {
    state: { user: akun() },
    location: { pathname: `${ADMIN}/notifikasi`, search: '' },
    navigate: (j) => catatan.pindah.push(j),
    useQuery: (o) => { catatan.kueri.push(o); return { data: 1, error: null }; },
    useInfiniteQuery: (o) => {
      catatan.kueri.push(o);
      return {
        data: { pages: [{ butir: BUTIR, page: 1, limit: 20, total: 2, belumDibaca: 1 }] }, isPending: false, isError: false,
        hasNextPage: false, refetch: () => {}, fetchNextPage: () => {},
      };
    },
    useMutation: (o) => {
      const pengamat = new MutationObserver(klien, o);
      return { mutate: (v) => { catatan.janji.push(pengamat.mutate(v).catch(() => {})); }, isPending: false, isError: false };
    },
    queryClient: klien,
    get: async (j, o) => { catatan.get.push([j, o?.params]); return { data: { data: BUTIR, meta: { page: 1, limit: 20, total: 2, belum_dibaca: 1 } } }; },
    patch: async (j) => { catatan.patch.push(j); },
    post: async (j) => { catatan.post.push(j); },
    ...lain,
  };
  return catatan;
};

const lonceng = () => renderDangkal(m.lonceng.default, { akar: ADMIN }).render();

describe('lonceng admin', () => {
  it('satu GET hitungan ke rute admin, dengan kunci cache sendiri', async () => {
    const c = dunia();
    renderDangkal(m.lonceng.default, { akar: ADMIN });
    assert.equal(c.kueri.length, 1);
    assert.deepEqual(c.kueri[0].queryKey, ['admin-notifikasi', 'jumlah', 3, 's-1']);
    assert.equal(c.kueri[0].enabled, true);
    assert.equal(await c.kueri[0].queryFn({}), 1);
    assert.deepEqual(c.get, [[API, { limit: 1 }]]);
  });

  it('bukan admin atau sesi berakhir: tanpa lonceng dan tanpa permintaan', () => {
    for (const user of [akun({ role: 'pegawai' }), akun({ accessToken: jwt(1) }), {}]) {
      const c = dunia({ state: { user } });
      assert.equal(lonceng(), null);
      assert.equal(c.kueri[0].enabled, false);
    }
  });

  it('tampil sesudah server menjawab; rute belum ada (404): tidak tampil dan tanpa pesan galat', () => {
    const gambar = (hasil) => { dunia({ useQuery: () => hasil }); return lonceng(); };
    assert.equal(gambar({ data: undefined, error: null }), null);
    assert.equal(gambar({ data: undefined, error: galatHttp(404) }), null);
    assert.equal(gambar({ data: 3, error: galatHttp(404) }), null);
    assert.equal(gambar({ data: 3, error: null }).props.jumlah, 3);
    assert.equal(gambar({ data: undefined, error: galatHttp(500) }).props.jumlah, 0);
  });

  it('TanStack nyata: sesudah 404, tidak ada jeda berkala, fokus, sambung ulang, atau pasang ulang yang meminta lagi', async () => {
    const c = dunia();
    lonceng();
    let permintaan = 0;
    const opsi = { ...c.kueri[0], queryFn: async () => { permintaan += 1; throw galatHttp(404); } };
    assert.equal(opsi.refetchInterval({ state: { error: galatHttp(404) } }), false);
    const klien = new QueryClient();
    klien.mount();
    const jeda = () => new Promise((r) => { setTimeout(r, 5); });
    try {
      let lepas = new QueryObserver(klien, opsi).subscribe(() => {});
      await jeda();
      focusManager.setFocused(false);
      focusManager.setFocused(true);
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
      await jeda();
      lepas();
      lepas = new QueryObserver(klien, opsi).subscribe(() => {});
      await jeda();
      lepas();
      assert.equal(permintaan, 1);
    } finally {
      focusManager.setFocused(undefined);
      klien.unmount();
      klien.clear();
    }
  });
});

describe('panel lonceng admin', () => {
  const buka = () => {
    const c = dunia();
    globalThis.__uji.useQuery = (o) => {
      c.kueri.push(o);
      return o.queryKey[1] === 'panel'
        ? { data: { butir: BUTIR, belumDibaca: 1 }, isPending: false, isError: false } : { data: 1, error: null };
    };
    const luar = lonceng();
    let ditutup = 0;
    const isi = luar.props.children(() => { ditutup += 1; });
    const panel = renderDangkal(isi.type, isi.props);
    const kaki = () => {
      const el = panel.render();
      return renderDangkal(el.type, el.props).render();
    };
    return { c, panel, kaki, ditutup: () => ditutup };
  };
  const baris = (pohon) => cariSemua(pohon, (_e, n) => n === 'BarisLonceng');

  it('satu GET daftar ke rute admin; baris memuat keadaan', async () => {
    const { c, panel } = buka();
    const pohon = panel.render();
    assert.deepEqual(baris(pohon).map((b) => [b.props.judul, b.props.keadaan, b.props.baru]), [
      ['Judul 1', null, true], ['Judul 2', 'Sudah ditangani', false],
    ]);
    await c.kueri.filter((o) => o.queryKey[1] === 'panel').at(-1).queryFn({});
    assert.deepEqual(c.get, [[API, { unread: undefined, limit: 20 }]]);
  });

  it('klik baris: ditandai di rute admin lalu ke halaman tujuannya; tujuan tidak dikenal tidak berpindah', async () => {
    const { c, panel, ditutup } = buka();
    const [satu, dua] = baris(panel.render());
    dua.props.onClick();
    assert.deepEqual([c.pindah, ditutup()], [[], 0]);
    satu.props.onClick();
    await Promise.all(c.janji);
    assert.deepEqual(c.patch, [`${API}/1/read`]);
    assert.deepEqual(c.pindah, [`${ADMIN}/perizinan-pegawai/edit/41`]);
    assert.equal(ditutup(), 1);
  });

  it('kaki: tandai semua satu POST; Lihat semua ke halaman admin', async () => {
    const { c, kaki } = buka();
    const pohon = kaki();
    assert.equal(cariNama(pohon, 'Link').props.to, `${ADMIN}/notifikasi`);
    cariSemua(pohon, (e) => e.type === 'button' && teksPohon(e) === 'Tandai semua dibaca')[0].props.onClick();
    await Promise.all(c.janji);
    assert.deepEqual(c.post, [`${API}/read-all`]);
  });
});

describe('halaman "Lihat semua" admin', () => {
  const gambar = (lain) => {
    const c = dunia(lain);
    const luar = renderDangkal(m.halaman.default).render();
    const pohon = renderDangkal(m.daftar.default, luar.props).render();
    return { c, pohon };
  };

  it('halaman bersama, dari rute admin, tanpa pembagian jenis', async () => {
    const { c, pohon } = gambar();
    await c.kueri[0].queryFn({ pageParam: 1 });
    assert.deepEqual(c.get, [[API, { tab: undefined, unread: undefined, page: 1, limit: 20 }]]);
    assert.equal(c.kueri[0].queryKey[0], 'admin-notifikasi');
    assert.equal(cariSemua(pohon, (e) => e.props.role === 'tab').length, 0);
    assert.deepEqual(
      cariSemua(pohon, (_e, n) => n === 'ButirNotifikasi').map((e) => [e.props.tujuan, e.props.keadaan]),
      [[`${ADMIN}/perizinan-pegawai/edit/41`, null], [null, 'Sudah ditangani']],
    );
    assert.equal(pakaiIsiDesain(`${ADMIN}/notifikasi`), true);
  });

  it('server lama (404): "belum tersedia" tanpa galat, dan fokus tidak meminta lagi', () => {
    const galat = galatHttp(404);
    let opsi;
    const { pohon } = gambar({ useInfiniteQuery: (o) => { opsi = o; return { isPending: false, isError: true, error: galat }; } });
    assert.match(teksPohon(pohon), /Notifikasi belum tersedia/);
    assert.equal(cariNama(pohon, 'GalatKp'), null);
    for (const nama of ['refetchOnWindowFocus', 'refetchOnReconnect']) assert.equal(opsi[nama]({ state: { error: galat } }), false, nama);
  });

  it('rute terdaftar di portal Admin Sekolah', () => {
    const router = readFileSync(new URL('../../../routes/Router.jsx', import.meta.url), 'utf8');
    const mulai = router.indexOf("path: 'dashboard/admin-sekolah',");
    const blok = router.slice(mulai, router.indexOf("path: 'dashboard/", mulai + 20));
    assert.match(blok, /path: 'notifikasi', element: <AdminSekolahNotifikasi \/>/);
  });
});

describe('tautan ke Guru pengganti', () => {
  const halaman = (kueri, key = 'k1') => {
    globalThis.__uji = { searchParams: [new URLSearchParams(kueri), () => {}], location: { key } };
    return cariNama(renderDangkal(m.pengganti.default).render(), 'HalamanPenggantian');
  };

  it('?tanggal= menjadi tanggal awal; tiap perpindahan memasang ulang, juga ke alamat yang sama', () => {
    assert.equal(halaman('tanggal=2027-01-05').props.tanggalAwal, '2027-01-05');
    assert.equal(halaman('tanggal=2027-01-05', 'k2').key, 'k2');
    for (const kueri of ['', 'tanggal=2027-13-01']) {
      const el = halaman(kueri);
      assert.equal(el.props.tanggalAwal, undefined, kueri);
      assert.equal(el.key, 'biasa', kueri);
    }
  });
});

describe('pemasangan', () => {
  it('KerangkaAdmin tanpa `portal` memasang lonceng admin; portal lain tidak mendapatnya', async () => {
    const kosong = (nama) => `export default function ${nama}() { return null; }`;
    const mod = await muatModulUji({ kerangka: 'src/layouts/admin-sekolah/KerangkaAdmin.jsx' }, {
      tiruan: {
        'susunTemaAdmin\\.js$': 'export const susunTemaAdmin = () => ({ admin: { warna: {} } });',
        'SidebarAdmin\\.jsx$': kosong('SidebarAdmin'),
        'BilahAtasAdmin\\.jsx$': kosong('BilahAtasAdmin'),
        'LoncengAdmin\\.jsx$': kosong('LoncengAdmin'),
        'useMenuAdmin\\.js$': 'export default () => [];',
        'useGenerasiSesi$': 'export default () => 0;',
        '^react-helmet$': 'export function Helmet() { return null; }',
        '^@mui/material$': "const m = require('uji:pabrik')('material'); m.useTheme = () => ({ direction: 'ltr', palette: { mode: 'light', background: { default: '#fff' } } }); module.exports = m;",
      },
    });
    globalThis.__uji = { state: { customizer: {} }, location: { pathname: ADMIN } };
    const portalBilah = (props) => cariNama(renderDangkal(mod.kerangka.default, { halaman: 'isi', ...props }).render(), 'BilahAtasAdmin').props.portal;
    assert.equal(portalBilah({}).Lonceng.name, 'LoncengAdmin');
    assert.equal(portalBilah({ portal: { akar: '/dashboard/guru-sekolah' } }).Lonceng, undefined);
  });
});
