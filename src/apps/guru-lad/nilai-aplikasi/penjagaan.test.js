// Penjagaan permintaan panel nilai aplikasi: sesi berganti, pindah kelas, klik ganda, kegagalan daftar kunci di Proyek,
// dan penyegaran otomatis saat ada isian belum disimpan.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
let kirim = [];
let jawab;
let akun = 100;

before(async () => {
  globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
  globalThis.document = { addEventListener: () => {}, removeEventListener: () => {} }; // penahan navigasi halaman kelas
  globalThis.__apiJaga = (metode, url) => { kirim.push([metode, url]); return jawab(metode, url); };
  m = await muatModulUji(
    {
      panel: 'src/apps/guru-lad/nilai-aplikasi/PanelNilaiAplikasi.jsx',
      dialog: 'src/apps/guru-lad/nilai-aplikasi/DialogTautan.jsx',
      api: 'src/apps/guru-lad/nilai-aplikasi/api.js',
      proyek: 'src/apps/guru-lad/proyek/ProyekPanel.jsx',
      halaman: 'src/views/apps/guru-lad/LadKelas.jsx',
      sesi: 'src/utils/cacheSesi.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `export default {
          get: (u) => globalThis.__apiJaga('get', u), post: (u) => globalThis.__apiJaga('post', u),
          put: (u) => globalThis.__apiJaga('put', u), delete: (u) => globalThis.__apiJaga('delete', u) };`,
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = () => {};',
        '(^|/)useAksesLad$': 'export default () => globalThis.__akses;',
        useSchoolTimezone: 'export const useSchoolTimezone = () => "Asia/Jakarta";',
        '^react-router$': `export const Link = () => null; export const useNavigate = () => () => {};
          export const useParams = () => ({ kelasId: globalThis.__kelasId }); export const useLocation = () => ({ pathname: '/', state: null });`,
        '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
          export const useTheme = () => ({ palette: { mode: 'light', text: { primary: '#000', secondary: '#444' },
            background: { paper: '#fff', default: '#fff' }, primary: warna, secondary: warna, error: warna, warning: warna,
            info: warna, success: warna, grey: {}, divider: '#ccc', action: {} } }); export const alpha = (w) => w;
          export const styled = () => () => () => null; export const ThemeProvider = () => null; export const createTheme = (t) => t;`,
      },
    },
  );
});

beforeEach(() => { kirim = []; jawab = async () => ({ data: { dilewati: false, salin: { tp_disimpan: 2 } } }); });

const tunggu = () => new Promise((selesai) => { setTimeout(selesai, 0); });
const tertunda = () => {
  let selesai;
  let gagal;
  const janji = new Promise((s, g) => { selesai = s; gagal = g; });
  return { janji, selesai, gagal };
};
const PENILAIAN = {
  asal: 'TUGAS_MAPEL', asal_ref: 'u-1', judul: 'Tugas 1', kategori: 'HARIAN', tanggal: '2026-12-21', jumlah_dinilai: 3,
  peran_saran: null, tautan: null,
};
const LM = [{ id: 5, urutan: 1, nama: 'Bab', tp: [{ id: 50, urutan: 1, kode: '1.1' }] }];

function pasangPanel(tambahan = {}) {
  akun += 1; // akun lain tiap uji supaya jeda penyegaran tidak terbawa
  globalThis.__uji = { state: { user: { userId: akun } } };
  const hitung = { berubah: 0, akses: 0, bacaUlang: 0 };
  const props = {
    kelasId: '1', lm: LM, proyek: [], kotor: false,
    aplikasi: { data: { penilaian: [PENILAIAN], tautan_hilang: [] }, muatUlang: () => { hitung.bacaUlang += 1; } },
    onBerubah: () => { hitung.berubah += 1; }, onAksesBerubah: () => { hitung.akses += 1; }, ...tambahan,
  };
  const r = renderDangkal(m.panel.default, props);
  const tombol = (teks) => cariSemua(r.render(), (_e, n) => n === 'Button').find((b) => teksPohon(b) === teks);
  return { r, props, hitung, tombol };
}

describe('Panel: sesi akun berganti selagi permintaan berjalan', () => {
  it('jawaban penyegaran dan penolakan 403 dibuang', async () => {
    for (const akhir of [
      (t) => t.selesai({ data: { dilewati: false, salin: { tp_disimpan: 2 } } }),
      (t) => t.gagal(Object.assign(new Error('403'), { response: { status: 403, data: {} } })),
    ]) {
      const t = tertunda();
      jawab = () => t.janji;
      const p = pasangPanel();
      m.sesi.naikkanGenerasiSesi();
      akhir(t);
      await tunggu();
      p.r.render();
      assert.deepEqual(p.hitung, { berubah: 0, akses: 0, bacaUlang: 0 });
      assert.equal(cariNama(p.r.render(), 'AlertOtomatis'), null);
    }
  });

  it('hasil simpan dan lepas tautan tidak menyentuh cache sesi baru', async () => {
    const p = pasangPanel({ readOnly: false });
    await tunggu();
    p.hitung.berubah = 0;
    cariSemua(p.r.render(), (e) => e.props['aria-label'] === 'Atur tautan Tugas 1')[0].props.onClick();
    const dialog = cariNama(p.r.render(), 'DialogTautan');
    for (const panggil of [() => dialog.props.onSimpan({}, false), () => dialog.props.onLepas(3)]) {
      const t = tertunda();
      jawab = () => t.janji;
      const janji = panggil();
      m.sesi.naikkanGenerasiSesi();
      t.gagal(Object.assign(new Error('403'), { response: { status: 403, data: {} } }));
      await janji;
    }
    assert.deepEqual(p.hitung, { berubah: 0, akses: 0, bacaUlang: 0 });
  });

  it('pada sesi yang sama 403 saat menyimpan tautan membaca ulang hak akses', async () => {
    const p = pasangPanel();
    await tunggu();
    cariSemua(p.r.render(), (e) => e.props['aria-label'] === 'Atur tautan Tugas 1')[0].props.onClick();
    jawab = async () => { throw Object.assign(new Error('403'), { response: { status: 403, data: {} } }); };
    await assert.rejects(cariNama(p.r.render(), 'DialogTautan').props.onSimpan({}, false));
    assert.equal(p.hitung.akses, 1);
  });
});

describe('Muat ulang dibatasi ke kelas pengirim', () => {
  it('kelas lain tidak ditandai usang', async () => {
    const qc = new QueryClient();
    const kunci = [['lad', 'kelas', '1', 'masukan'], ['lad', 'kelas', '2', 'masukan'], ['lad', 'kelas', '2', 'nilai-aplikasi']];
    kunci.forEach((k) => qc.setQueryData(k, {}));
    await m.api.muatUlangKelas(qc, '1');
    assert.deepEqual(kunci.map((k) => qc.getQueryState(k).isInvalidated), [true, false, false]);
    qc.clear();
  });

  it('bacaan pertama yang masih terbang diganti bacaan baru', async () => {
    const qc = new QueryClient();
    const antrean = [];
    const amati = new QueryObserver(qc, {
      queryKey: m.api.kunciNilaiAplikasi('1'), retry: false,
      queryFn: () => { const t = tertunda(); antrean.push(t); return t.janji; },
    });
    const lepas = amati.subscribe(() => {});
    const janji = m.api.muatUlangKelas(qc, '1');
    await tunggu();
    assert.equal(antrean.length, 2);
    antrean[0].selesai('lama');
    antrean[1].selesai('baru');
    await janji;
    await tunggu();
    assert.equal(amati.getCurrentResult().data, 'baru');
    lepas();
    qc.clear();
  });

  it('daftar yang belum tiba saat penyegaran selesai dibaca ulang', async () => {
    jawab = async () => ({ data: { dilewati: false, salin: {} } });
    const bacaUlang = [];
    const p = pasangPanel({ aplikasi: { memuat: true, muatUlang: () => bacaUlang.push(1) } });
    await tunggu();
    assert.equal(bacaUlang.length, 1);
    assert.equal(p.hitung.berubah, 0);
  });
});

describe('Klik ganda', () => {
  it('dialog tautan hanya mengirim sekali, lalu bisa dikirim lagi sesudah gagal', async () => {
    let jumlah = 0;
    let t = tertunda();
    const r = renderDangkal(m.dialog.default, {
      penilaian: PENILAIAN, lm: LM, proyek: [], onTutup: () => {}, onSimpan: () => { jumlah += 1; return t.janji; },
      onLepas: async () => {},
    });
    cariSemua(r.render(), (e) => e.props.id === 'tautan-pilihan')[0].props.onChange({ target: { value: 'SAS' } });
    const klik = cariSemua(r.render(), (_e, n) => n === 'Button').find((b) => teksPohon(b) === 'Simpan tautan').props.onClick;
    const satu = klik();
    const dua = klik(); // tanpa render ulang: `sibuk` belum sampai ke tombol
    assert.equal(jumlah, 1);
    t.gagal(Object.assign(new Error('500'), { response: { status: 500, data: {} } }));
    await Promise.all([satu, dua]);
    t = tertunda();
    const tiga = cariSemua(r.render(), (_e, n) => n === 'Button').find((b) => teksPohon(b) === 'Simpan tautan').props.onClick();
    assert.equal(jumlah, 2);
    t.selesai();
    await tiga;
  });

  it('Perbarui dua kali tidak memunculkan "Baru saja diperbarui"', async () => {
    const t = tertunda();
    jawab = () => t.janji;
    const p = pasangPanel({ kotor: true });
    p.r.render({ ...p.props, kotor: false });
    assert.equal(kirim.length, 1);
    p.tombol('Memperbarui').props.onClick();
    p.r.render();
    assert.equal(cariNama(p.r.render(), 'AlertOtomatis'), null);
    assert.equal(kirim.length, 1);
    t.selesai({ data: { dilewati: false, salin: {} } });
  });
});

describe('Penyegaran otomatis dan isian belum disimpan', () => {
  it('tidak mengirim saat kelas tersambung lagi dengan tabel kotor, lalu sekali sesudah bersih', async () => {
    const p = pasangPanel({ lepas: true, kotor: true });
    p.r.render({ ...p.props, lepas: false });
    await tunggu();
    assert.equal(kirim.length, 0);
    p.r.render({ ...p.props, lepas: false, kotor: false });
    await tunggu();
    assert.equal(kirim.length, 1);
    p.r.render({ ...p.props, lepas: false, kotor: true });
    p.r.render({ ...p.props, lepas: false, kotor: false });
    await tunggu();
    assert.equal(kirim.length, 1, 'menyimpan atau membatalkan isian tidak mengirim lagi');
  });
});

describe('Tab Proyek: daftar sel terkunci gagal dimuat', () => {
  const props = {
    kelasId: '1', siswa: [{ id: 1, urutan: 1, nama: 'Murid' }], proyek: [{ id: 9, urutan: 1, nama: 'P', jenis: 'KELOMPOK' }],
    nilaiProyek: [], onBerubah: () => {},
  };

  it('terlihat beserta tombol Coba lagi', () => {
    globalThis.__uji = { state: { user: {} } };
    let dicoba = 0;
    const r = renderDangkal(m.proyek.default, {
      ...props, galatKunci: { response: { status: 500, data: {} } }, onMuatKunci: () => { dicoba += 1; },
    });
    const peringatan = cariSemua(r.render(), (e, n) => n === 'Alert' && e.props.severity === 'warning');
    assert.equal(peringatan.length, 1);
    assert.match(teksPohon(peringatan), /^Daftar sel dari aplikasi belum dapat dimuat/);
    peringatan[0].props.action.props.onClick();
    assert.equal(dicoba, 1);
    assert.equal(cariSemua(renderDangkal(m.proyek.default, props).render(), (e, n) => n === 'Alert' && e.props.severity === 'warning').length, 0);
  });

  it('halaman kelas meneruskan galat ke tab Proyek, dan isian kotor tidak terbawa ke kelas lain', () => {
    const kelas = (id) => ({
      kelas: {
        id, nama_kelas: 'K', mapel: 'Fikih', semester: 'Ganjil', tahun_ajaran: '2026/2027', jenis: 'NYATA', sumber: 'ABSENIN',
        sambungan: { lepas_pada: null }, kunci: {},
      },
      siswa: props.siswa, lm: LM, nilai_tp: [], proyek: props.proyek, nilai_proyek: [], remedial: [], pertemuan: [], kehadiran: [],
    });
    const galat = new Error('putus');
    globalThis.__kelasId = '1';
    globalThis.__akses = { boleh: true, izin: {}, kemampuan: ['nilai_aplikasi'] };
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      queryClient: { invalidateQueries: () => {}, cancelQueries: async () => {} },
      useQuery: (o) => ({
        data: o.queryKey.at(-1) === 'masukan' ? kelas(o.queryKey.at(-2)) : undefined,
        error: o.queryKey.at(-1) === 'nilai-aplikasi' ? galat : null, isLoading: false, refetch: () => {},
      }),
    };
    const r = renderDangkal(m.halaman.default);
    const cari = (nama) => cariNama(r.render(), nama);
    cari('Tabs').props.onChange(null, 'proyek');
    assert.equal(cari('ProyekPanel').props.galatKunci, galat);
    assert.equal(typeof cari('ProyekPanel').props.onMuatKunci, 'function');

    cari('Tabs').props.onChange(null, 'nilai');
    cari('NilaiTpGrid').props.onKotor(2);
    assert.equal(cari('PanelNilaiAplikasi').props.kotor, true);
    globalThis.__kelasId = '2';
    r.render();
    cari('Tabs').props.onChange(null, 'nilai');
    assert.equal(cari('PanelNilaiAplikasi').props.kotor, false);
  });
});
