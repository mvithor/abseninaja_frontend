// Berpindah kelas tanpa meninggalkan halaman (tautan pada keterangan sinkron, data kelas tujuan sudah di cache): tidak
// ada state kelas lama, di panel maupun di halamannya, yang terbawa ke kelas baru.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, namaElemen, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = new EventTarget(); // penahan navigasi halaman kelas
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    { halaman: 'src/views/apps/guru-lad/LadKelas.jsx' },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }), post: async () => ({ data: {} }) };',
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = () => {};',
        '(^|/)useAksesLad$': 'export default () => globalThis.__akses;',
        '^react-router$': `export const Link = () => null; export const useNavigate = () => () => {}; export const useParams = () => ({ kelasId: globalThis.__kelasId });
          export const useLocation = () => ({ pathname: '/', state: globalThis.__lokasi });`,
        '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
          export const useTheme = () => ({ palette: { mode: 'light', text: { primary: '#000', secondary: '#444' },
            background: { paper: '#fff', default: '#fff' }, primary: warna, secondary: warna, error: warna, warning: warna,
            info: warna, success: warna, grey: {}, divider: '#ccc', action: {} } }); export const alpha = (w) => w;
          export const styled = () => () => () => null; export const ThemeProvider = () => null; export const createTheme = (t) => t;`,
      },
    },
  );
});

const data = (id, ubah = {}) => ({
  kelas: {
    id, nama_kelas: `Kelas ${id}`, mapel: 'Fikih', semester: 'Ganjil', tahun_ajaran: '2026/2027', jenis: 'NYATA',
    sumber: 'ABSENIN', sambungan: { lepas_pada: null }, kunci: { kehadiran: false },
  },
  siswa: [{ id: id * 100, urutan: 1, nama: 'Murid' }],
  lm: [{ id: id * 10, urutan: 1, nama: 'Bab', tp: [] }],
  nilai_tp: [], proyek: [], nilai_proyek: [], remedial: [], pertemuan: [], kehadiran: [], waktu_sekolah: null,
  ...ubah,
});

/** Jalur React sebuah elemen: tipe, posisi, dan `key` tiap leluhur. Jalur yang sama berarti state komponennya bertahan. */
function jalur(pohon, nama) {
  const hasil = [];
  const telusuri = (nilai, lintas) => {
    if (Array.isArray(nilai)) {
      nilai.forEach((x, i) => telusuri(x, `${lintas}/${x?.key != null ? `k:${x.key}` : `i:${i}`}`));
      return;
    }
    if (!nilai?.$$typeof) return;
    const kini = `${lintas}>${namaElemen(nilai) || 'Fragment'}${nilai.key != null ? `[${nilai.key}]` : ''}`;
    if (namaElemen(nilai) === nama) hasil.push({ jalur: kini, props: nilai.props });
    Object.entries(nilai.props ?? {}).forEach(([prop, isi]) => telusuri(isi, `${kini}.${prop}`));
  };
  telusuri(pohon, '');
  return hasil[0] ?? null;
}

function pasang({ tab = null, isi = {} } = {}) {
  const kelas = { 30: data(30, isi[30]), 31: data(31, isi[31]) };
  globalThis.__kelasId = '30';
  globalThis.__lokasi = tab ? { tab } : null;
  globalThis.__akses = { boleh: true, izin: { buat_kelas: false, kelola_murid: true }, kemampuan: ['sinkron', 'kehadiran'] };
  globalThis.__uji = {
    state: { user: { userId: 7 } },
    queryClient: { invalidateQueries: () => {} },
    // Kedua kelas sudah ada di cache: tidak ada keadaan memuat yang membongkar halaman saat berpindah.
    useQuery: (o) => ({
      data: o.queryKey.at(-1) === 'masukan' ? kelas[globalThis.__kelasId] : undefined, isLoading: false, refetch: () => {},
    }),
  };
  const r = renderDangkal(m.halaman.default);
  return {
    cari: (nama) => jalur(r.render(), nama),
    pohon: () => r.render(),
    pindah: (id, lokasi = null) => { globalThis.__kelasId = String(id); globalThis.__lokasi = lokasi; },
  };
}

describe('Pindah kelas langsung', () => {
  for (const [tab, panel] of [
    ['ringkasan', 'RingkasanPanel'], ['nilai', 'NilaiTpGrid'], ['proyek', 'ProyekPanel'], ['remedial', 'RemedialPanel'],
    ['kehadiran', 'KehadiranPanel'], ['kehadiran', 'SegarkanKehadiran'], ['perhatian', 'EvaluasiPanel'],
    ['struktur', 'StrukturPanel'], ['siswa', 'SiswaPanel'], ['nilai', 'RemedialDialog'],
  ]) {
    it(`${panel} dipasang ulang untuk kelas lain, dan tetap terpasang selama kelasnya sama`, () => {
      const p = pasang({ tab });
      const awal = p.cari(panel);
      assert.ok(awal, panel);
      assert.equal(p.cari(panel).jalur, awal.jalur, 'render ulang kelas yang sama tidak membongkar panel');
      p.pindah(31, { tab });
      const baru = p.cari(panel);
      assert.ok(baru, panel);
      assert.notEqual(baru.jalur, awal.jalur);
    });
  }

  it('tidak ada `key` kembar di antara saudara', () => {
    const p = pasang({ tab: 'kehadiran' });
    const kembar = [];
    const periksa = (nilai) => {
      if (Array.isArray(nilai)) {
        const kunci = nilai.map((x) => x?.key).filter((k) => k != null);
        kembar.push(...kunci.filter((k, i) => kunci.indexOf(k) !== i));
        nilai.forEach(periksa);
      } else if (nilai?.$$typeof) Object.values(nilai.props ?? {}).forEach(periksa);
    };
    periksa(p.pohon());
    assert.deepEqual(kembar, []);
  });

  it('tab pilihan, sorotan TP, dan dialog remedial tidak terbawa', () => {
    const p = pasang();
    p.cari('RingkasanPanel').props.onPindah('nilai', { sorot: { lm: 1, tp: 1 } });
    assert.deepEqual(p.cari('NilaiTpGrid').props.sorot, { lm: 1, tp: 1 });
    p.cari('Tabs').props.onChange(null, 'remedial');
    p.cari('RemedialPanel').props.onBuka({ siswaId: 3000 });
    assert.equal(p.cari('RemedialDialog').props.buka, true);

    p.pindah(31);
    assert.equal(p.cari('Tabs').props.value, 'ringkasan');
    assert.equal(p.cari('RemedialDialog').props.buka, false);
    p.cari('Tabs').props.onChange(null, 'nilai');
    assert.equal(p.cari('NilaiTpGrid').props.sorot, null);
  });

  it('kembali ke kelas semula dimulai dari awal lagi', () => {
    const p = pasang();
    p.cari('Tabs').props.onChange(null, 'proyek');
    p.pindah(31);
    p.cari('Tabs');
    p.pindah(30);
    assert.equal(p.cari('Tabs').props.value, 'ringkasan');
  });

  it('tab awal ditentukan dari kelas yang dibuka, bukan dari kelas sebelumnya', () => {
    const p = pasang({ isi: { 30: { siswa: [] } } });
    assert.equal(p.cari('Tabs').props.value, 'siswa');
    p.pindah(31);
    assert.equal(p.cari('Tabs').props.value, 'ringkasan');
  });
});
