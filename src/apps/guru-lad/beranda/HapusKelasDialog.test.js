// Perilaku dialog Hapus kelas: komponen sungguhan dijalankan dengan hook tiruan (`renderDangkal`) dan axios tiruan
// yang jawabannya dikendalikan uji. Yang dijaga: jumlah permintaan (1 pratinjau + 1 hapus), kapan tombol aktif, dan
// jawaban terlambat yang tidak boleh menyentuh sesi, kelas, atau komponen lain.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';

let m;
let permintaan;

const KELAS = { id: 1, nama_kelas: '8A', mapel: 'Fikih' };
const ISIAN = { siswa: 3, nilai_tp: 10 };

const galatHttp = (status, data) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data } });
const tunggu = () => new Promise((selesai) => { setTimeout(selesai, 0); });

before(async () => {
  globalThis.window = { location: { pathname: '/dashboard', href: '' } };
  m = await muatModulUji(
    {
      dialog: 'src/apps/guru-lad/beranda/HapusKelasDialog.jsx',
      penyimpan: 'src/utils/hasilTidakPasti.js',
    },
    {
      tiruan: {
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
  permintaan = [];
  globalThis.__permintaan = permintaan;
});

/** Dialog terpasang dengan catatan semua panggilan balik. `pohon()` merender ulang dan mengembalikan pohon terkini. */
function pasang(ubah = {}) {
  const catat = {
    selesai: [], tidakAda: [], muatUlang: 0, tutup: 0,
  };
  const props = {
    kelas: KELAS,
    akunSekolah: false,
    onTutup: () => { catat.tutup += 1; },
    onSelesai: (...a) => { catat.selesai.push(a); },
    onTidakAda: (k) => { catat.tidakAda.push(k); },
    onMuatUlang: () => { catat.muatUlang += 1; },
    ...ubah,
  };
  // Semua keluaran render dicatat, termasuk render sebelum efek pasif berjalan (yang tidak terlihat dari luar).
  const semuaRender = [];
  const r = renderDangkal((p) => {
    const keluar = m.dialog.default(p);
    semuaRender.push(keluar);
    return keluar;
  }, props);
  const pohon = () => r.render();
  const tombolHapus = () => cariSemua(pohon(), (el, n) => n === 'Button' && /^(Hapus kelas|Menghapus)$/.test(teksPohon(el)))[0].props;
  const kolom = () => cariNama(pohon(), 'KolomIsian')?.props;
  return {
    r, props, catat, pohon, tombolHapus, kolom, semuaRender,
    teks: () => teksPohon(pohon()),
    ketik: (nilai) => { kolom().onChange({ target: { value: nilai } }); },
    enter: (acara = {}) => { kolom().onKeyDown({ key: 'Enter', preventDefault() {}, ...acara }); },
    ubahProps: (baru) => r.render({ ...props, ...baru }),
  };
}

const jawabPratinjau = async (i, isian = ISIAN, kelas = null) => {
  permintaan[i].gagal(galatHttp(409, { msg: 'Konfirmasi diperlukan', isian_terhapus: isian, kelas }));
  await tunggu();
};

/** Dialog yang sudah menerima pratinjau, nama diketik cocok, dan siap dihapus. */
async function siap(ubah = {}) {
  const d = pasang(ubah);
  await jawabPratinjau(0);
  d.ketik(d.props.kelas.nama_kelas);
  return d;
}

describe('Dialog hapus kelas: jawaban terlambat tidak menyentuh sesi atau komponen lain (Temuan 1)', () => {
  it('REPRO 2a: 200 terlambat sesudah sesi berganti dan komponen terbongkar tidak memanggil onSelesai', async () => {
    const d = await siap();
    d.tombolHapus().onClick();
    assert.equal(permintaan.length, 2);
    m.penyimpan.penyimpanKunciHasilTidakPasti.bersihkan();
    d.r.bongkar();
    permintaan[1].ok({ data: { dihapus: ISIAN } });
    await tunggu();
    assert.equal(d.catat.selesai.length, 0);
  });

  it('REPRO 2b: 502 terlambat sesudah sesi berganti dan komponen terbongkar tidak memanggil onMuatUlang', async () => {
    const d = await siap();
    d.tombolHapus().onClick();
    m.penyimpan.penyimpanKunciHasilTidakPasti.bersihkan();
    d.r.bongkar();
    permintaan[1].gagal(galatHttp(502, '<html>'));
    await tunggu();
    assert.equal(d.catat.muatUlang, 0);
  });

  it('404 terlambat sesudah sesi berganti tidak memanggil onTidakAda', async () => {
    const d = await siap();
    d.tombolHapus().onClick();
    m.penyimpan.penyimpanKunciHasilTidakPasti.bersihkan();
    permintaan[1].gagal(galatHttp(404, { msg: 'tidak ada' }));
    await tunggu();
    assert.equal(d.catat.tidakAda.length, 0);
  });

  it('REPRO 2c: pratinjau 409 terkunci terlambat sesudah sesi berganti (masih terpasang) tidak memanggil onMuatUlang', async () => {
    const d = pasang();
    m.penyimpan.penyimpanKunciHasilTidakPasti.bersihkan();
    permintaan[0].gagal(galatHttp(409, { kode: 'TERKUNCI_ABSENIN', msg: 'Kelas tersambung.' }));
    await tunggu();
    assert.equal(d.catat.muatUlang, 0);
    assert.doesNotMatch(d.teks(), /Kelas tersambung/);
  });

  it('pratinjau terlambat sesudah sesi berganti tidak mengisi dialog dan tidak memanggil onTidakAda', async () => {
    const d = pasang();
    m.penyimpan.penyimpanKunciHasilTidakPasti.bersihkan();
    permintaan[0].gagal(galatHttp(404, {}));
    await tunggu();
    assert.equal(d.catat.tidakAda.length, 0);
  });

  it('REPRO 4: prop kelas berganti saat DELETE kelas lama berjalan, jawaban kelas lama tidak menutup kelas baru', async () => {
    const d = await siap();
    d.tombolHapus().onClick();
    d.ubahProps({ kelas: { id: 2, nama_kelas: '8B', mapel: 'Akidah' } });
    permintaan[1].ok({ data: { dihapus: ISIAN } });
    await tunggu();
    assert.equal(d.catat.selesai.length, 0, 'onSelesai tidak boleh dipanggil untuk kelas lama');
  });

  it('REPRO 4b: galat dari DELETE kelas lama tidak tampil di dialog kelas baru dan tidak memicu muat ulang', async () => {
    const d = await siap();
    d.tombolHapus().onClick();
    d.ubahProps({ kelas: { id: 2, nama_kelas: '8B', mapel: 'Akidah' } });
    permintaan[1].gagal(galatHttp(502, '<html>'));
    await tunggu();
    assert.equal(d.catat.muatUlang, 0);
    assert.doesNotMatch(d.teks(), /belum pasti/);
  });

  it('pratinjau kelas lama yang terlambat tidak mengisi dialog kelas baru', async () => {
    const d = pasang();
    d.ubahProps({ kelas: { id: 2, nama_kelas: '8B', mapel: 'Akidah' } });
    await jawabPratinjau(0, { siswa: 99 });
    assert.doesNotMatch(d.teks(), /99/);
    await jawabPratinjau(1, { siswa: 5 });
    assert.match(d.teks(), /5/);
  });
});

describe('Dialog hapus kelas: pergantian kelas saat menghapus', () => {
  it('kelas baru tidak ikut terkunci "Menghapus" oleh DELETE kelas lama yang masih berjalan', async () => {
    const d = await siap();
    d.tombolHapus().onClick();
    assert.equal(teksPohon(cariNama(d.pohon(), 'DialogActions')).includes('Menghapus'), true);
    d.ubahProps({ kelas: { id: 2, nama_kelas: '8B', mapel: 'Akidah' } });
    assert.doesNotMatch(teksPohon(cariNama(d.pohon(), 'DialogActions')), /Menghapus/);
  });
});

const DELETE_KONFIRMASI = () => permintaan.filter((p) => p.params?.konfirmasi === 'hapus');
const DELETE_PRATINJAU = () => permintaan.filter((p) => !p.params);

describe('Dialog hapus kelas: satu DELETE konfirmasi (Temuan 2a)', () => {
  it('Enter dua kali sebelum render ulang hanya mengirim satu DELETE konfirmasi', async () => {
    const d = await siap();
    const { onKeyDown } = d.kolom();
    onKeyDown({ key: 'Enter', preventDefault() {} });
    onKeyDown({ key: 'Enter', preventDefault() {} });
    assert.equal(DELETE_KONFIRMASI().length, 1);
  });

  it('Enter lalu klik Hapus kelas sebelum render ulang hanya mengirim satu DELETE konfirmasi', async () => {
    const d = await siap();
    const { onKeyDown } = d.kolom();
    const { onClick } = d.tombolHapus();
    onKeyDown({ key: 'Enter', preventDefault() {} });
    onClick();
    assert.equal(DELETE_KONFIRMASI().length, 1);
  });

  it('dua klik cepat hanya mengirim satu DELETE konfirmasi', async () => {
    const d = await siap();
    const { onClick } = d.tombolHapus();
    onClick();
    onClick();
    assert.equal(DELETE_KONFIRMASI().length, 1);
  });

  it('Enter yang ditahan (repeat) atau saat menyusun huruf (composing) tidak menghapus', async () => {
    const d = await siap();
    d.enter({ repeat: true });
    d.enter({ nativeEvent: { isComposing: true } });
    d.enter({ isComposing: true });
    assert.equal(DELETE_KONFIRMASI().length, 0);
    d.enter();
    assert.equal(DELETE_KONFIRMASI().length, 1);
  });

  it('kunci dilepas setelah galat biasa, sehingga guru boleh mencoba lagi', async () => {
    const d = await siap();
    d.tombolHapus().onClick();
    permintaan[1].gagal(galatHttp(502, '<html>'));
    await tunggu();
    d.pohon();
    d.tombolHapus().onClick();
    assert.equal(DELETE_KONFIRMASI().length, 2);
  });

  it('tanpa pratinjau, atau nama belum cocok, tidak ada DELETE konfirmasi', async () => {
    const d = pasang();
    assert.equal(d.tombolHapus().disabled, true);
    d.tombolHapus().onClick();
    assert.equal(DELETE_KONFIRMASI().length, 0);
    await jawabPratinjau(0);
    d.ketik('8');
    d.enter();
    d.tombolHapus().onClick();
    assert.equal(DELETE_KONFIRMASI().length, 0);
    assert.equal(DELETE_PRATINJAU().length, 1);
  });
});

describe('Dialog hapus kelas: pratinjau dan ketikan terikat pada kelasnya (Temuan 2b)', () => {
  const SAMA_NAMA = { id: 2, nama_kelas: '8A', mapel: 'Akidah' };

  it('kelas lain bernama sama tidak membawa pratinjau dan ketikan kelas sebelumnya, bahkan pada render pertamanya', async () => {
    const d = await siap();
    const sebelum = d.semuaRender.length;
    d.ubahProps({ kelas: SAMA_NAMA });
    const pertama = d.semuaRender[sebelum];
    assert.doesNotMatch(teksPohon(pertama), /Isi kelas ini/);
    const tombol = cariSemua(pertama, (el, n) => n === 'Button' && /^(Hapus kelas|Menghapus)$/.test(teksPohon(el)))[0];
    assert.equal(tombol.props.disabled, true);
    assert.equal(cariNama(pertama, 'KolomIsian'), null);
    // Sesudah efek: pratinjau baru diminta untuk kelas 2, dan ketikan lama hilang.
    assert.equal(DELETE_PRATINJAU().length, 2);
    await jawabPratinjau(1, { siswa: 9 });
    d.pohon();
    assert.equal(d.kolom().value, '');
    assert.equal(d.tombolHapus().disabled, true);
  });

  it('menutup lalu membuka kelas lain bernama sama: pratinjau dan ketikan sudah bersih, tombol tetap mati', async () => {
    const d = await siap();
    d.ubahProps({ kelas: null });
    const sebelum = d.semuaRender.length;
    d.ubahProps({ kelas: SAMA_NAMA });
    assert.equal(cariNama(d.semuaRender[sebelum], 'KolomIsian'), null);
    const tombol = cariSemua(d.semuaRender[sebelum], (el, n) => n === 'Button' && /^(Hapus kelas|Menghapus)$/.test(teksPohon(el)))[0];
    assert.equal(tombol.props.disabled, true);
    tombol.props.onClick();
    assert.equal(DELETE_KONFIRMASI().length, 0, 'tanpa pratinjau kelas ini tidak ada yang boleh dihapus');
  });

  it('hapus() dari penutup yang basi (kelas sudah berganti) tidak mengirim DELETE konfirmasi', async () => {
    const d = await siap();
    const lama = d.tombolHapus();
    d.ubahProps({ kelas: SAMA_NAMA });
    lama.onClick();
    assert.equal(DELETE_KONFIRMASI().length, 0);
  });
});
