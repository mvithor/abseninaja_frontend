// Izin yang masih Menunggu bukan tanpa keterangan: kotak hari, kartu hitungan, dan baris daftar Murid Perlu Perhatian
// memberi keterangan sendiri. Server lama (tanpa bidangnya) tampil seperti sebelumnya. Nama murid rekaan.
import { afterEach, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { susunDaftarPerhatian, susunRincianMurid } from './aturanKepalaSekolah.js';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/apps/kepala-sekolah/MuridPerluPerhatianPage.jsx',
    rincian: 'src/apps/kepala-sekolah/perhatian/RincianMurid.jsx',
  }, { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };' } });
});

let bongkar = [];
afterEach(() => { bongkar.forEach((f) => f()); bongkar = []; });

// 6 hari sekolah: 1 hadir, 2 izin menunggu, 1 tanpa keterangan, 1 izin, 1 belum ada catatan.
const RINCIAN = (menunggu) => ({
  murid: { siswa_id: 30, nama: 'Murid Rekaan', kelas: 'X-A' },
  kehadiran: {
    hari: [
      { tanggal: '2026-12-14', status: 'hadir' },
      { tanggal: '2026-12-15', status: 'tanpa_keterangan', ...(menunggu && { izin_menunggu: true }) },
      { tanggal: '2026-12-16', status: 'tanpa_keterangan', ...(menunggu && { izin_menunggu: true }) },
      { tanggal: '2026-12-17', status: 'tanpa_keterangan' },
      { tanggal: '2026-12-18', status: 'izin' },
      { tanggal: '2026-12-21', status: 'belum_ada_catatan' },
    ],
    ringkasan: {
      hari_sekolah: 6, hadir: 1, terlambat: 0, sakit: 0, izin: 1, belum_ada_catatan: 1,
      ...(menunggu ? { tanpa_keterangan: 1, izin_menunggu: 2 } : { tanpa_keterangan: 3 }),
    },
  },
});

const panel = (data) => {
  globalThis.__uji = {
    state: { user: { userId: 7, timezone_sekolah: 'Asia/Jakarta' } },
    useQuery: () => ({ data: { data, meta: {} }, isError: false, isFetching: false, error: null, refetch() {} }),
  };
  const r = renderDangkal(m.rincian.default, { buka: true, userId: 7, murid: { siswaId: 30 }, onTutup() {} });
  bongkar.push(r.bongkar);
  const pohon = r.render();
  const satu = (kelas) => teksPohon(cariSemua(pohon, (el) => el.props?.className === kelas)[0]);
  const sel = cariSemua(pohon, (el) => /^ph-dc/.test(el.props?.className ?? '') && el.props.title);
  // Simbol tiap butir legenda: kotak (kelasnya) atau ikon saja.
  const simbol = Object.fromEntries(cariSemua(cariSemua(pohon, (el) => el.props?.className === 'ph-lg')[0].props.children, (el) => el.type === 'span' && !el.props.className)
    .map((el) => [teksPohon(el), cariSemua(el, (x) => /^ph-dc/.test(x.props?.className ?? ''))[0]?.props.className ?? 'ikon']));
  return { kartu: satu('ph-st4'), legenda: satu('ph-lg'), simbol, sel: sel.map((x) => x.props.title.split(': ')[1]) };
};

describe('rincian murid', () => {
  it('kotak hari diberi keterangan Izin menunggu, tidak sebagai tanpa keterangan', () => {
    assert.deepEqual(panel(RINCIAN(true)).sel, ['Hadir', 'Izin menunggu', 'Izin menunggu', 'Tanpa keterangan', 'Izin', 'Belum ada catatan']);
  });

  it('legenda Izin menunggu bergaris putus seperti kotak harinya, berbeda dari Izin', () => {
    const { simbol } = panel(RINCIAN(true));
    assert.equal(simbol.Izin, 'ikon');
    assert.equal(simbol['Izin menunggu'], 'ph-dc kg-off ph-dc-kecil');
  });

  it('kartu menampilkan izin menunggu sehingga jumlahnya cocok dengan hari sekolah', () => {
    const { kartu, legenda } = panel(RINCIAN(true));
    assert.match(kartu, /Tanpa keterangan1 hari.*Izin1 hari.*Izin menunggu2 hari/);
    assert.match(legenda, /Izin menunggu/);
    const { ringkasan: rk } = susunRincianMurid({ data: RINCIAN(true) }).kehadiran;
    assert.equal(rk.hadir + rk.terlambat + rk.sakit + rk.izin + rk.tanpaKeterangan + rk.izinMenunggu + rk.belumAdaCatatan, rk.hariSekolah);
  });

  it('server lama atau tanpa izin menunggu: kartu, legenda, dan kotak seperti sebelumnya', () => {
    for (const data of [RINCIAN(false), { ...RINCIAN(false), kehadiran: { ...RINCIAN(false).kehadiran, ringkasan: { ...RINCIAN(false).kehadiran.ringkasan, izin_menunggu: 0 } } }]) {
      const { kartu, legenda, sel } = panel(data);
      assert.doesNotMatch(kartu + legenda + sel.join(), /menunggu/i);
    }
  });
});

describe('baris daftar', () => {
  const baris = (ubah) => ({ siswa_id: 30, nama: 'Murid Rekaan', kelas: 'X-A', jumlah: 3, ...ubah });
  const halaman = (b) => {
    globalThis.__uji = {
      state: { user: { userId: 7, timezone_sekolah: 'Asia/Jakarta' } },
      queryClient: { removeQueries() {}, cancelQueries: async () => {}, invalidateQueries() {} },
      useQuery: ({ queryKey }) => ({
        data: queryKey[2] === 'perlu-perhatian' ? { data: [b], meta: { jenis: 'beruntun', zona: 'Asia/Jakarta' } } : { data: {}, meta: {} },
        isError: false, isLoading: false, isFetching: false, refetch() {},
      }),
    };
    const r = renderDangkal(m.halaman.MuridPerluPerhatianPage, {});
    bongkar.push(r.bongkar);
    return teksPohon(cariSemua(r.render(), (el) => el.props?.className === 'ph-nm')[0]);
  };

  it('izin menunggu ditulis hanya bila lebih dari nol', () => {
    assert.match(halaman(baris({ izin_menunggu: 2 })), /2 hari izin menunggu/);
    for (const b of [baris(), baris({ izin_menunggu: 0 })]) assert.doesNotMatch(halaman(b), /menunggu/);
  });

  it('bentuk baris tanpa izin menunggu tidak bertambah kunci', () => {
    const [b] = susunDaftarPerhatian({ data: [baris({ izin_menunggu: 0 })], meta: { jenis: 'beruntun' } }).baris;
    assert.equal('izinMenunggu' in b, false);
  });
});

// Cuplikan jawaban nyata server (25 Des, orang karangan): kepsek-perlu-perhatian.json dan kepsek-rincian.json.
describe('contoh jawaban nyata server', () => {
  const HADIR = ['11-26', '11-27', '11-30', '12-01', '12-02', '12-03', '12-04', '12-07', '12-08', '12-10', '12-11', '12-14', '12-15', '12-16', '12-17', '12-18', '12-21', '12-23'];
  const TANPA = ['12-09', '12-22', '12-24', '12-25'];
  const contoh = (menunggu = []) => ({
    murid: { siswa_id: 109, nama: 'Arkan Pratama', kelas_id: 4, kelas: 'VIII B' },
    kehadiran: {
      dari: '2026-11-26',
      sampai: '2026-12-25',
      hari: [...HADIR, ...TANPA].sort().map((t) => ({
        tanggal: `2026-${t}`, status: TANPA.includes(t) ? 'tanpa_keterangan' : 'hadir', ...(menunggu.includes(t) && { izin_menunggu: true }),
      })),
      ringkasan: {
        hari_sekolah: 22, hadir: 18, terlambat: 0, sakit: 0, izin: 0, tanpa_keterangan: 4 - menunggu.length, belum_ada_catatan: 0, izin_menunggu: menunggu.length,
      },
    },
  });

  it('apa adanya (tanpa izin menunggu): tidak ada kartu atau kotak tambahan', () => {
    const { kartu, sel } = panel(contoh());
    assert.match(kartu, /Tanpa keterangan4 hari/);
    assert.doesNotMatch(kartu + sel.join(), /menunggu/i);
    assert.equal(sel.length, 22);
  });

  it('satu hari menunggu: dihitung sebagai Izin menunggu, bukan Tanpa keterangan', () => {
    const { kartu, sel } = panel(contoh(['12-24']));
    assert.match(kartu, /Tanpa keterangan3 hari.*Izin menunggu1 hari/);
    assert.equal(sel.filter((s) => s === 'Izin menunggu').length, 1);
    assert.equal(sel.filter((s) => s === 'Tanpa keterangan').length, 3);
  });

  it('baris daftar nyata membawa izin_menunggu 0 tanpa keterangan tambahan', () => {
    const [b] = susunDaftarPerhatian({
      data: [{ siswa_id: 109, nama: 'Arkan Pratama', kelas_id: 4, kelas: 'VIII B', jumlah: 3, izin_menunggu: 0 }], meta: { jenis: 'beruntun' },
    }).baris;
    assert.equal('izinMenunggu' in b, false);
  });
});
