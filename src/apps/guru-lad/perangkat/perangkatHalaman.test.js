// Sambungan halaman kelas dengan "Gunakan perangkat ajar": komponen LadKelas sungguhan dengan kueri tiruan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = new EventTarget(); // penahan navigasi halaman kelas
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    { halaman: 'src/views/apps/guru-lad/LadKelas.jsx' },
    {
      tiruan: {
        '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
          export const useTheme = () => ({ palette: { mode: 'light', text: { primary: '#000', secondary: '#444' },
            background: { paper: '#fff', default: '#fff' }, primary: warna, secondary: warna, error: warna, warning: warna,
            info: warna, success: warna, grey: {}, divider: '#ccc', action: {} } }); export const alpha = (w) => w;
          export const styled = () => () => () => null; export const ThemeProvider = () => null; export const createTheme = (t) => t;`,
        '(^|/)axiosInstance(\\.js)?$': 'export default {};',
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = () => {};',
        '^react-router$': 'export const useNavigate = () => () => {}; export const useParams = () => ({ kelasId: "31" }); export const useLocation = () => ({ state: null }); export const Link = () => null;',
      },
    },
  );
});

const KELAS = {
  id: 31, nama_kelas: 'VII A', mapel: 'Akidah', semester: 'Ganjil', tahun_ajaran: '2026/2027', jenis: 'NYATA', sumber: 'ABSENIN',
  ambang_bagian: 41, kktp: 66, ambang_pengayaan: 86, bobot_sas: 50,
};
const LM = [{ id: 1, urutan: 1, nama: 'Bab 1', tp: [] }];

function pasang({ lm = LM, tab = 'ringkasan' } = {}) {
  const catat = { batal: [] };
  const data = {
    kelas: KELAS, siswa: [{ id: 1 }], lm, nilai_tp: [], proyek: [], nilai_proyek: [], remedial: [], pertemuan: [], kehadiran: [],
  };
  const ping = { izin: { buat_kelas: false, kelola_murid: false }, kemampuan: ['perangkat_ajar'] };
  globalThis.__uji = {
    state: { user: { userId: 7, role: 'pegawai' } },
    location: { state: { tab } },
    queryClient: { invalidateQueries: (f) => { catat.batal.push(f.queryKey); }, fetchQuery: async () => {} },
    useQuery: ({ queryKey }) => {
      const k = queryKey.join('/');
      if (k === 'lad/akses') return { data: ping, isLoading: false };
      if (k === 'lad/kelas/31/masukan') return { data, isLoading: false };
      return { data: undefined, isLoading: false, isFetching: false };
    },
  };
  const r = renderDangkal(m.halaman.default, {});
  const perangkat = () => cariNama(r.render(), 'PerangkatAjarKelas')?.props;
  const pindah = (t) => { cariSemua(r.render(), (_e, n) => n === 'Tabs')[0].props.onChange(null, t); };
  return { catat, perangkat, pindah };
}

describe('Halaman kelas memasang "Gunakan perangkat ajar"', () => {
  it('tombolnya diminta tampil di tab Struktur, tidak di tab lain bila struktur sudah berisi', () => {
    const p = pasang();
    p.pindah('nilai');
    assert.equal(p.perangkat().tampil, false);
    p.pindah('struktur');
    assert.equal(p.perangkat().tampil, true);
    assert.deepEqual(p.perangkat().kemampuan, ['perangkat_ajar']);
    assert.equal(p.perangkat().kelas.id, 31);
    assert.equal(p.perangkat().kelasId, '31');
  });

  it('kelas kosong: diminta tampil di tab mana pun', () => {
    const p = pasang({ lm: [] });
    p.pindah('nilai');
    assert.equal(p.perangkat().tampil, true);
  });

  it('muat ulang data kelas satu invalidasi awalan daftar kelas', () => {
    const p = pasang();
    p.perangkat().onBerubah();
    assert.deepEqual(p.catat.batal, [['lad', 'kelas']]);
  });

  it('"isi manual" membuka tab Struktur', () => {
    const p = pasang();
    p.pindah('nilai');
    p.perangkat().onIsiManual();
    assert.equal(p.perangkat().tampil, true);
  });
});
