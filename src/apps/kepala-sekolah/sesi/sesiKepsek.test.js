// Sesi Mengajar kepala sekolah: rute GET sendiri, kunci kueri terpisah dari admin, tanpa aksi pengingat, tanpa rute admin,
// data ditutup pada 403 dan 404. Data contoh mengikuti kontrak v1.2.
import { readFileSync, readdirSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

const token = `x.${btoa(JSON.stringify({ exp: 4_000_000_000 })).replace(/=+$/, '')}.y`;
const AKUN = { role: 'pegawai', accessToken: token, userId: 7, sekolahId: 's-1', sekolahNama: 'SMK Contoh', timezone_sekolah: 'Asia/Jakarta' };
const AKAR = 'src/apps/admin-sekolah/sesi';

let m;
before(async () => {
  m = await muatModulUji({
    api: 'src/apps/kepala-sekolah/sesi/apiSesiKepsek.js',
    admin: `${AKAR}/api.js`,
    kueri: 'src/apps/kepala-sekolah/sesi/kueriSesiKepsek.js',
    halaman: `${AKAR}/HalamanSesi.jsx`,
    lembar: `${AKAR}/rincian/LembarRincian.jsx`,
    baris: `${AKAR}/daftar/BarisSesi.jsx`,
    hari: `${AKAR}/daftar/KeadaanHari.jsx`,
    gagal: `${AKAR}/daftar/KeadaanGagal.jsx`,
    panduan: `${AKAR}/daftar/PanduanJadwalBaca.jsx`,
    kalender: `${AKAR}/tanggal/Kalender.jsx`,
    catatan: 'src/apps/kepala-sekolah/sesi/CatatanPantau.jsx',
    layar: 'src/views/apps/kepala-sekolah/SesiMengajarPage.jsx',
    menu: 'src/layouts/full/vertical/sidebar/MenuItemsKepalaSekolah.jsx',
  }, {
    tiruan: {
      '^react-router-dom$': `
        export const Link = function Link() { return null; };
        export const useNavigate = () => globalThis.__uji.navigate || (() => {});
        export const useSearchParams = () => [new URLSearchParams(globalThis.__uji.search), () => {}];`,
      'utils/axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };',
      'umum/layar\\.js$': `
        export const PONSEL = '@media ponsel';
        export const useSekarang = () => new Date('2027-01-25T04:30:00.000Z');
        export const usePonsel = () => false;`,
      'konteksToast\\.js$': `
        export const useToast = () => () => {};
        export const KonteksToast = { Provider: function Provider() { return null; } };`,
      'PageContainer$': 'export default function PageContainer() { return null; }',
    },
  });
});

// Jawaban contoh. Server sengaja "salah" menawarkan pengingat, supaya terlihat bahwa web tetap menolaknya.
const BARIS = {
  sesi_id: 's1', jam_mulai: '07:00', jam_selesai: '08:30', kelas: { id: 1, nama: 'X RPL 1' }, mapel: { id: 3, nama: 'Matematika' },
  guru: { pegawai_id: 9, nama: 'Sri Wahyuni, S.Pd.' }, status: 'belum_diisi', bisa_diingatkan: true,
  boleh_lagi_pada: '2027-01-25T05:00:00Z', jurnal_terisi: false,
};
const META = { tanggal: '2027-01-25', hari_ini: '2027-01-25', zona: 'Asia/Jakarta', jam_server: '11:30', keadaan: 'ada', jeda: [] };
const klienContoh = () => {
  const panggilan = [];
  return {
    panggilan,
    get: async (jalur) => {
      panggilan.push(jalur);
      return /\/sesi\/[^?]+/.test(jalur)
        ? { data: { data: { ...BARIS, tidak_hadir: [{ nama: 'Bunga', status: 'sakit' }] } } }
        : { data: { data: [BARIS], meta: META } };
    },
  };
};
const galatHttp = (status, data = {}) => ({ response: { status, data, headers: {} } });

describe('permintaan dan kunci kueri', () => {
  const opsi = { userId: 7, sekolahId: 's-1', hariSekolah: '2027-01-25' };

  it('dua GET kepala sekolah, tanpa rute admin; tanggal tidak sah tidak diteruskan', async () => {
    const klien = klienContoh();
    await m.api.opsiDaftarSesiKepsek(klien, opsi).queryFn();
    await m.api.opsiDaftarSesiKepsek(klien, { ...opsi, tanggal: '2027-01-22' }).queryFn();
    await m.api.opsiDaftarSesiKepsek(klien, { ...opsi, tanggal: '2027-02-30' }).queryFn();
    await m.api.opsiRincianSesiKepsek(klien, { ...opsi, sesiId: 'a/b', tanggal: '2027-01-22' }).queryFn();
    assert.deepEqual(klien.panggilan, [
      '/api/v1/kepala-sekolah/sesi', '/api/v1/kepala-sekolah/sesi?tanggal=2027-01-22', '/api/v1/kepala-sekolah/sesi',
      '/api/v1/kepala-sekolah/sesi/a%2Fb?tanggal=2027-01-22',
    ]);
  });

  it('tidak pernah menawarkan pengingat, apa pun jawaban server', async () => {
    const daftar = await m.api.opsiDaftarSesiKepsek(klienContoh(), opsi).queryFn();
    const rincian = await m.api.opsiRincianSesiKepsek(klienContoh(), { ...opsi, sesiId: 's1', tanggal: '2027-01-25' }).queryFn();
    for (const sesi of [daftar.daftar[0], rincian.rincian]) {
      assert.equal(sesi.bisaDiingatkan, false);
      assert.equal(sesi.bolehLagiPada, null);
    }
  });

  it('kunci memuat akun dan sekolah, terpisah dari admin; hanya rincian dianggap memuat nama murid', () => {
    const daftar = m.api.opsiDaftarSesiKepsek(klienContoh(), opsi).queryKey;
    const rincian = m.api.opsiRincianSesiKepsek(klienContoh(), { ...opsi, sesiId: 's1', tanggal: '2027-01-25' });
    assert.deepEqual(daftar, ['kepala-sekolah', 7, 'sesi', 's-1', 'daftar', 'kini:2027-01-25']);
    assert.deepEqual(rincian.queryKey, ['kepala-sekolah', 7, 'sesi', 's-1', 'rincian', '2027-01-25', 's1']);
    assert.notEqual(daftar[0], m.admin.AKAR_KUNCI_SESI);
    assert.equal(rincian.gcTime, 0);
    assert.equal(m.api.adalahKunciRincianSesiKepsek(rincian.queryKey, 7), true);
    assert.equal(m.api.adalahKunciRincianSesiKepsek(rincian.queryKey, undefined), true);
    assert.equal(m.api.adalahKunciRincianSesiKepsek(rincian.queryKey, 8), false);
    assert.equal(m.api.adalahKunciRincianSesiKepsek(daftar, 7), false);
    assert.equal(m.api.adalahKunciRincianSesiKepsek(['lain', 7, 'sesi', 's-1', 'rincian'], 7), false);
  });

  it('403 ditandai tanpa akses; 404 tidak, dan bentuk galatnya tetap', async () => {
    for (const [status, ditandai] of [[403, true], [404, undefined]]) {
      const klien = { get: async () => { throw galatHttp(status); } };
      const galat = await m.api.opsiRincianSesiKepsek(klien, { ...opsi, userId: status, sesiId: 's1', tanggal: '2027-01-25' })
        .queryFn().then(() => null, (e) => e);
      assert.equal(galat.response.status, status);
      assert.equal(galat.info?.tanpaAkses, ditandai, String(status));
    }
  });

  it('kueri berhenti bila akun tidak aktif atau sesi belum dipilih', () => {
    assert.equal(m.api.sesiKepsekAktif(AKUN), true);
    assert.equal(m.api.sesiKepsekAktif({ ...AKUN, role: 'admin sekolah' }), false);
    assert.equal(m.api.sesiKepsekAktif({ ...AKUN, accessToken: null }), false);
    assert.equal(m.api.opsiRincianSesiKepsek(klienContoh(), { ...opsi, sesiId: null, tanggal: '2027-01-25' }).enabled, false);
  });
});

describe('hook kepala sekolah', () => {
  it('403 membuang cache privat dan menuju halaman terlarang', () => {
    const navigasi = [];
    const qc = new QueryClient();
    const bernama = ['kepala-sekolah', 7, 'sesi', 's-1', 'rincian', '2027-01-25', 's1'];
    qc.setQueryData(bernama, { rincian: { tidakHadir: [{ nama: 'Bunga' }] } });
    globalThis.__uji = {
      state: { user: AKUN }, queryClient: qc, navigate: (...a) => navigasi.push(a),
      useQuery: () => ({ error: Object.assign(new Error('403'), { info: { tanpaAkses: true } }) }),
    };
    renderDangkal(function Uji() { m.kueri.useDaftarSesiKepsek(null); return null; });
    assert.deepEqual(navigasi, [['/forbidden', { replace: true }]]);
    assert.equal(qc.getQueryData(bernama), undefined);
  });

  it('penanda libur tidak meminta apa pun', () => {
    assert.deepEqual(m.kueri.useTanpaPenandaLibur(), { data: undefined, isError: false });
  });

  it('panel dilepas: rincian bernama tidak tertinggal di tembolok', async () => {
    const qc = new QueryClient();
    const opsi = m.api.opsiRincianSesiKepsek(klienContoh(), { userId: 7, sekolahId: 's-1', sesiId: 's1', tanggal: '2027-01-25', hariSekolah: '2027-01-24' });
    const pengamat = new QueryObserver(qc, { ...opsi, gcTime: 5 });
    const lepas = pengamat.subscribe(() => {});
    await new Promise((r) => { setTimeout(r, 20); });
    assert.ok(qc.getQueryData(opsi.queryKey));
    lepas();
    await new Promise((r) => { setTimeout(r, 30); });
    assert.equal(qc.getQueryData(opsi.queryKey), undefined);
  });
});

const PORTAL = () => {
  const layar = renderDangkal(m.layar.SesiMengajarPage).render();
  return cariSemua(layar, (el) => Boolean(el.props.value?.hanyaBaca))[0].props.value;
};

const pasang = ({ konteks, hasil = {}, search = '' } = {}) => {
  globalThis.__uji = {
    konteks, search, state: { user: AKUN }, location: { pathname: '/dashboard/kepala-sekolah/sesi' }, navigate: () => {},
    queryClient: { removeQueries: () => {}, cancelQueries: () => {} },
    useQuery: () => ({ data: undefined, isError: false, error: null, refetch: () => {}, ...hasil }),
    useMutation: () => { throw new Error('portal baca tidak boleh membuat mutasi'); },
    params: {},
  };
};
const dataHalaman = {
  daftar: [{ sesiId: 's1', status: 'belum_diisi', kelas: { id: 1, nama: 'X RPL 1' }, mapel: { id: 3, nama: 'Matematika' } }],
  meta: { tanggal: '2027-01-25', hariIni: '2027-01-25', zona: 'Asia/Jakarta', keadaan: 'ada', jeda: [] },
};

describe('halaman', () => {
  let portal;
  before(() => {
    globalThis.__uji = { state: { user: AKUN }, queryClient: {} };
    portal = PORTAL();
  });

  it('halaman memberi portal baca dengan hook kepala sekolah dan catatan', () => {
    assert.equal(portal.hanyaBaca, true);
    for (const kunci of ['useDaftar', 'useBuang', 'useRincian', 'useLibur']) assert.equal(typeof portal[kunci], 'function', kunci);
    globalThis.__uji = { state: { user: AKUN } };
    assert.match(teksPohon(renderDangkal(m.catatan.default).render()), /^Kepala sekolah memantau\. Mengingatkan guru dan mengatur pengganti dilakukan admin sekolah\.$/);
    globalThis.__uji = { state: { user: { ...AKUN, bentukPendidikan: 'MA' } } };
    assert.match(teksPohon(renderDangkal(m.catatan.default).render()), /memantau/);
  });

  it('parameter saringan pengganti diteruskan ke daftar, nilai lain diabaikan', () => {
    for (const [search, harapan] of [['status=menunggu_pengganti', 'menunggu_pengganti'], ['status=semua', undefined], ['', undefined]]) {
      pasang({ konteks: portal, hasil: { data: dataHalaman }, search });
      assert.equal(cariNama(renderDangkal(m.halaman.default).render(), 'DaftarSesi').props.statusAwal, harapan);
    }
  });

  it('data tampil; 403, 404, dan 404 berkode menutup data dan panel', () => {
    pasang({ konteks: portal, hasil: { data: dataHalaman }, search: 'sesi=s1' });
    let pohon = renderDangkal(m.halaman.default).render();
    assert.equal(cariNama(pohon, 'DaftarSesi').props.data, dataHalaman);
    assert.equal(cariNama(pohon, 'PanelRincian').props.sesiId, 's1');
    assert.ok(cariNama(pohon, 'CatatanPantau'));
    for (const galat of [galatHttp(403), galatHttp(404), galatHttp(404, { kode: 'TIDAK_DITEMUKAN' })]) {
      pasang({ konteks: portal, hasil: { data: dataHalaman, isError: true, error: galat }, search: 'sesi=s1' });
      pohon = renderDangkal(m.halaman.default).render();
      assert.equal(cariNama(pohon, 'DaftarSesi').props.data, undefined, JSON.stringify(galat.response));
      assert.equal(cariNama(pohon, 'PanelRincian'), null);
    }
  });

  it('?tanggal= dan ?sesi= yang tidak sah diabaikan', () => {
    pasang({ konteks: portal, hasil: { data: dataHalaman }, search: 'tanggal=2027-02-30&sesi=lain' });
    const pohon = renderDangkal(m.halaman.default).render();
    assert.equal(cariNama(pohon, 'NavigasiTanggal').props.tanggal, '2027-01-25');
    assert.equal(cariNama(pohon, 'PanelRincian').props.sesiId, null);
  });

  const TETAP = new Set(['PenandaStatus', 'IkonBerlangsung', 'IkonBerhalangan', 'TombolIngatkan']);
  const bentang = (n) => {
    if (Array.isArray(n)) return n.map(bentang);
    if (!n?.$$typeof) return n;
    if (typeof n.type === 'function' && !globalThis.__ujiKomponen.has(namaElemen(n)) && !TETAP.has(namaElemen(n))) {
      return bentang(renderDangkal(n.type, n.props).render());
    }
    return { ...n, props: Object.fromEntries(Object.entries(n.props).map(([k, v]) => [k, bentang(v)])) };
  };

  it('panel rincian: tanpa tombol dan tanpa petunjuk pengingat; riwayat tetap terbaca', () => {
    for (const status of ['belum_diisi', 'guru_nonaktif', 'guru_berhalangan']) {
      const rincian = {
        sesiId: 's1', status, jamMulai: '07:00', jamSelesai: '08:30', kelas: { nama: 'X RPL 1' }, mapel: { nama: 'Matematika' },
        guru: null, bisaDiingatkan: false, bolehLagiPada: null, diingatkanPada: '2027-01-25T02:12:00.000Z', tidakHadir: [],
        jurnal: null, pengingat: [{ pada: '2027-01-25T02:12:00.000Z', oleh: 'Ratna' }],
      };
      pasang({ konteks: portal, hasil: { data: { rincian, meta: null } } });
      const pohon = bentang(renderDangkal(m.lembar.default, { sesiId: 's1', tanggal: '2027-01-25', onTutup: () => {} }).render());
      assert.equal(cariNama(pohon, 'TombolIngatkan'), null, status);
      assert.doesNotMatch(teksPohon(pohon), /Pengingat tidak tersedia|Bisa diingatkan|Terakhir diingatkan/, status);
      assert.match(teksPohon(pohon), /diingatkan oleh Ratna/, status);
    }
  });

  it('baris daftar: tanpa tombol Ingatkan walau datanya masih membolehkan', () => {
    const sesi = {
      sesiId: 's1', status: 'belum_diisi', kelas: { nama: 'X RPL 1' }, mapel: { nama: 'Matematika' }, guru: null,
      bisaDiingatkan: true, bolehLagiPada: '2027-01-25T05:00:00Z',
    };
    const gambar = (konteks) => {
      pasang({ konteks });
      return renderDangkal(m.baris.default, { sesi, meta: { zona: 'Asia/Jakarta' }, onBuka: () => {} }).render();
    };
    assert.equal(cariNama(gambar(portal), 'TombolIngatkan'), null);
    assert.ok(cariNama(gambar({}), 'TombolIngatkan'), 'kontrol positif: admin tetap punya tombol');
  });

  const meta = (keadaan) => ({ tanggal: '2027-01-25', hariIni: '2027-01-25', zona: 'Asia/Jakarta', keadaan, jeda: [] });

  it('keadaan hari dan gagal tanpa tautan ke halaman admin', () => {
    pasang({ konteks: portal });
    const hari = (keadaan) => renderDangkal(m.hari.default, { meta: meta(keadaan), tanggal: '2027-01-25', hariIni: '2027-01-25', onUbahTanggal: () => {} }).render();
    assert.equal(cariNama(hari('tanpa_sesi'), 'BlokKosong').props.aksi, null);
    assert.equal(namaElemen(hari('belum_ada_jadwal')), 'PanduanJadwalBaca');
    const gagal = renderDangkal(m.gagal.KeadaanGagal, {
      galat: { pesan: 'x', bisaUlang: false, belumTersedia: false, tanpaSemester: true }, onUlang: () => {}, bukanHariIni: false, onUbahTanggal: () => {},
    }).render();
    assert.equal(cariNama(gagal, 'BlokKosong').props.aksi, null);
    assert.match(cariNama(gagal, 'BlokKosong').props.teks, /admin sekolah mengaktifkan semester/);
    const panduan = renderDangkal(m.panduan.default).render();
    assert.match(teksPohon(panduan), /Jadwal disusun oleh admin sekolah\..*Disusun admin sekolah/s);
    assert.equal(cariSemua(panduan, (_el, n) => n === 'Link').length, 0);
  });

  it('kalender tidak memanggil kalender admin', () => {
    const kueri = [];
    pasang({ konteks: portal });
    globalThis.__uji.useQuery = (o) => { kueri.push(o); return {}; };
    renderDangkal(m.kalender.default, { tanggal: '2027-01-25', hariIni: '2027-01-25', onPilih: () => {} });
    assert.deepEqual(kueri, []);
  });
});

describe('menu, rute, dan pagar berkas', () => {
  it('"Sesi Mengajar" tepat sesudah "Kehadiran Murid", di bawah penjaga portal kepala sekolah', () => {
    const judul = m.menu.default.map((i) => i.title);
    assert.equal(judul[judul.indexOf('Kehadiran Murid') + 1], 'Sesi Mengajar');
    const router = readFileSync(new URL('../../../routes/Router.jsx', import.meta.url), 'utf8');
    const awal = router.indexOf("path: 'dashboard/kepala-sekolah'");
    const blok = router.slice(awal, router.indexOf("path: 'dashboard/presensi-pegawai'", awal));
    assert.match(blok, /requirePortal="kepala-sekolah"/);
    assert.match(blok, /path: 'sesi', element: <KepsekSesiMengajar \/>/);
  });

  it('berkas kepala sekolah hanya membaca: tanpa POST, rute admin, log, atau penyimpanan', () => {
    const folder = new URL('.', import.meta.url);
    const berkas = [
      ...readdirSync(folder).filter((n) => !n.endsWith('.test.js')).map((n) => new URL(n, folder)),
      new URL('../../../views/apps/kepala-sekolah/SesiMengajarPage.jsx', import.meta.url),
    ];
    for (const b of berkas) {
      const isi = readFileSync(b, 'utf8');
      assert.doesNotMatch(isi, /\.(post|put|patch|delete)\(|useMutation|admin-sekolah\/(monitoring|kalender)|console\.|localStorage|sessionStorage|telemetri/, b.pathname);
    }
  });
});
