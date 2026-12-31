// Sambungan Notifikasi pegawai: lonceng dan panelnya di bilah atas, halaman daftar, tandai dibaca, baca semua, dan tautan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  focusManager, MutationObserver, onlineManager, QueryClient, QueryObserver,
} from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import {
  pakaiIsiDesainBk, pakaiIsiDesainGuru, pakaiIsiDesainKepsek, pakaiIsiDesainWaka,
} from '../../../theme/admin/rute.js';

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
    bilahBk: 'src/layouts/guru-bk/BilahAtasBk.jsx',
    portalBk: 'src/layouts/guru-bk/portalKerangkaBk.js',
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

const tombolLonceng = (akar) => {
  const luar = renderDangkal(m.lonceng.default, { akar }).render();
  const inti = cariNama(luar, 'Lonceng');
  return renderDangkal(inti.type, inti.props);
};
const gambarTombol = (akar) => tombolLonceng(akar).render();
/** Menekan lonceng lalu menggambar isi panelnya; `kaki` menggambar tab dan tombol bawahnya. */
const bukaLonceng = (akar = GURU) => {
  const d = tombolLonceng(akar);
  cariSemua(d.render(), (e) => e.props['aria-haspopup'] === 'dialog')[0].props.onClick({ currentTarget: {} });
  const isi = cariNama(d.render(), 'PanelNotifikasi');
  const panel = renderDangkal(isi.type, isi.props);
  const kaki = () => {
    const el = cariNama(panel.render(), 'PanelLonceng');
    return renderDangkal(el.type, el.props).render();
  };
  return { tombol: () => d.render(), isi: () => panel.render(), kaki };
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

  it('menampilkan jumlah server dan panelnya menautkan ke halaman portalnya', () => {
    dunia({ useQuery: () => ({ data: 3 }) });
    for (const akar of [GURU, ARSIP, '/dashboard/kepala-sekolah', '/dashboard/guru-bk', '/dashboard/waka-kurikulum']) {
      const l = bukaLonceng(akar);
      assert.equal(cariNama(l.tombol(), 'IconButton').props['aria-label'], 'Notifikasi, 3 belum dibaca');
      assert.equal(cariNama(l.tombol(), 'Badge').props.badgeContent, 3);
      assert.equal(cariNama(l.kaki(), 'Link').props.to, `${akar}/notifikasi`);
    }
  });

  it('belum ada angka: tanpa lencana karangan', () => {
    dunia();
    const pohon = gambarTombol(GURU);
    assert.equal(cariNama(pohon, 'IconButton').props['aria-label'], 'Notifikasi');
    assert.equal(cariNama(pohon, 'Badge').props.badgeContent, 0);
  });

  it('sesi presensi terbatas: tanpa lonceng dan tanpa permintaan', () => {
    const c = dunia({ state: { user: akun(['guru_mapel'], { accessToken: jwt({ aksesPresensiWeb: 'SAJA' }) }) } });
    assert.equal(renderDangkal(m.lonceng.default, { akar: GURU }).render(), null);
    assert.equal(c.kueri[0].enabled, false);
  });

  it('bilah atas Guru BK memasangnya, termasuk untuk sesi presensi', () => {
    for (const portal of [m.portalBk.PORTAL_KERANGKA_BK, m.portalBk.PORTAL_BK_PRESENSI]) {
      dunia();
      const pohon = renderDangkal(m.bilahBk.default, { desktop: true, ponsel: false, menuItems: [], portal }).render();
      assert.equal(cariNama(pohon, 'LoncengNotifikasi').props.akar, '/dashboard/guru-bk');
    }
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
  // Potongan Router dari satu portal sampai portal berikutnya.
  const blokPortal = (awalan) => {
    const mulai = router.indexOf(awalan);
    assert.ok(mulai > 0, awalan);
    const akhir = router.indexOf("path: 'dashboard/", mulai + awalan.length);
    return router.slice(mulai, akhir < 0 ? undefined : akhir);
  };

  it('halaman terdaftar di portal guru dan Arsip, berisi desain', () => {
    for (const awalan of ["path: 'dashboard/guru-sekolah',", "path: 'dashboard/guru-arsip',"]) {
      assert.match(blokPortal(awalan), /path: 'notifikasi', element: <GuruNotifikasi \/>/, awalan);
    }
    assert.equal(pakaiIsiDesainGuru(`${GURU}/notifikasi`), true);
    assert.equal(pakaiIsiDesainGuru(`${ARSIP}/notifikasi`), true);
  });
});

describe('rute portal pegawai lain', () => {
  const router = readFileSync(new URL('../../../routes/Router.jsx', import.meta.url), 'utf8');

  it('kepala sekolah, Waka, dan Guru BK memakai halaman yang sama, berisi desain', () => {
    for (const portal of ['kepala-sekolah', 'waka-kurikulum', 'guru-bk']) {
      const mulai = router.indexOf(`path: 'dashboard/${portal}',`);
      const blok = router.slice(mulai, router.indexOf("path: 'dashboard/", mulai + 20));
      assert.match(blok, /path: 'notifikasi', element: <GuruNotifikasi \/>/, portal);
    }
    assert.equal(pakaiIsiDesainKepsek('/dashboard/kepala-sekolah/notifikasi'), true);
    assert.equal(pakaiIsiDesainWaka('/dashboard/waka-kurikulum/notifikasi'), true);
    assert.equal(pakaiIsiDesainBk('/dashboard/guru-bk/notifikasi'), true);
  });

  it('halaman menyebut pembaca menurut portalnya', () => {
    for (const [jalur, pembaca] of [
      [GURU, 'guru'], [ARSIP, 'guru'], ['/dashboard/kepala-sekolah', 'kepala sekolah'],
      ['/dashboard/waka-kurikulum', 'Waka Kurikulum'], ['/dashboard/guru-bk', 'Guru BK'],
    ]) {
      dunia({
        location: { pathname: `${jalur}/notifikasi` },
        useInfiniteQuery: () => ({ data: { pages: [{ butir: [], page: 1, limit: 20, total: 0, belumDibaca: 0 }] }, isError: false }),
      });
      assert.match(teksPohon(renderDangkal(m.halaman.default).render()), new RegExp(`dari sekolah untuk ${pembaca}\\.`), jalur);
    }
  });
});

describe('panel lonceng', () => {
  const hasil = (butir = BUTIR) => ({ data: { butir, page: 1, limit: 20, total: butir.length, belumDibaca: 1 }, isPending: false, isError: false });
  // `catatan.kueri` memuat kueri jumlah dan panel; panel dijawab `panel`, lonceng dijawab `jumlah`.
  const pasang = ({ panel = hasil(), jumlah = 1, ...lain } = {}) => {
    const pindah = [];
    const c = dunia({ navigate: (j) => pindah.push(j), ...lain });
    globalThis.__uji.useQuery = (o) => { c.kueri.push(o); return o.queryKey[1] === 'panel' ? panel : { data: jumlah }; };
    return { c, pindah };
  };
  const baris = (pohon) => cariSemua(pohon, (_e, n) => n === 'BarisLonceng');

  it('daftar baru diminta saat panel dibuka: satu GET; tab Belum dibaca memakai unread=1', async () => {
    const { c } = pasang();
    gambarTombol(GURU);
    assert.deepEqual([...new Set(c.kueri.map((o) => o.queryKey[1]))], ['jumlah']);
    const l = bukaLonceng();
    l.isi();
    const panel = () => c.kueri.filter((o) => o.queryKey[1] === 'panel').at(-1);
    await panel().queryFn({});
    assert.deepEqual(c.get.at(-1), [API, { unread: undefined, limit: 20 }]);
    assert.deepEqual(c.cache.at(-1), [['guru-notifikasi', 'jumlah', 7, 's-1'], 1]);
    cariSemua(l.kaki(), (e) => e.props.role === 'tab' && teksPohon(e) === 'Belum dibaca 1')[0].props.onClick();
    l.isi();
    await panel().queryFn({});
    assert.deepEqual(c.get.at(-1), [API, { unread: 1, limit: 20 }]);
  });

  it('baris bertujuan: ditandai dibaca, panel tertutup, lalu berpindah', async () => {
    const { c, pindah } = pasang();
    const l = bukaLonceng();
    const [satu] = baris(l.isi());
    assert.deepEqual([satu.props.judul, satu.props.baru], ['Kunci unggah dibuka', true]);
    satu.props.onClick();
    await c.selesai();
    assert.deepEqual(c.patch, [`${API}/1881/read`]);
    assert.deepEqual(pindah, [`${GURU}/perangkat-ajar?dokumen=ea9a`]);
    assert.equal(cariNama(l.tombol(), 'PanelNotifikasi'), null);
  });

  it('baris tanpa tujuan: hanya ditandai dibaca, tidak berpindah dan panel tetap terbuka', async () => {
    const tanpa = { ...BUTIR[1], read_at: null };
    const { c, pindah } = pasang({ panel: hasil([tanpa]) });
    const l = bukaLonceng();
    baris(l.isi())[0].props.onClick();
    await c.selesai();
    assert.deepEqual(c.patch, [`${API}/1882/read`]);
    assert.deepEqual(pindah, []);
    assert.ok(cariNama(l.tombol(), 'PanelNotifikasi'));
  });

  it('pesan Waka membuka halaman Waka tanpa nama guru di alamat', async () => {
    const butir = {
      id: '9', title: 'Rini mengunggah ATP', template_key: 'PERANGKAT_AJAR_DIUNGGAH', read_at: '2026-12-16T00:00:00Z',
      created_at: '2026-12-16T00:00:00Z', tujuan: { guru_id: 41, semester_ajaran_id: 's-1' },
    };
    const { pindah } = pasang({ panel: hasil([butir]), state: { user: akun(['waka_kurikulum']) } });
    baris(bukaLonceng('/dashboard/waka-kurikulum').isi())[0].props.onClick();
    assert.deepEqual(pindah, ['/dashboard/waka-kurikulum/perangkat-ajar/guru/41?semester=s-1']);
  });

  it('kaki: dua tombol bila ada yang belum dibaca; tandai semua mengirim satu POST', async () => {
    const { c } = pasang();
    const kaki = bukaLonceng().kaki();
    assert.equal(teksPohon(cariNama(kaki, 'Link')), 'Lihat semua');
    cariSemua(kaki, (e) => e.props.className === 'nop-b')[0].props.onClick();
    await c.selesai();
    assert.deepEqual(c.post, [`${API}/read-all`]);
  });

  it('kaki: semua sudah dibaca tinggal satu tombol', () => {
    pasang({ jumlah: 0 });
    const kaki = bukaLonceng().kaki();
    assert.equal(teksPohon(cariNama(kaki, 'Link')), 'Lihat semua notifikasi');
    assert.equal(cariSemua(kaki, (e) => e.props.className === 'nop-b').length, 0);
  });

  it('kosong, memuat, dan gagal', () => {
    pasang({ panel: hasil([]) });
    assert.equal(cariNama(bukaLonceng().isi(), 'KosongLonceng').props.belumSaja, false);
    pasang({ panel: { isPending: true, isError: false } });
    assert.match(teksPohon(bukaLonceng().isi()), /Memuat notifikasi\./);
    const gagal = (status) => {
      pasang({ panel: { isPending: false, isError: true, error: { response: { status, headers: {} } }, refetch: () => {} } });
      return bukaLonceng().isi();
    };
    assert.equal(cariSemua(gagal(500), (e) => e.props.className === 'nop-ulang').length, 1);
    assert.equal(cariSemua(gagal(403), (e) => e.props.className === 'nop-ulang').length, 0);
    assert.match(teksPohon(gagal(403)), /tidak dapat membuka notifikasi/);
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
      assert.equal(cariNama(gambarTombol(GURU), 'Badge').props.badgeContent, 0, String(status));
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
