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
let permintaan;
const tunggu = () => new Promise((selesai) => { setTimeout(selesai, 0); });
const galatHttp = (status, data) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data } });

before(async () => {
  globalThis.window = { location: { pathname: '/dashboard', href: '' } };
  m = await muatModulUji(
    {
      beranda: 'src/views/apps/guru-lad/LadBeranda.jsx',
      penyimpan: 'src/utils/hasilTidakPasti.js',
      dialog: 'src/apps/guru-lad/beranda/HapusKelasDialog.jsx',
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
        '(^|/)axiosInstance(\\.js)?$': `export default {
          get: async () => ({}), post: async () => ({}),
          delete: (url, opsi) => new Promise((ok, gagal) => { globalThis.__permintaan.push({ url, params: opsi?.params, ok, gagal }); }),
        };`,
      },
    },
  );
});

beforeEach(() => {
  aksi = { dibuang: [], dimuatUlang: [] };
  permintaan = [];
  globalThis.__permintaan = permintaan;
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

describe('Beranda: penerusan hasil hapus kelas', () => {
  const PRATINJAU = { siswa: 3, nilai_tp: 10, kehadiran: 20 };
  const pesanSukses = (b) => b.info().find((a) => a.props.severity === 'success');

  it('onSelesai tanpa selisih: dialog tutup, cache kelas dibuang, daftar dimuat ulang satu kali, pesan biasa', () => {
    const b = pasang();
    b.bukaDialog();
    b.dialog().onSelesai(KELAS, { dihapus: { ...PRATINJAU }, pratinjau: PRATINJAU });
    assert.equal(b.dialog().kelas, null);
    assert.deepEqual(aksi.dibuang, [['lad', 'kelas', 1]]);
    assert.deepEqual(aksi.dimuatUlang, [['lad', 'kelas']]);
    assert.equal(pesanSukses(b).teks, 'Kelas 8A · Fikih dihapus.');
  });

  it('onSelesai dengan angka dihapus yang berbeda: pesan memuat angka dari jawaban 200', () => {
    const b = pasang();
    b.bukaDialog();
    b.dialog().onSelesai(KELAS, { dihapus: { siswa: 5, nilai_tp: 10, kehadiran: 20 }, pratinjau: PRATINJAU });
    const teks = pesanSukses(b).teks;
    assert.match(teks, /^Kelas 8A · Fikih dihapus\. Angka yang benar-benar terhapus, berbeda dari pratinjau/);
    assert.match(teks, /5 murid/);
  });

  it('pesan dengan selisih angka tidak hilang sendiri (durasi 0) dan punya tombol tutup; pesan biasa tetap hilang sendiri', () => {
    const b = pasang();
    b.bukaDialog();
    b.dialog().onSelesai(KELAS, { dihapus: { siswa: 5, nilai_tp: 10, kehadiran: 20 }, pratinjau: PRATINJAU });
    const beda = pesanSukses(b).props;
    assert.equal(beda.durasi, 0);
    assert.equal(beda.tombolTutup, true);
    b.bukaDialog();
    b.dialog().onSelesai(KELAS, { dihapus: { ...PRATINJAU }, pratinjau: PRATINJAU });
    assert.equal(pesanSukses(b).props.durasi, undefined);
    assert.equal(pesanSukses(b).props.tombolTutup, true);
  });

  it('onSelesai tanpa rincian (pratinjau 200, backend lama) memberi pesan biasa', () => {
    const b = pasang();
    b.bukaDialog();
    b.dialog().onSelesai(KELAS, null);
    assert.equal(pesanSukses(b).teks, 'Kelas 8A · Fikih dihapus.');
  });

  it('onTidakAda: peringatan netral, tanpa pesan sukses, dialog tutup, daftar dimuat ulang satu kali', () => {
    const b = pasang();
    b.bukaDialog();
    b.dialog().onTidakAda(KELAS);
    assert.equal(b.dialog().kelas, null);
    assert.equal(pesanSukses(b), undefined);
    assert.match(teksPohon(b.pohon()), /8A · Fikih tidak ditemukan di server/);
    assert.deepEqual(aksi.dimuatUlang, [['lad', 'kelas']]);
  });

  it('onMuatUlang memuat ulang daftar kelas tepat satu kali dan tidak menutup dialog', () => {
    const b = pasang();
    b.bukaDialog();
    b.dialog().onMuatUlang();
    assert.deepEqual(aksi.dimuatUlang, [['lad', 'kelas']]);
    assert.equal(b.dialog().kelas.id, 1);
  });

  it('alur penuh dengan dialog sungguhan: 1 pratinjau + 1 DELETE konfirmasi + 1 muat ulang daftar, angka dihapus sampai ke pesan', async () => {
    const b = pasang();
    b.bukaDialog();
    const props = b.dialog();
    const d = renderDangkal(m.dialog.default, props);
    permintaan[0].gagal(galatHttp(409, { msg: 'Konfirmasi diperlukan', isian_terhapus: PRATINJAU, kelas: null }));
    await tunggu();
    const pohon = () => d.render();
    cariNama(pohon(), 'KolomIsian').props.onChange({ target: { value: '8A' } });
    const tombol = cariSemua(pohon(), (el, n) => n === 'Button' && /^Hapus kelas$/.test(teksPohon(el)))[0].props;
    tombol.onClick();
    tombol.onClick();
    permintaan[1].ok({ data: { dihapus: { siswa: 6, nilai_tp: 10, kehadiran: 20 } } });
    await tunggu();
    assert.equal(permintaan.length, 2);
    assert.deepEqual(permintaan.map((p) => p.params), [undefined, { konfirmasi: 'hapus' }]);
    assert.equal(aksi.dimuatUlang.length, 1);
    assert.equal(aksi.dibuang.length, 1);
    assert.equal(b.dialog().kelas, null);
    assert.match(pesanSukses(b).teks, /6 murid/);
  });
});
