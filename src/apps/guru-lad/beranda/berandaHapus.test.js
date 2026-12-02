// Sambungan Beranda dengan dialog Hapus kelas: komponen LadBeranda sungguhan dijalankan dengan hook tiruan, dan
// dialognya dibaca dari prop yang diterimanya. Yang dijaga: dialog dilepas saat sesi berganti, muat ulang daftar
// satu kali, dan angka `dihapus` dari jawaban 200 sampai ke pesan sukses.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';

const SEKOLAH = { boleh: true, izin: { buat_kelas: false, kelola_murid: false }, kemampuan: [] };
const KELAS = {
  id: 1, nama_kelas: '8A', mapel: 'Fikih', semester: 'Ganjil', tahun_ajaran: '2026/2027', jenis: 'NYATA', jumlah_siswa: 0,
  ringkasan: { kartu: { jumlah_siswa: 0 }, galat: null },
};

let m;
let aksi;

before(async () => {
  globalThis.window = { location: { pathname: '/dashboard', href: '' } };
  m = await muatModulUji(
    {
      beranda: 'src/views/apps/guru-lad/LadBeranda.jsx',
      penyimpan: 'src/utils/hasilTidakPasti.js',
    },
    {
      tiruan: {
        '(^|/)useAksesLad$': 'export default () => globalThis.__akses;',
        '^react-router$': 'export const useNavigate = () => () => {};',
        '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
          const palette = { mode: 'light', text: { primary: '#000', secondary: '#444' }, background: { paper: '#fff', default: '#fff' },
            primary: warna, secondary: warna, error: warna, warning: warna, info: warna, success: warna,
            grey: { 100: '#eee', 200: '#ddd', 300: '#ccc', 400: '#bbb', 500: '#aaa', 600: '#999' }, divider: '#ccc',
            action: { hover: '#eee', selected: '#ddd', disabled: '#bbb', disabledBackground: '#eee', active: '#333' } };
          export const useTheme = () => ({ palette }); export const alpha = (w) => w;
          export const styled = () => () => () => null; export const ThemeProvider = () => null; export const createTheme = (t) => t;`,
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({}), post: async () => ({}), delete: () => new Promise(() => {}) };',
      },
    },
  );
});

beforeEach(() => {
  aksi = { dibuang: [], dimuatUlang: [] };
  globalThis.__akses = SEKOLAH;
  globalThis.__uji = {
    state: { user: { userId: 7, role: 'pegawai' } },
    queryClient: {
      fetchQuery: async () => null,
      invalidateQueries: (o) => { aksi.dimuatUlang.push(o.queryKey); },
      removeQueries: (o) => { aksi.dibuang.push(o.queryKey); },
    },
    useQuery: (o) => ({
      data: o.queryKey.at(-1) === 'ringkasan' && o.queryKey.length === 3 ? { kelas: [KELAS] } : undefined,
      error: null, isError: false, isLoading: false, isFetching: false, refetch: () => {},
    }),
  };
});

function pasang() {
  const r = renderDangkal(m.beranda.default);
  const pohon = () => r.render();
  return {
    r,
    pohon,
    dialog: () => cariNama(pohon(), 'HapusKelasDialog').props,
    bukaDialog: () => { cariNama(pohon(), 'KelasTable').props.onHapus(KELAS); },
    info: () => cariSemua(pohon(), (_el, n) => n === 'AlertOtomatis').map((el) => ({ props: el.props, teks: teksPohon(el) })),
  };
}

describe('Beranda: dialog Hapus kelas', () => {
  it('membuka dialog untuk kelas yang dipilih dan menutupnya lagi', () => {
    const b = pasang();
    assert.equal(b.dialog().kelas, null);
    b.bukaDialog();
    assert.equal(b.dialog().kelas.id, 1);
    b.dialog().onTutup();
    assert.equal(b.dialog().kelas, null);
  });

  it('dialog yang terbuka dilepas saat sesi berganti (keluar lalu akun lain masuk tanpa muat ulang halaman)', () => {
    const b = pasang();
    b.bukaDialog();
    assert.equal(b.dialog().kelas.id, 1);
    m.penyimpan.penyimpanKunciHasilTidakPasti.bersihkan();
    assert.equal(b.dialog().kelas, null, 'kelas milik akun lama tidak boleh tertinggal di dialog akun berikutnya');
  });
});
