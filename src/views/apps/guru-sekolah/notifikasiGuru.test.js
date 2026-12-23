// Sambungan Notifikasi portal guru: lonceng di bilah atas, halaman daftar, tandai dibaca, baca semua, dan tautan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  focusManager, MutationObserver, onlineManager, QueryClient, QueryObserver,
} from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { pakaiIsiDesainGuru } from '../../../theme/admin/rute.js';

const API = '/api/v1/guru/notifikasi';
const GURU = '/dashboard/guru-sekolah';
const ARSIP = '/dashboard/guru-arsip';
const jwt = (klaim = {}) => `x.${btoa(JSON.stringify({ exp: 4_000_000_000, ...klaim })).replace(/=+$/, '')}.y`;
const akun = (kode = ['guru_mapel'], lain = {}) => ({
  role: 'pegawai', accessToken: jwt(), userId: 7, sekolahId: 's-1', name: 'Sari',
  daftarPersona: kode.map((k) => ({ kode: k })), ...lain,
});

let m;
before(async () => {
  globalThis.window = { location: { pathname: GURU, search: '' }, addEventListener() {}, removeEventListener() {} };
  globalThis.document = { getElementById: () => null };
  m = await muatModulUji({
    halaman: 'src/views/apps/guru-sekolah/NotifikasiGuru.jsx',
    lonceng: 'src/apps/guru-sekolah/notifikasi/LoncengNotifikasi.jsx',
    kait: 'src/apps/guru-sekolah/notifikasi/useNotifikasiGuru.js',
    portal: 'src/layouts/guru-sekolah/portalGuru.js',
    bilah: 'src/layouts/admin-sekolah/BilahAtasAdmin.jsx',
    sesi: 'src/utils/cacheSesi.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.get(...a),'
        + ' patch: (...a) => globalThis.__uji.patch(...a), post: (...a) => globalThis.__uji.post(...a) };',
      'useSchoolTimezone$': 'export const useSchoolTimezone = () => "Asia/Jakarta";',
      'useMenuGuru\\.js$': 'export default () => [];',
      'header/ProfileMenu$': 'export default function ProfileMenu() { return null; }',
      'PencarianAdmin\\.jsx$': 'export default function PencarianAdmin() { return null; }',
    },
  });
});

const BUTIR = [
  {
    id: '1881', type: 'INFO', label: 'Informasi', title: 'Kunci unggah dibuka', short: 'Silabus IPA X-A bisa diunggah.',
    long: 'Buka Perangkat Ajar lalu unggah.', template_key: 'PERANGKAT_AJAR_BUKA_KUNCI_DIBUKA', dokumen_id: 'ea9a', read_at: null,
    created_at: '2026-12-16T15:09:10.383Z',
  },
  {
    id: '1882', type: 'INFO', label: 'Informasi', title: 'Pengingat mengajar', short: 'Jam ke-2 segera mulai.',
    long: 'Ruang 3.', template_key: 'TEACHING_PRE_CLASS', read_at: '2026-12-16T16:00:00.000Z', created_at: '2026-12-16T15:00:00.000Z',
  },
];

const dunia = (lain = {}) => {
  const catatan = { kueri: [], mutasi: [], batalkan: [], cache: [], get: [], sinyal: [], patch: [], post: [], janji: [], ambil: 0 };
  const klien = new QueryClient();
  klien.invalidateQueries = async (q) => { catatan.batalkan.push(q.queryKey); };
  klien.setQueryData = (kunci, nilai) => { catatan.cache.push([kunci, nilai]); };
  catatan.selesai = () => Promise.all(catatan.janji);
  globalThis.__uji = {
    state: { user: akun(), customizer: {} },
    location: { pathname: `${GURU}/notifikasi`, search: '' },
    useQuery: (o) => { catatan.kueri.push(o); return { data: undefined, error: null }; },
    useInfiniteQuery: (o) => {
      catatan.kueri.push(o);
      return {
        data: { pages: [{ butir: BUTIR, page: 1, limit: 20, total: 2, belumDibaca: 1 }] }, isPending: false, isError: false,
        hasNextPage: false, isFetchingNextPage: false, refetch: () => {}, fetchNextPage: () => { catatan.ambil += 1; },
      };
    },
    // Mutasi dijalankan TanStack sungguhan, supaya penjagaan sesi dan urutan onSettled ikut teruji.
    useMutation: (o) => {
      catatan.mutasi.push(o);
      const pengamat = new MutationObserver(klien, o);
      return { mutate: (v) => { catatan.janji.push(pengamat.mutate(v).catch(() => {})); }, isPending: false, isError: false };
    },
    queryClient: klien,
    get: async (j, o) => { catatan.get.push([j, o?.params]); catatan.sinyal.push(o?.signal); return { data: { data: BUTIR, meta: { page: 1, limit: 1, total: 2, belum_dibaca: 1 } } }; },
    patch: async (j) => { catatan.patch.push(j); },
    post: async (j) => { catatan.post.push(j); },
    ...lain,
  };
  return catatan;
};

const butirPohon = (pohon) => cariSemua(pohon, (_e, n) => n === 'ButirNotifikasi');
const gambarButir = (elemen) => {
  let pohon;
  const d = renderDangkal(() => { pohon = elemen.type(elemen.props); return pohon; });
  return { d, pohon: () => pohon };
};

describe('lonceng', () => {
  it('satu GET hitungan berukuran tetap, tanpa mengambil daftar penuh', async () => {
    const c = dunia();
    renderDangkal(m.lonceng.default, { akar: GURU });
    assert.equal(c.kueri.length, 1);
    const [o] = c.kueri;
    assert.equal(await o.queryFn({}), 1);
    assert.deepEqual(c.get, [[API, { limit: 1 }]]);
    assert.equal(o.enabled, true);
    assert.equal(o.retry, false);
    assert.equal(o.refetchInterval({ state: { error: null } }), 120_000);
    assert.equal(o.refetchInterval({ state: { error: { response: { status: 404 } } } }), false);
  });

  it('menampilkan jumlah server dan menautkan ke halaman portalnya', () => {
    dunia({ useQuery: () => ({ data: 3 }) });
    for (const akar of [GURU, ARSIP]) {
      const pohon = renderDangkal(m.lonceng.default, { akar }).render();
      const tombol = cariNama(pohon, 'IconButton');
      assert.equal(tombol.props.to, `${akar}/notifikasi`);
      assert.equal(tombol.props['aria-label'], 'Notifikasi, 3 belum dibaca');
      assert.equal(cariNama(pohon, 'Badge').props.badgeContent, 3);
    }
  });

  it('belum ada angka: tanpa lencana karangan', () => {
    dunia();
    const pohon = renderDangkal(m.lonceng.default, { akar: GURU }).render();
    assert.equal(cariNama(pohon, 'IconButton').props['aria-label'], 'Notifikasi');
    assert.equal(cariNama(pohon, 'Badge').props.badgeContent, 0);
  });

  it('sesi presensi terbatas: tanpa lonceng dan tanpa permintaan', () => {
    const c = dunia({ state: { user: akun(['guru_mapel'], { accessToken: jwt({ aksesPresensiWeb: 'SAJA' }) }) } });
    assert.equal(renderDangkal(m.lonceng.default, { akar: GURU }).render(), null);
    assert.equal(c.kueri[0].enabled, false);
  });

  it('bilah atas portal guru memasangnya; bilah tanpa portal (admin) tidak', () => {
    dunia();
    for (const portal of [m.portal.PORTAL_GURU, m.portal.PORTAL_GURU_ARSIP]) {
      const pohon = renderDangkal(m.bilah.default, { desktop: true, ponsel: false, menuItems: [], portal }).render();
      assert.equal(cariNama(pohon, 'LoncengNotifikasi').props.akar, portal.akar);
    }
    const admin = renderDangkal(m.bilah.default, { desktop: true, ponsel: false, menuItems: [], portal: {} }).render();
    assert.equal(cariNama(admin, 'LoncengNotifikasi'), null);
  });
});

describe('halaman', () => {
  it('daftar satu GET per halaman dengan tab dan saringan belum dibaca', async () => {
    const c = dunia();
    renderDangkal(m.halaman.default);
    const [daftar] = c.kueri;
    await daftar.queryFn({ pageParam: 1 });
    assert.deepEqual(c.get, [[API, { tab: 'ALL', unread: undefined, page: 1, limit: 20 }]]);
  });

  it('tab dan "Belum dibaca saja" mengganti parameter dan kunci kueri', async () => {
    const c = dunia();
    const d = renderDangkal(m.halaman.default);
    let pohon = d.render();
    cariSemua(pohon, (e) => e.props.role === 'tab' && teksPohon(e) === 'Informasi')[0].props.onClick();
    pohon = d.render();
    cariSemua(pohon, (e) => e.type === 'button' && teksPohon(e) === 'Belum dibaca saja')[0].props.onClick();
    d.render();
    const akhir = c.kueri.at(-1);
    await akhir.queryFn({ pageParam: 2 });
    assert.deepEqual(c.get.at(-1), [API, { tab: 'INFO', unread: 1, page: 2, limit: 20 }]);
    assert.notDeepEqual(akhir.queryKey, c.kueri[0].queryKey);
  });

  it('menampilkan butir server dan jumlah belum dibaca', () => {
    dunia();
    const pohon = renderDangkal(m.halaman.default).render();
    assert.deepEqual(butirPohon(pohon).map((b) => b.props.butir.id), ['1881', '1882']);
    assert.match(teksPohon(pohon), /1 belum dibaca/);
  });

  it('butir berhalaman web: tautan, dan klik menandai dibaca lalu menyegarkan', async () => {
    const c = dunia();
    const [b] = butirPohon(renderDangkal(m.halaman.default).render());
    assert.equal(b.props.tujuan, `${GURU}/perangkat-ajar?dokumen=ea9a`);
    const { pohon } = gambarButir(b);
    const tautan = cariSemua(pohon(), (e) => e.props.to)[0];
    assert.equal(tautan.props.to, b.props.tujuan);
    tautan.props.onClick();
    await c.selesai();
    assert.deepEqual(c.patch, [`${API}/1881/read`]);
    assert.deepEqual(c.batalkan, [['guru-notifikasi']]);
  });

  it('butir tanpa halaman: membuka isi lengkap; yang sudah dibaca tidak ditandai lagi', () => {
    const c = dunia();
    const b = butirPohon(renderDangkal(m.halaman.default).render())[1];
    assert.equal(b.props.tujuan, null);
    const { d, pohon } = gambarButir(b);
    assert.doesNotMatch(teksPohon(pohon()), /Ruang 3\./);
    cariSemua(pohon(), (e) => e.type === 'button')[0].props.onClick();
    d.render();
    assert.match(teksPohon(pohon()), /Ruang 3\./);
    assert.deepEqual(c.patch, []);
  });

  it('Tandai semua dibaca: satu POST', async () => {
    const c = dunia();
    const pohon = renderDangkal(m.halaman.default).render();
    cariSemua(pohon, (e) => e.type === 'button' && teksPohon(e) === 'Tandai semua dibaca')[0].props.onClick();
    await c.selesai();
    assert.deepEqual(c.post, [`${API}/read-all`]);
    assert.deepEqual(c.patch, []);
  });

  it('akun hanya Arsip: butir tanpa tautan', () => {
    dunia({ state: { user: akun(['guru_arsip']) } });
    const [b] = butirPohon(renderDangkal(m.halaman.default).render());
    assert.equal(b.props.tujuan, null);
  });

  it('kosong, galat, dan muat lebih banyak', () => {
    const keadaan = (lain) => {
      dunia({ useInfiniteQuery: () => ({ isPending: false, isError: false, refetch: () => {}, fetchNextPage: () => {}, ...lain }) });
      return renderDangkal(m.halaman.default).render();
    };
    const kosong = keadaan({ data: { pages: [{ butir: [], page: 1, limit: 20, total: 0, belumDibaca: 0 }] } });
    assert.match(teksPohon(kosong), /Belum ada notifikasi/);
    assert.equal(cariSemua(kosong, (e) => teksPohon(e) === 'Tandai semua dibaca').length, 0);
    const gagal = keadaan({ isError: true, error: { response: { status: 500 } } });
    assert.ok(cariNama(gagal, 'GalatKp').props.onUlang);
    const lanjut = keadaan({ data: { pages: [{ butir: BUTIR, page: 1, limit: 20, total: 41, belumDibaca: 1 }] }, hasNextPage: true });
    assert.equal(cariSemua(lanjut, (e) => e.type === 'button' && teksPohon(e) === 'Muat lebih banyak').length, 1);
  });
});

describe('rute', () => {
  const router = readFileSync(new URL('../../../routes/Router.jsx', import.meta.url), 'utf8');

  it('halaman terdaftar di portal guru dan Arsip, berisi desain', () => {
    assert.equal(router.match(/path: 'notifikasi', element: <GuruNotifikasi \/>/g).length, 2);
    assert.equal(pakaiIsiDesainGuru(`${GURU}/notifikasi`), true);
    assert.equal(pakaiIsiDesainGuru(`${ARSIP}/notifikasi`), true);
  });
});

describe('sinkron lencana, tandai ganda, dan sesi', () => {
  const butirPertama = () => butirPohon(renderDangkal(m.halaman.default).render())[0];

  it('daftar menyelaraskan angka lonceng dan meneruskan sinyal pembatalan', async () => {
    const c = dunia();
    renderDangkal(m.halaman.default);
    const sinyal = new AbortController().signal;
    await c.kueri[0].queryFn({ pageParam: 1, signal: sinyal });
    assert.deepEqual(c.cache, [[['guru-notifikasi', 'jumlah', 7, 's-1'], 1]]);
    assert.equal(c.sinyal[0], sinyal);
    renderDangkal(m.lonceng.default, { akar: GURU });
    await c.kueri.at(-1).queryFn({ signal: sinyal });
    assert.equal(c.sinyal.at(-1), sinyal);
  });

  it('jawaban daftar sesudah sesi berganti tidak menulis angka lonceng', async () => {
    const c = dunia({ get: async () => { m.sesi.naikkanGenerasiSesi(); return { data: { data: [], meta: { page: 1, limit: 20, total: 0, belum_dibaca: 5 } } }; } });
    renderDangkal(m.halaman.default);
    await c.kueri[0].queryFn({ pageParam: 1 });
    assert.deepEqual(c.cache, []);
  });

  it('klik beruntun pada satu butir: satu PATCH; sesudah selesai boleh lagi', async () => {
    let lepas;
    const c = dunia();
    globalThis.__uji.patch = (j) => { c.patch.push(j); return new Promise((r) => { lepas = r; }); };
    const b = butirPertama();
    b.props.onBaca('1881');
    b.props.onBaca('1881');
    await new Promise((r) => { setTimeout(r, 5); });
    assert.equal(c.patch.length, 1);
    lepas();
    await c.selesai();
    b.props.onBaca('1881');
    await new Promise((r) => { setTimeout(r, 5); });
    assert.equal(c.patch.length, 2);
  });

  it('gagal menandai: butir boleh ditandai ulang', async () => {
    const c = dunia();
    globalThis.__uji.patch = async (j) => { c.patch.push(j); throw new Error('putus'); };
    const b = butirPertama();
    b.props.onBaca('1881');
    await c.selesai();
    b.props.onBaca('1881');
    await c.selesai();
    assert.equal(c.patch.length, 2);
  });

  it('luring: mutasi gagal langsung, tidak mengantre untuk terkirim kemudian', async () => {
    const c = dunia();
    renderDangkal(m.halaman.default);
    for (const o of c.mutasi) assert.deepEqual([o.networkMode, o.retry, o.scope], ['always', 0, undefined]);
    // Instans onlineManager milik bundel uji.
    globalThis.__onlineManagerUji.forEach((om) => om.setOnline(false));
    onlineManager.setOnline(false);
    try {
      globalThis.__uji.post = async (j) => { c.post.push(j); throw new Error('luring'); };
      const pohon = renderDangkal(m.halaman.default).render();
      cariSemua(pohon, (e) => e.type === 'button' && teksPohon(e) === 'Tandai semua dibaca')[0].props.onClick();
      const hasil = await Promise.race([c.selesai().then(() => 'selesai'), new Promise((r) => { setTimeout(() => r('terjeda'), 200); })]);
      assert.equal(hasil, 'selesai');
    } finally {
      globalThis.__onlineManagerUji.forEach((om) => om.setOnline(true));
      onlineManager.setOnline(true);
    }
  });

  it('sesi berganti: tidak terkirim atas nama sesi baru dan tidak menyegarkan kuerinya', async () => {
    const c = dunia();
    renderDangkal(m.halaman.default);
    const [satu, semua] = c.mutasi;
    for (const o of [satu, semua]) {
      const konteks = await o.onMutate('1');
      m.sesi.naikkanGenerasiSesi();
      await o.onSettled(undefined, null, '1', konteks);
    }
    assert.deepEqual(c.batalkan, []);
  });
});

describe('lonceng sesudah ditolak', () => {
  it('fokus, sambung ulang, dan pasang ulang tidak menembak sesudah 403, 404, atau 429', () => {
    const c = dunia();
    renderDangkal(m.lonceng.default, { akar: GURU });
    const [o] = c.kueri;
    const kueri = (status) => ({ state: { error: status ? { response: { status, headers: {} } } : null } });
    for (const nama of ['refetchOnWindowFocus', 'refetchOnReconnect', 'refetchOnMount']) {
      for (const status of [403, 404, 429]) assert.equal(o[nama](kueri(status)), false, `${nama} ${status}`);
      assert.equal(o[nama](kueri(null)), true, nama);
    }
    assert.equal(o.retryOnMount, false);
  });

  it('TanStack nyata: sesudah 404, fokus dan pasang ulang tidak meminta lagi', async () => {
    const c = dunia();
    renderDangkal(m.lonceng.default, { akar: GURU });
    let permintaan = 0;
    const opsi = { ...c.kueri[0], queryFn: async () => { permintaan += 1; throw Object.assign(new Error('tidak ada'), { response: { status: 404 } }); } };
    const klien = new QueryClient();
    klien.mount();
    const jeda = () => new Promise((r) => { setTimeout(r, 5); });
    try {
      let lepas = new QueryObserver(klien, opsi).subscribe(() => {});
      await jeda();
      focusManager.setFocused(false);
      focusManager.setFocused(true);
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

  it('403 atau 404 menghapus angka lama dari lencana', () => {
    for (const status of [403, 404]) {
      dunia({ useQuery: () => ({ data: 3, error: { response: { status } } }) });
      const pohon = renderDangkal(m.lonceng.default, { akar: GURU }).render();
      assert.equal(cariNama(pohon, 'Badge').props.badgeContent, 0, String(status));
    }
  });
});

describe('galat dan halaman ganda', () => {
  const gambar = (lain) => {
    dunia({ useInfiniteQuery: () => ({ isPending: false, isError: false, refetch: () => {}, fetchNextPage: () => {}, ...lain }) });
    const d = renderDangkal(m.halaman.default);
    const pohon = d.render();
    d.bongkar();
    return pohon;
  };

  it('429: Coba lagi terkunci selama Retry-After', () => {
    const pohon = gambar({ isError: true, errorUpdatedAt: 1, error: { response: { status: 429, headers: { 'retry-after': '30' } } } });
    const galatKp = cariNama(pohon, 'GalatKp');
    assert.equal(galatKp.props.ulangDikunci, 30);
    assert.match(galatKp.props.pesan, /30 detik/);
  });

  it('butir sama di dua halaman tampil sekali', () => {
    const halaman = { butir: BUTIR, page: 1, limit: 2, total: 4, belumDibaca: 1 };
    const pohon = gambar({ data: { pages: [halaman, { ...halaman, page: 2 }] } });
    assert.deepEqual(butirPohon(pohon).map((b) => b.props.butir.id), ['1881', '1882']);
  });
});
