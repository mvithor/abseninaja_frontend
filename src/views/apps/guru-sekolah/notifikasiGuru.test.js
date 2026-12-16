// Sambungan Notifikasi portal guru: lonceng di bilah atas, halaman daftar, tandai dibaca, baca semua, dan tautan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
  const catatan = { kueri: [], mutasi: [], tandai: [], batalkan: [], get: [], patch: [], post: [], ambil: 0 };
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
    useMutation: (o) => {
      catatan.mutasi.push(o);
      return { mutate: (v) => { o.mutationFn(v); o.onSettled?.(); }, isPending: false, isError: false };
    },
    queryClient: { invalidateQueries: (q) => catatan.batalkan.push(q.queryKey) },
    get: async (j, o) => { catatan.get.push([j, o?.params]); return { data: { data: BUTIR, meta: { page: 1, limit: 1, total: 2, belum_dibaca: 1 } } }; },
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
    assert.equal(await o.queryFn(), 1);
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

  it('butir berhalaman web: tautan, dan klik menandai dibaca lalu menyegarkan', () => {
    const c = dunia();
    const [b] = butirPohon(renderDangkal(m.halaman.default).render());
    assert.equal(b.props.tujuan, `${GURU}/perangkat-ajar?dokumen=ea9a`);
    const { pohon } = gambarButir(b);
    const tautan = cariSemua(pohon(), (e) => e.props.to)[0];
    assert.equal(tautan.props.to, b.props.tujuan);
    tautan.props.onClick();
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

  it('Tandai semua dibaca: satu POST', () => {
    const c = dunia();
    const pohon = renderDangkal(m.halaman.default).render();
    cariSemua(pohon, (e) => e.type === 'button' && teksPohon(e) === 'Tandai semua dibaca')[0].props.onClick();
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
