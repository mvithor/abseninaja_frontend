// Sambungan riwayat izin wali terhadap bentuk nyata backend (`src/wali/layanan-perizinan.js`, uji
// `portal-perizinan.test.js`): satu permintaan per anak, tampilan lama saat 404, dan alasan penolakan.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

// Bentuk persis jawaban server: daftar memuat enam bidang, rincian sepuluh.
const BUTIR = { id: 'z1', jenis_izin: 'Sakit', tanggal_mulai: '2026-12-01', tanggal_selesai: '2026-12-02', status: 'Ditolak', diajukan_at: '2026-12-01T01:00:00.000Z' };
const DAFTAR = { data: [BUTIR, { ...BUTIR, id: 'z2', jenis_izin: 'Izin', status: 'Menunggu' }] };
const RINCIAN = {
  data: { ...BUTIR, siswa_id: 's1', alasan: null, catatan_admin: 'kurang bukti', ada_lampiran: false },
};
const TIDAK_ADA_404 = { status: 404, data: { msg: 'Data perizinan tidak ditemukan', kode: 'DATA_TIDAK_DITEMUKAN' } };

const TIRUAN_ROUTER = `
const u = () => globalThis.__uji;
export const useNavigate = () => (ke, opsi) => { u().navigasi.push([ke, opsi]); };
export const useParams = () => u().params || {};
export const useLocation = () => u().location;
export const useSearchParams = () => [new URLSearchParams(), () => {}];
export const Link = function Link() { return null; };
`;
const TIRUAN_SESI = 'export const useSesiMobile = () => globalThis.__uji.sesi;';
const TIRUAN_API = 'export const masukMobile = () => {};';
const TIRUAN_HTTP = 'export default { get: (...a) => globalThis.__uji.get(...a) };';

let m; // layar, dengan hook data ditiru
let asli; // hook data sungguhan

before(async () => {
  asli = await muatModulUji({ hook: 'src/apps/wali/izin/useIzinServer.js', data: 'src/apps/wali/izin/dataIzin.js' }, {
    tiruan: { 'utils/axiosInstance$': TIRUAN_HTTP },
  });
  m = await muatModulUji({
    riwayat: 'src/apps/wali/izin/RiwayatPengajuan.jsx',
    rincian: 'src/views/apps/wali/IzinDetailWali.jsx',
    izin: 'src/views/apps/wali/IzinWali.jsx',
    ajukan: 'src/views/apps/wali/AjukanIzinWali.jsx',
  }, {
    tiruan: {
      '^react-router-dom$': TIRUAN_ROUTER,
      'utils/axiosInstance$': TIRUAN_HTTP,
      'wali-mobile/sesiMobile$': TIRUAN_SESI,
      'wali-mobile/apiMobile$|^\\./apiMobile$': TIRUAN_API,
      'wali-mobile/useMobileWali$': `
        const u = () => globalThis.__uji;
        export const useRekapIzin = () => u().rekap;
        export const useRiwayatIzin = () => ({});
        export const useAnakIzin = () => ({});
        export const useJenisIzin = () => ({});
        export const useAjukanIzin = () => ({ mutateAsync: async () => u().jawabanKirim });`,
      'wali/pantau/useAnakPantau$': 'export default () => globalThis.__uji.anak;',
      'wali/izin/useIzinServer$|^\\./useIzinServer$': `
        export const useDaftarIzin = (...a) => globalThis.__uji.daftar(...a);
        export const useRincianIzin = (...a) => { globalThis.__uji.argumenRincian = a; return { isPending: true }; };`,
    },
  });
});

const penyimpanan = () => {
  const isi = new Map();
  return {
    getItem: (k) => isi.get(k) ?? null,
    setItem: (k, v) => isi.set(k, String(v)),
    removeItem: (k) => isi.delete(k),
    key: (i) => [...isi.keys()][i] ?? null,
    get length() { return isi.size; },
  };
};

const DUA_ANAK = { q: { isPending: false }, daftar: [{ id: 's1', nama: 'Satu' }, { id: 's2', nama: 'Dua' }], anak: { id: 's1', nama: 'Satu' }, pilih: () => {} };
const SATU_ANAK = { ...DUA_ANAK, daftar: [DUA_ANAK.daftar[0]] };
const simpanLokal = (userId, daftar) => globalThis.localStorage.setItem(`abseninaja_wali_izin_terkirim:${userId}`, JSON.stringify(daftar));

beforeEach(() => {
  globalThis.localStorage = penyimpanan();
  globalThis.__uji = {
    state: { user: { userId: 7, timezone_sekolah: 'Asia/Jakarta' } },
    sesi: { status: 'aktif', userId: 7, timeZone: 'Asia/Jakarta' },
    location: { pathname: '/dashboard/wali/izin', search: '', state: null },
    navigasi: [],
    rekap: { isSuccess: true },
    anak: DUA_ANAK,
    daftar: () => ({ isPending: true }),
  };
});

const galat = (status, data) => ({ isError: true, isPending: false, data, error: { response: { status } }, refetch: () => {} });
const CADANGAN = 'tampilan lama';
const gambar = () => renderDangkal(m.riwayat.default, { cadangan: CADANGAN }).render();
const bernama = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);

describe('riwayat pengajuan', () => {
  it('404 pada satu anak memakai tampilan lama persis, tanpa kartu baru', () => {
    globalThis.__uji.anak = SATU_ANAK;
    globalThis.__uji.daftar = () => galat(404);
    const pohon = gambar();
    assert.equal(teksPohon(pohon), CADANGAN);
    assert.equal(bernama(pohon, 'PilihAnak').length, 0);
    assert.equal(bernama(pohon, 'KartuPengajuan').length, 0);
  });

  it('404 dengan lebih dari satu anak tetap menampilkan pemilih anak', () => {
    globalThis.__uji.daftar = () => galat(404);
    const pohon = gambar();
    assert.equal(bernama(pohon, 'PilihAnak').length, 1);
    assert.match(teksPohon(pohon), /tampilan lama/);
  });

  it('tanpa daftar anak memakai tampilan lama', () => {
    globalThis.__uji.anak = { q: { isPending: false }, daftar: [], anak: null, pilih: () => {} };
    assert.equal(gambar(), CADANGAN);
  });

  it('galat lain memberi tahu dan tetap menampilkan tampilan lama; 403 membuang data lama', () => {
    globalThis.__uji.daftar = () => galat(500);
    assert.match(teksPohon(gambar()), /gagal dimuat[\s\S]*tampilan lama/);
    globalThis.__uji.daftar = () => galat(403, []);
    assert.equal(bernama(gambar(), 'KartuPengajuan').length, 0);
  });

  it('hanya anak terpilih yang diminta, dan kartu dikunci per akun', () => {
    const diminta = [];
    globalThis.__uji.daftar = (id) => { diminta.push(id); return { data: [] }; };
    const [kartu] = bernama(gambar(), 'KartuPengajuan');
    assert.deepEqual([...new Set(diminta)], ['s1']);
    globalThis.__uji.sesi = { ...globalThis.__uji.sesi, userId: 8 };
    assert.notEqual(bernama(gambar(), 'KartuPengajuan')[0].key, kartu.key);
  });
});

describe('kartu pengajuan', () => {
  const kartu = (server) => {
    const layar = renderDangkal(m.riwayat.KartuPengajuan, { server, siswaId: 's1' });
    return { layar, pohon: () => layar.render() };
  };
  const teksBaris = (pohon) => bernama(pohon, 'IsiBaris').map((el) => teksPohon(el.type(el.props)));

  it('baris server menautkan ke rincian anak lalu pengajuan; alasan penolakan hanya pada yang ditolak', () => {
    const pohon = kartu(asli.data.petakanDaftarIzin(DAFTAR)).pohon();
    assert.deepEqual(cariSemua(pohon, (el) => el.props.to).map((el) => el.props.to), ['/dashboard/wali/izin/s1/z1', '/dashboard/wali/izin/s1/z2']);
    const [ditolak, menunggu] = teksBaris(pohon);
    assert.match(ditolak, /Lihat alasan penolakan/);
    assert.doesNotMatch(menunggu, /Lihat alasan penolakan/);
  });

  it('kategori_izin tampil bila server mengirimnya, dan tidak tampil apa-apa bila tidak', () => {
    const data = { data: [{ ...BUTIR, id: 'k1', kategori_izin: 'Dispensasi' }, BUTIR] };
    const [dengan, tanpa] = teksBaris(kartu(asli.data.petakanDaftarIzin(data)).pohon());
    assert.match(dengan, /Sakit · Dispensasi/);
    assert.doesNotMatch(tanpa, /·\s*(Dispensasi|undefined)|Sakit · (?!diajukan)/);
  });

  it('tombol sembunyikan hanya pada catatan perangkat, dan menghapusnya', () => {
    simpanLokal(7, [{ id: 'z9', siswa_id: 's1', jenis: 'Izin', tanggal_mulai: '2026-12-20', tanggal_selesai: '2026-12-20', dikirim_pada: '2026-12-21T00:00:00Z' }]);
    const k = kartu(asli.data.petakanDaftarIzin(DAFTAR));
    const sembunyikan = (p) => cariSemua(p, (el) => el.props['aria-label'] === 'Sembunyikan pengajuan');
    const awal = k.pohon();
    assert.equal(sembunyikan(awal).length, 1);
    assert.equal(cariSemua(awal, (el) => el.props.to).length, 2, 'catatan perangkat tidak bisa diketuk');
    sembunyikan(awal)[0].props.onClick();
    assert.equal(sembunyikan(k.pohon()).length, 0);
    assert.equal(globalThis.localStorage.getItem('abseninaja_wali_izin_terkirim:7'), '[]');
  });
});

describe('hook data izin', () => {
  const opsiDari = (hook, ...argumen) => {
    let opsi;
    globalThis.__uji.useQuery = (o) => { opsi = o; return {}; };
    hook(...argumen);
    return opsi;
  };

  it('rute, pemetaan jawaban nyata, dan kunci per akun', async () => {
    const diminta = [];
    globalThis.__uji.get = async (url) => { diminta.push(url); return { data: url.endsWith('/perizinan') ? DAFTAR : RINCIAN }; };
    const daftar = opsiDari(asli.hook.useDaftarIzin, 's1');
    const hasil = await daftar.queryFn({});
    const rincian = opsiDari(asli.hook.useRincianIzin, 's1', 'z1');
    const satu = await rincian.queryFn({});
    assert.deepEqual(diminta, ['/api/v1/wali/anak/s1/perizinan', '/api/v1/wali/anak/s1/perizinan/z1']);
    assert.deepEqual([hasil[0].mulai, hasil[0].selesai, hasil[0].diajukanAt], ['2026-12-01', '2026-12-02', BUTIR.diajukan_at]);
    assert.deepEqual([satu.catatanAdmin, satu.alasan, satu.adaLampiran], ['kurang bukti', '', false]);
    assert.deepEqual(daftar.queryKey, ['wali-izin', 7, 's1', 'daftar']);
    assert.deepEqual(rincian.queryKey, ['wali-izin', 7, 's1', 'rincian', 'z1']);
    assert.equal(daftar.retry(0, { response: TIDAK_ADA_404 }), false);
    assert.equal(daftar.refetchOnMount, 'always');
  });

  it('tidak meminta apa pun tanpa akun, anak, atau pengajuan', () => {
    assert.equal(opsiDari(asli.hook.useDaftarIzin, undefined).enabled, false);
    assert.equal(opsiDari(asli.hook.useRincianIzin, 's1', undefined).enabled, false);
    assert.equal(opsiDari(asli.hook.useRincianIzin, undefined, 'z1').enabled, false);
    globalThis.__uji.state = { user: {} };
    assert.equal(opsiDari(asli.hook.useDaftarIzin, 's1').enabled, false);
    assert.equal(opsiDari(asli.hook.useRincianIzin, 's1', 'z1').enabled, false);
  });
});

describe('rincian pengajuan', () => {
  const data = () => asli.data.petakanRincianIzin(RINCIAN);
  const teks = (query) => {
    const el = renderDangkal(m.rincian.IsiRincianIzin, { query }).render();
    const isi = cariSemua(el, (_e, n) => n === 'Butir').map((b) => teksPohon(b.type(b.props)));
    return `${teksPohon(el)}|${isi.join('|')}`;
  };
  const berisi = (tambah) => ({ isPending: false, data: { ...data(), ...tambah } });

  it('alasan sekolah tampil hanya bila ditolak', () => {
    assert.match(teks(berisi({})), /Alasan sekolah menolak[\s\S]*kurang bukti/);
    assert.match(teks(berisi({ catatanAdmin: '' })), /tidak menuliskan alasan/);
    assert.doesNotMatch(teks(berisi({ status: 'Disetujui' })), /kurang bukti/);
  });

  it('kategori_izin tampil sebagai keperluan hanya bila dikirim', () => {
    assert.match(teks(berisi({ kategori: 'Urusan Keluarga' })), /KeperluanUrusan Keluarga/);
    assert.doesNotMatch(teks(berisi({})), /Keperluan/);
  });

  it('403 dan 404 menyembunyikan data lama; 500 tanpa data menawarkan coba lagi', () => {
    for (const status of [403, 404]) {
      const hasil = teks(galat(status, data()));
      assert.match(hasil, /tidak tersedia/, String(status));
      assert.doesNotMatch(hasil, /kurang bukti/, String(status));
    }
    const gagal = renderDangkal(m.rincian.IsiRincianIzin, { query: galat(500) }).render();
    assert.equal(teksPohon(cariSemua(gagal, (_e, n) => n === 'Button')[0]), 'Coba lagi');
  });

  it('halaman memakai anak lalu pengajuan dari URL, dan kembali ke anak itu', () => {
    globalThis.__uji.params = { siswaId: 's2', izinId: 'z1' };
    const pohon = renderDangkal(m.rincian.default, {}).render();
    assert.deepEqual(globalThis.__uji.argumenRincian, ['s2', 'z1']);
    assert.equal(bernama(pohon, 'JudulHalaman')[0].props.kembali, '/dashboard/wali/izin?anak=s2');
  });
});

describe('halaman izin dan pengajuan', () => {
  const riwayat = () => bernama(renderDangkal(m.izin.default, {}).render(), 'RiwayatPengajuan');

  it('riwayat hanya dipasang untuk wali yang boleh mengajukan, dengan tampilan lama sebagai cadangan', () => {
    globalThis.__uji.rekap = { isSuccess: false };
    assert.equal(riwayat().length, 0);
    globalThis.__uji.rekap = { isSuccess: true };
    const [el] = riwayat();
    assert.deepEqual(cariSemua(el.props.cadangan, (e) => typeof e.type === 'function').map(namaElemen), ['Terkirim', 'Riwayat']);
  });

  it('membuang pesan sesudah kirim tanpa membuang ?anak=', () => {
    globalThis.__uji.location = { pathname: '/dashboard/wali/izin', search: '?anak=s2', state: { pesan: 'terkirim' } };
    renderDangkal(m.izin.default, {});
    assert.deepEqual(globalThis.__uji.navigasi[0], [{ pathname: '/dashboard/wali/izin', search: '?anak=s2' }, { replace: true, state: null }]);
  });

  it('jawaban tanpa data tetap mencatat anak yang diajukan, lalu membuka anak itu', async () => {
    globalThis.__uji.jawabanKirim = { msg: 'ok' };
    const halaman = renderDangkal(m.ajukan.default, {}).render();
    const anak = [{ id: 's1', nama: 'Satu' }, { id: 's2', nama: 'Dua' }];
    const [luar] = bernama(halaman, 'KeadaanPantau');
    const [dalam] = bernama(luar.props.children({ data: anak }), 'KeadaanPantau');
    const [formulir] = bernama(dalam.props.children({ data: [{ id: 5, nama_status: 'Sakit' }] }), 'Formulir');
    const layar = renderDangkal(formulir.type, formulir.props);
    const pilih = (id, nilai) => bernama(layar.render(), 'PilihanKartu').find((e) => e.props.id === id).props.onUbah(nilai);
    pilih('izin-anak', 's2');
    pilih('izin-jenis', 5);
    const [form] = cariSemua(layar.render(), (e) => typeof e.props.onSubmit === 'function');
    await form.props.onSubmit({ preventDefault: () => {} });
    const [catatan] = JSON.parse(globalThis.localStorage.getItem('abseninaja_wali_izin_terkirim:7'));
    assert.equal(catatan.siswa_id, 's2');
    assert.equal(asli.data.gabungIzin([], [catatan], 's1').length, 0, 'tidak bocor ke anak lain');
    assert.equal(globalThis.__uji.navigasi[0][0], '/dashboard/wali/izin?anak=s2');
  });
});
