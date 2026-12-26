// Sambungan panel Panduan alur (hook tiruan, MUI kosong), lalu satu render server dengan MUI dan tema sungguhan.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

const asliSimpanan = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
const simpanan = new Map();
let m;

before(async () => {
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: { getItem: (k) => simpanan.get(k) ?? null, setItem: (k, v) => simpanan.set(k, v) },
  });
  m = await muatModulUji(
    { panel: 'src/demo/panduan/PanduanAlur.jsx', daftar: 'src/demo/panduan/DaftarCerita.jsx' },
    {
      tiruan: {
        '^react-helmet$': 'export const Helmet = function Helmet() { return null; };',
        'susunTema\\.js$': 'export const susunTema = () => ({});',
        'susunTemaAdmin\\.js$': 'export const susunTemaAdmin = () => ({ admin: { warna: {} } });',
      },
    },
  );
});
beforeEach(() => simpanan.clear());
after(() => {
  if (asliSimpanan) Object.defineProperty(globalThis, 'sessionStorage', asliSimpanan);
  else delete globalThis.sessionStorage;
});

const CERITA = [
  { id: 'piket', judul: 'Guru piket mencatat', ringkas: 'Gerbang pagi.', peran: 'guru', tanggal: '2026-12-16', jalur: '/dashboard/guru-sekolah' },
  { id: 'rekap', judul: 'Rekap harian', ringkas: 'Ringkasan hadir.', peran: 'kepala-sekolah', tanggal: '2026-12-16', jalur: '/dashboard/kepala-sekolah' },
  { id: 'rusak', judul: 'Belum ada tautan', peran: 'guru', jalur: 'Jurnal Mengajar' },
];
const PERAN = [{ peran: 'kepala-sekolah', label: 'Kepala sekolah' }, { peran: 'guru', label: 'Guru' }];

const pasang = (props = {}) => {
  let pohon;
  const isi = { cerita: CERITA, peranAktif: null, daftarPeran: PERAN, onPilih: () => {}, ...props };
  const r = renderDangkal((p) => { pohon = m.panel.default(p); return pohon; }, isi);
  const ambil = () => { r.render(); return pohon; };
  return {
    pohon: ambil,
    tombol: () => cariNama(ambil(), 'Button'),
    laci: () => cariNama(ambil(), 'Drawer'),
    daftar: () => cariNama(ambil(), 'DaftarCerita'),
    butir: (kunci) => cariNama(ambil(), 'DaftarCerita').props.kelompok.flatMap((k) => k.cerita).find((c) => c.kunci === kunci),
  };
};

/** Semua teks dan nilai atribut teks, termasuk milik komponen lokal (dijalankan) seperti IsiButir. */
const teksLayar = (nilai, hasil = []) => {
  if (typeof nilai === 'string' || typeof nilai === 'number') hasil.push(String(nilai));
  else if (Array.isArray(nilai)) nilai.forEach((n) => teksLayar(n, hasil));
  else if (nilai?.$$typeof) {
    if (nilai.type?.name === 'IsiButir') teksLayar(nilai.type(nilai.props), hasil);
    else Object.entries(nilai.props ?? {}).forEach(([k, v]) => {
      if (k === 'children' || k.startsWith('aria-')) teksLayar(v, hasil);
    });
  }
  return hasil;
};

const daftarLayar = (props) => {
  let pohon;
  renderDangkal(() => { pohon = m.daftar.default(props); return pohon; });
  return pohon;
};

describe('PanduanAlur', () => {
  it('cerita kosong, tidak ada, atau seluruhnya rusak: tidak merender apa pun', () => {
    for (const cerita of [undefined, null, [], {}, [null, { ringkas: 'tanpa judul' }]]) {
      assert.equal(pasang({ cerita }).pohon(), null, JSON.stringify(cerita));
    }
  });

  it('tombol membuka dan menutup laci, dengan atribut untuk pembaca layar', () => {
    const p = pasang();
    assert.equal(p.laci().props.open, false);
    assert.equal(p.tombol().props['aria-expanded'], false);
    p.tombol().props.onClick();
    assert.equal(p.laci().props.open, true);
    assert.equal(p.tombol().props['aria-expanded'], true);
    const kertas = p.laci().props.slotProps.paper;
    assert.equal(p.tombol().props['aria-controls'], kertas.id);
    assert.equal(kertas.role, 'dialog');
    assert.equal(cariSemua(p.pohon(), (el) => el.props?.id === kertas['aria-labelledby']).length, 1);
    p.laci().props.onClose();
    assert.equal(p.laci().props.open, false);
  });

  it('memilih cerita: objek asli diteruskan, laci ditutup, ditandai, dan diingat untuk sesi ini', async () => {
    const terpilih = [];
    const p = pasang({ onPilih: (c) => terpilih.push(c) });
    p.tombol().props.onClick();
    await p.daftar().props.onPilih(p.butir('piket'));
    assert.equal(terpilih.length, 1);
    assert.equal(terpilih[0], CERITA[0]);
    assert.equal(p.laci().props.open, false);
    assert.deepEqual([...p.daftar().props.dibuka], ['piket']);
    assert.match(teksLayar(p.pohon()).join(' '), /1 dari 2 cerita sudah dibuka/);
    assert.deepEqual([...pasang().daftar().props.dibuka], ['piket']);
  });

  it('selama cerita dibuka, pilihan kedua diabaikan', async () => {
    let selesai;
    let panggilan = 0;
    const p = pasang({ onPilih: () => { panggilan += 1; return new Promise((r) => { selesai = r; }); } });
    const pertama = p.daftar().props.onPilih(p.butir('piket'));
    assert.equal(p.daftar().props.sedang, 'piket');
    assert.match(teksLayar(p.pohon()).join(' '), /Membuka cerita\.\.\./);
    await p.daftar().props.onPilih(p.butir('rekap'));
    assert.equal(panggilan, 1);
    selesai();
    await pertama;
    assert.equal(p.daftar().props.sedang, null);
  });

  it('gagal masuk: laci tetap terbuka dengan pesan, cerita tidak ditandai', async () => {
    let gagal = true;
    const p = pasang({ onPilih: async () => { if (gagal) throw new Error('tidak ada rekaman'); } });
    p.tombol().props.onClick();
    await p.daftar().props.onPilih(p.butir('rekap'));
    assert.equal(p.laci().props.open, true);
    assert.equal(p.daftar().props.dibuka.size, 0);
    assert.match(teksLayar(cariNama(p.pohon(), 'Alert')).join(' '), /Cerita belum dapat dibuka\. Coba lagi\./);
    gagal = false;
    await p.daftar().props.onPilih(p.butir('rekap'));
    assert.equal(cariNama(p.pohon(), 'Alert'), null);
  });
});

describe('DaftarCerita', () => {
  const props = (lain) => {
    const panel = pasang({ peranAktif: 'guru', ...lain });
    return { ...panel.daftar().props };
  };

  it('peran aktif di atas; cerita tanpa tautan bukan tombol dan menyebut menunya', () => {
    const pohon = daftarLayar(props());
    const teks = pohon.flatMap((bagian) => teksLayar(bagian));
    assert.ok(teks.indexOf('Guru') < teks.indexOf('Kepala sekolah'));
    assert.equal(teks.filter((t) => t === 'Peran aktif').length, 1);
    assert.ok(teks.includes('Menu: Jurnal Mengajar'));
    assert.ok(teks.includes('Rabu, 16 Desember 2026'));
    assert.equal(cariSemua(pohon, (_el, n) => n === 'ButtonBase').length, 2);
  });

  it('yang sudah dibuka diberi teks, bukan hanya ikon', () => {
    const pohon = daftarLayar({ ...props(), dibuka: new Set(['rekap']) });
    assert.equal(pohon.flatMap((bagian) => teksLayar(bagian)).filter((t) => t === 'Sudah dibuka').length, 1);
  });

  it('data rusak tidak memunculkan null atau undefined', () => {
    const isi = props({
      cerita: [{ judul: 'Hanya judul' }, { id: null, judul: 'Kosong', ringkas: null, peran: null, tanggal: null, jalur: null }],
      daftarPeran: null,
      peranAktif: undefined,
    });
    assert.doesNotMatch(daftarLayar(isi).flatMap((bagian) => teksLayar(bagian)).join(' '), /null|undefined|NaN|Invalid/);
  });
});

describe('render server dengan MUI dan tema sungguhan', () => {
  it('tombol dan daftar terender tanpa galat tema', async () => {
    const { outputFiles } = await build({
      stdin: {
        contents: `
          import { renderToStaticMarkup } from 'react-dom/server';
          import { ThemeProvider } from '@mui/material';
          import PanduanAlur from './PanduanAlur.jsx';
          import DaftarCerita from './DaftarCerita.jsx';
          import { kelompokkanPerPeran, rapikanCerita } from './susunCerita.js';
          import { susunTema } from '../../theme/susunTema.js';
          import { susunTemaAdmin } from '../../theme/admin/susunTemaAdmin.js';
          export const render = (cerita, daftarPeran) => {
            const tema = susunTemaAdmin(susunTema({ mode: 'light', borderRadius: 7, direction: 'ltr' }));
            return renderToStaticMarkup(<>
              <PanduanAlur cerita={cerita} daftarPeran={daftarPeran} peranAktif="guru" onPilih={() => {}} />
              <ThemeProvider theme={tema}>
                <DaftarCerita
                  kelompok={kelompokkanPerPeran(rapikanCerita(cerita), daftarPeran, 'guru')}
                  dibuka={new Set(['rekap'])} sedang="piket" onPilih={() => {}} idDasar="uji"
                />
              </ThemeProvider>
            </>);
          };`,
        resolveDir: fileURLToPath(new URL('.', import.meta.url)),
        loader: 'jsx',
      },
      bundle: true, write: false, format: 'cjs', platform: 'node', jsx: 'automatic', packages: 'external', logLevel: 'silent',
      // Ikon diganti kosong: memuat seluruh pustaka ikon membuat uji jauh lebih berat.
      plugins: [{
        name: 'ikon-kosong',
        setup(b) {
          b.onResolve({ filter: /^@tabler\/icons-react$/ }, () => ({ path: 'ikon', namespace: 'ikon' }));
          b.onLoad({ filter: /.*/, namespace: 'ikon' }, () => ({
            // Tema memakai ikon panah paginasi.
            contents: 'export const IconCheck = () => null; export const IconRoute = IconCheck; export const IconX = IconCheck;'
              + ['ChevronLeft', 'ChevronRight', 'ChevronsLeft', 'ChevronsRight'].map((n) => ` export const Icon${n} = IconCheck;`).join(''),
          }));
        },
      }],
    });
    const modul = { exports: {} };
    new Function('require', 'module', 'exports', outputFiles[0].text)(createRequire(import.meta.url), modul, modul.exports);
    const html = modul.exports.render(CERITA, PERAN);
    assert.match(html, /Panduan alur/);
    assert.match(html, /aria-haspopup="dialog"/);
    for (const teks of ['Guru piket mencatat', 'Rekap harian', 'Sudah dibuka', 'Membuka...', 'Peran aktif']) assert.ok(html.includes(teks), teks);
    assert.doesNotMatch(html.replace(/<style[\s\S]*?<\/style>/g, ''), />[^<]*\b(null|undefined)\b/);
  });

  it('teks sumber tanpa "Anda", tanpa em dash, dan tanpa "siswa"', () => {
    for (const berkas of ['PanduanAlur.jsx', 'DaftarCerita.jsx', 'susunCerita.js']) {
      assert.doesNotMatch(readFileSync(new URL(berkas, import.meta.url), 'utf8'), /\bAnda\b|—|\bsiswa\b/i, berkas);
    }
  });
});
