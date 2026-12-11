// Sambungan penyegaran kehadiran: kapan dipicu (tab dibuka, jendela kembali fokus, tombol), apa yang tampil, dan bahwa
// halaman kelas memasangnya hanya pada tab Kehadiran kelas yang boleh disegarkan.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
const pendengar = new Map();
const dilepas = [];
const sasaran = (awalan) => ({
  addEventListener: (nama, fn) => { pendengar.set(`${awalan}:${nama}`, fn); },
  removeEventListener: (nama, fn) => { dilepas.push([`${awalan}:${nama}`, fn]); },
});

before(async () => {
  m = await muatModulUji(
    {
      tampil: 'src/apps/guru-lad/kehadiran/SegarkanKehadiran.jsx',
      kait: 'src/apps/guru-lad/kehadiran/usePenyegarKehadiran.js',
      halaman: 'src/views/apps/guru-lad/LadKelas.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `export default {
          get: async () => ({ data: {} }),
          post: async (url, badan) => { globalThis.__kiriman.push([url, badan]); return { data: globalThis.__jawaban }; },
        };`,
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = () => {};',
        '(^|/)useAksesLad$': 'export default () => globalThis.__akses;',
        '^react-router$': `export const Link = () => null; export const useNavigate = () => () => {}; export const useParams = () => ({ kelasId: '1' });
          export const useLocation = () => ({ pathname: '/', state: { tab: globalThis.__tab } });`,
        '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
          export const useTheme = () => ({ palette: { mode: 'light', text: { primary: '#000', secondary: '#444' },
            background: { paper: '#fff', default: '#fff' }, primary: warna, secondary: warna, error: warna, warning: warna,
            info: warna, success: warna, grey: {}, divider: '#ccc', action: {} } }); export const alpha = (w) => w;
          export const styled = () => () => () => null; export const ThemeProvider = () => null; export const createTheme = (t) => t;`,
      },
    },
  );
});

beforeEach(() => {
  pendengar.clear();
  dilepas.length = 0;
  globalThis.window = sasaran('window');
  globalThis.document = { ...sasaran('document'), visibilityState: 'visible' };
  globalThis.__kiriman = [];
});

function penyegarTiruan(keadaan = {}) {
  const p = {
    panggil: 0,
    pemicu: [],
    ditinggal: 0,
    nilai: {
      memuat: false, catatan: null, disegarkanPada: null, henti: false, ...keadaan,
    },
    jalankan: async (opsi) => { p.panggil += 1; p.pemicu.push(opsi?.otomatis === true); },
    tinggalkan: () => { p.ditinggal += 1; },
    keadaan: () => p.nilai,
    langgan: () => () => {},
    tutupCatatan: () => {},
  };
  return p;
}

describe('Tampilan penyegaran', () => {
  it('memanggil saat tab dibuka, saat jendela kembali fokus, dan lewat tombol', () => {
    const p = penyegarTiruan();
    const pohon = renderDangkal(m.tampil.default, { penyegar: p }).render();
    assert.equal(p.panggil, 1);
    pendengar.get('window:focus')();
    pendengar.get('document:visibilitychange')();
    assert.equal(p.panggil, 3);
    globalThis.document.visibilityState = 'hidden';
    pendengar.get('document:visibilitychange')();
    assert.equal(p.panggil, 3, 'tab peramban yang disembunyikan tidak memicu');
    assert.equal(p.ditinggal, 1, 'jeda yang sedang ditunggu dibatalkan');
    const tombol = cariNama(pohon, 'Button');
    assert.match(teksPohon(tombol), /Perbarui kehadiran/);
    tombol.props.onClick();
    assert.equal(p.panggil, 4);
    assert.deepEqual(p.pemicu, [false, true, true, false], 'hanya fokus dan tampil kembali yang otomatis');
  });

  it('tab Kehadiran ditinggalkan: penyegar diberi tahu dan pendengarnya dilepas', () => {
    const p = penyegarTiruan();
    const baru = penyegarTiruan();
    renderDangkal(m.tampil.default, { penyegar: p }).render({ penyegar: baru });
    assert.equal(p.ditinggal, 1);
    assert.equal(baru.ditinggal, 0);
  });

  it('tombol nonaktif selama berjalan; waktu penyegaran memakai jam sekolah', () => {
    const jalan = renderDangkal(m.tampil.default, { penyegar: penyegarTiruan({ memuat: true }) }).render();
    assert.equal(cariNama(jalan, 'Button').props.disabled, true);
    const selesai = renderDangkal(m.tampil.default, { penyegar: penyegarTiruan({ disegarkanPada: '2027-01-04T08:05:00+07:00' }) }).render();
    assert.match(teksPohon(selesai), /diperbarui dari Abseninaja pukul 08\.05/);
  });

  it('catatan menetap dan dapat ditutup; penyegaran yang dihentikan tanpa tombol', () => {
    const p = penyegarTiruan({ henti: true, catatan: { severity: 'info', teks: 'Semester tidak aktif.' } });
    const pohon = renderDangkal(m.tampil.default, { penyegar: p }).render();
    assert.equal(cariNama(pohon, 'Button'), null);
    const alert = cariNama(pohon, 'AlertOtomatis').props;
    assert.equal(alert.durasi, 0);
    assert.equal(alert.onTutup, p.tutupCatatan);
    assert.equal(teksPohon(alert.children), 'Semester tidak aktif.');
  });

  it('penyegar berganti: yang baru dipanggil dan pendengar lama dilepas', () => {
    const lama = penyegarTiruan();
    const baru = penyegarTiruan();
    const r = renderDangkal(m.tampil.default, { penyegar: lama });
    const terpasang = [...pendengar.entries()];
    r.render({ penyegar: baru });
    assert.equal(baru.panggil, 1);
    assert.deepEqual(dilepas, terpasang);
    pendengar.get('window:focus')();
    assert.deepEqual([lama.panggil, baru.panggil], [1, 2]);
  });
});

describe('Penyegar per kelas dan akun', () => {
  const pasang = (kelasId = '1', userId = 7) => {
    const catatan = { batal: [] };
    globalThis.__uji = {
      state: { user: { userId } },
      queryClient: { invalidateQueries: (f) => catatan.batal.push(f.queryKey), isFetching: () => 0 },
    };
    let ambil;
    const r = renderDangkal((props) => { ambil = m.kait.default(props.kelasId); return null; }, { kelasId });
    return { catatan, ambil: () => ambil(), pindah: (id) => r.render({ kelasId: id }) };
  };

  it('satu penyegar per kelas, dipakai lagi saat tab dibuka lagi; kelas lain mendapat yang baru', () => {
    const h = pasang();
    const satu = h.ambil();
    assert.equal(h.ambil(), satu);
    h.pindah('2');
    assert.notEqual(h.ambil(), satu);
    h.pindah('1');
    assert.equal(h.ambil(), satu);
  });

  it('memanggil rute penyegaran kelasnya dan memuat ulang daftar kelas bila ada perubahan', async () => {
    globalThis.__jawaban = {
      dilewati: false, disegarkan_pada: '2027-01-04T08:00:00+07:00', pertemuan_dibuat: 0, disimpan: 2, dihapus: 0, murid_belum_tersalin: 0,
    };
    const h = pasang();
    await h.ambil().jalankan();
    assert.deepEqual(globalThis.__kiriman, [['/api/v1/lad/kelas/1/kehadiran/segarkan', {}]]);
    assert.deepEqual(h.catatan.batal, [['lad', 'kelas']]);
  });

  it('jawaban yang tiba sesudah pindah kelas diabaikan', async () => {
    globalThis.__jawaban = {
      dilewati: false, disegarkan_pada: '2027-01-04T08:00:00+07:00', pertemuan_dibuat: 0, disimpan: 2, dihapus: 0, murid_belum_tersalin: 0,
    };
    const h = pasang();
    const janji = h.ambil().jalankan();
    h.pindah('2');
    await janji;
    assert.deepEqual(h.catatan.batal, []);
  });
});

describe('Halaman kelas', () => {
  const nama = (kelasUbah = {}, { tab = 'kehadiran', kemampuan = ['sinkron', 'kehadiran'] } = {}) => {
    globalThis.__tab = tab;
    globalThis.__akses = { boleh: true, izin: { buat_kelas: false, kelola_murid: false }, kemampuan };
    const data = {
      kelas: {
        id: 1, nama_kelas: '8A', mapel: 'Fikih', semester: 'Ganjil', tahun_ajaran: '2026/2027', jenis: 'NYATA',
        sumber: 'ABSENIN', sambungan: { lepas_pada: null }, kunci: { kehadiran: true }, ...kelasUbah,
      },
      siswa: [], lm: [], nilai_tp: [], proyek: [], nilai_proyek: [], remedial: [], pertemuan: [], kehadiran: [], waktu_sekolah: null,
    };
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      queryClient: { invalidateQueries: () => {} },
      useQuery: (o) => ({ data: o.queryKey.at(-1) === 'masukan' ? data : undefined, refetch: () => {} }),
    };
    return cariSemua(renderDangkal(m.halaman.default).render(), (_e, n) => n === 'SegarkanKehadiran');
  };

  it('terpasang pada tab Kehadiran kelas tersambung', () => {
    const ada = nama();
    assert.equal(ada.length, 1);
    assert.equal(typeof ada[0].props.penyegar.jalankan, 'function');
  });

  it('tidak terpasang pada tab lain, kelas manual, kelas terputus, atau server tanpa kehadiran', () => {
    assert.equal(nama({}, { tab: 'nilai' }).length, 0);
    assert.equal(nama({ sumber: 'LAD', sambungan: null }).length, 0);
    assert.equal(nama({ sambungan: { lepas_pada: '2027-01-10T06:00:00+07:00' } }).length, 0);
    assert.equal(nama({}, { kemampuan: ['sinkron'] }).length, 0);
  });
});
