// Halaman kebijakan privasi: teks yang DIRENDER (MUI dan tema sungguhan) harus sama dengan naskah hukum final. Salinan
// naskah ada di views/privacy-policy/naskah-diharapkan.md; hasil render disusun balik menjadi markdown lalu dibandingkan
// baris demi baris. Satu-satunya isian adalah {{BERLAKU}}.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// Berkas tema berakhiran .jsx tetapi tidak berisi JSX.
registerHooks({
  load(url, konteks, lanjut) {
    if (url.startsWith('file:') && url.endsWith('.jsx')) {
      return { format: 'module', source: readFileSync(new URL(url), 'utf8'), shortCircuit: true };
    }
    return lanjut(url, konteks);
  },
});
const { susunTema } = await import('../theme/susunTema.js');

const AKAR_SRC = fileURLToPath(new URL('..', import.meta.url));
const FOLDER = join(AKAR_SRC, 'views/privacy-policy');

const ENTRI = `
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router-dom';
import PrivacyPolicy from 'src/views/privacy-policy/PrivacyPolicy';
export { BERLAKU } from 'src/views/privacy-policy/isiKebijakan';
export const render = (tema) => renderToStaticMarkup(
  <ThemeProvider theme={tema}><MemoryRouter><PrivacyPolicy /></MemoryRouter></ThemeProvider>);
`;

const ENTITAS = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#x27;': "'" };
const TANPA_PENUTUP = new Set(['br', 'hr', 'img', 'input', 'meta', 'link']);

/** HTML hasil render menjadi pohon `{ tag, atribut, anak }`; teks berupa string. */
function pohonDari(html) {
  const bersih = html.replace(/<style[^>]*>[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  const akar = { tag: 'akar', atribut: {}, anak: [] };
  const tumpukan = [akar];
  const lepas = (s) => s.replace(/&(amp|lt|gt|quot|#x27);/g, (e) => ENTITAS[e]);
  for (const [potong, tutup, tag, atribut] of bersih.matchAll(/<(\/?)([a-z0-9]+)((?:\s+[^\s=>]+(?:="[^"]*")?)*)\s*\/?>|[^<]+/g)) {
    const induk = tumpukan[tumpukan.length - 1];
    if (!tag) { induk.anak.push(lepas(potong)); continue; }
    if (tutup) { assert.equal(tumpukan.pop().tag, tag, 'tag berpasangan'); continue; }
    const simpul = {
      tag,
      atribut: Object.fromEntries([...atribut.matchAll(/([^\s=]+)="([^"]*)"/g)].map(([, k, v]) => [k, lepas(v)])),
      anak: [],
    };
    induk.anak.push(simpul);
    if (!TANPA_PENUTUP.has(tag) && !potong.endsWith('/>')) tumpukan.push(simpul);
  }
  assert.equal(tumpukan.length, 1, 'semua tag tertutup');
  return akar;
}

const semua = (simpul, cocok) => (typeof simpul === 'string' ? [] : [
  ...(cocok(simpul) ? [simpul] : []), ...simpul.anak.flatMap((a) => semua(a, cocok)),
]);
const dgnTag = (simpul, ...tag) => semua(simpul, (s) => tag.includes(s.tag));
/** Teks sebaris; `<strong>` kembali menjadi `**`, tautan menjadi teksnya saja. */
const sebaris = (simpul) => (typeof simpul === 'string' ? simpul
  : simpul.tag === 'strong' ? `**${simpul.anak.map(sebaris).join('')}**` : simpul.anak.map(sebaris).join(''));

/** Menyusun balik markdown. Teks di luar blok yang dikenal ikut menjadi baris, sehingga tambahan apa pun terlihat. */
function markdownDari(simpul) {
  if (typeof simpul === 'string') return [simpul];
  const anak = () => simpul.anak.flatMap(markdownDari);
  const jajar = (sel) => `| ${sel.map(sebaris).join(' | ')} |`;
  switch (simpul.tag) {
    case 'h1': return [`# ${sebaris(simpul)}`];
    case 'h2': return [`## ${sebaris(simpul)}`];
    case 'h3': return [`### ${sebaris(simpul)}`];
    case 'p': return [sebaris(simpul)];
    case 'ul': return simpul.anak.map((li) => `- ${sebaris(li)}`);
    case 'ol': return simpul.anak.map((li, i) => `${i + 1}. ${sebaris(li)}`);
    case 'table': {
      const [kepala, ...baris] = dgnTag(simpul, 'tr').map((tr) => tr.anak);
      return [jajar(kepala), `|${'---|'.repeat(kepala.length)}`, ...baris.map(jajar)];
    }
    default: return anak();
  }
}

const barisIsi = (teks) => teks.split('\n').filter((b) => b.trim() !== '');
const NASKAH = readFileSync(join(FOLDER, 'naskah-diharapkan.md'), 'utf8');

const JUDUL_BAGIAN = [
  ['pendahuluan', '1. Pendahuluan'],
  ['identitas-pengelola', '2. Identitas pengelola'],
  ['istilah', '3. Istilah'],
  ['penanggung-jawab', '4. Siapa yang bertanggung jawab atas data'],
  ['data-diproses', '5. Data yang kami proses'],
  ['sumber-data', '6. Sumber data'],
  ['tujuan-dasar', '7. Tujuan dan dasar pemrosesan'],
  ['pemrosesan-otomatis', '8. Pemrosesan otomatis dan analisis pembelajaran'],
  ['data-anak', '9. Data anak'],
  ['izin-perangkat', '10. Izin pada perangkat'],
  ['pengungkapan', '11. Pengungkapan kepada pihak lain'],
  ['transfer-luar-negeri', '12. Transfer ke luar Indonesia'],
  ['sentry', '13. Pemantauan galat dan kinerja (Sentry)'],
  ['penyimpanan', '14. Penyimpanan dan masa simpan'],
  ['penghapusan', '15. Penghapusan akun dan data'],
  ['keamanan', '16. Keamanan'],
  ['kegagalan-pelindungan', '17. Kegagalan pelindungan data'],
  ['hak', '18. Hak Anda'],
  ['perubahan', '19. Perubahan kebijakan'],
  ['kontak', '20. Kontak dan pengaduan'],
];
const ID_SUBBAGIAN = [
  'sekolah-pengendali', 'abseninaja-prosesor', 'abseninaja-pengendali', 'guru-mandiri', 'mitra',
  'data-siswa', 'data-wali', 'data-guru', 'data-kantin', 'data-pendidikan', 'data-kesehatan', 'pengaduan-bk',
  'pendaftaran-murid-baru', 'lokasi', 'edupay', 'perangkat-ajar-ai', 'data-perangkat', 'pengunjung-situs', 'data-tidak-dikumpulkan',
];

describe('halaman /privacy-policy', () => {
  let pohon;
  let berlaku;
  before(async () => {
    const folder = mkdtempSync(join(tmpdir(), 'uji-privasi-'));
    try {
      const keluar = join(folder, 'bundel.cjs');
      await build({
        stdin: { contents: ENTRI, resolveDir: AKAR_SRC, loader: 'jsx' },
        outfile: keluar,
        bundle: true,
        format: 'cjs',
        platform: 'node',
        jsx: 'automatic',
        logLevel: 'silent',
        alias: { src: AKAR_SRC.replace(/\/$/, '') },
        define: { 'import.meta.env': JSON.stringify({ DEV: false }) },
      });
      const m = createRequire(import.meta.url)(keluar);
      berlaku = m.BERLAKU;
      pohon = pohonDari(m.render(susunTema({ mode: 'light', namaTema: 'BLUE_THEME', borderRadius: 7, direction: 'ltr' })));
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it('teks yang dirender sama persis dengan naskah, selisihnya hanya tanggal berlaku', () => {
    assert.match(berlaku, /^\d{1,2} (Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember) 20\d\d$/);
    assert.equal(NASKAH.split('{{BERLAKU}}').length, 2, 'satu penanda tanggal di naskah');
    assert.deepEqual(barisIsi(markdownDari(pohon).join('\n')), barisIsi(NASKAH.replace('{{BERLAKU}}', berlaku)));
  });

  it('satu h1, 20 h2 berurutan dengan jangkar tetap, lalu h3 subbagian dengan id unik', () => {
    assert.equal(dgnTag(pohon, 'h1').length, 1);
    assert.deepEqual(dgnTag(pohon, 'h2').map((h) => [h.atribut.id, sebaris(h)]), JUDUL_BAGIAN);
    assert.deepEqual(dgnTag(pohon, 'h3').map((h) => h.atribut.id), ID_SUBBAGIAN);
    assert.deepEqual(dgnTag(pohon, 'h4', 'h5', 'h6'), []);
    const id = semua(pohon, (s) => s.atribut.id !== undefined).map((s) => s.atribut.id);
    assert.equal(new Set(id).size, id.length, 'id tidak kembar');
  });

  it('tiga tabel; tiap sel membawa label kolomnya untuk tampilan ponsel', () => {
    const tabel = dgnTag(pohon, 'table');
    // [kolom, baris isi] bagian 2, 10, dan 11; isi selnya ikut dibandingkan pada uji teks di atas.
    assert.deepEqual(tabel.map((t) => [dgnTag(t, 'th').length, dgnTag(t, 'tr').length - 1]), [[2, 6], [3, 5], [4, 10]]);
    for (const t of tabel) {
      const kepala = dgnTag(t, 'th').map(sebaris);
      for (const tr of dgnTag(t, 'tbody').flatMap((b) => dgnTag(b, 'tr'))) {
        assert.deepEqual(tr.anak.map((td) => td.atribut['data-label']), kepala);
      }
    }
  });

  it('email, telepon, dan situs menjadi tautan tanpa mengubah teks', () => {
    const tautan = dgnTag(pohon, 'a').map((a) => [sebaris(a), a.atribut.href]);
    const harapan = {
      'halo@abseninaja.com': 'mailto:halo@abseninaja.com',
      '+62 895-0631-0124': 'tel:+6289506310124',
      'https://abseninaja.com': 'https://abseninaja.com',
    };
    for (const [isi, href] of tautan) assert.equal(href, harapan[isi], isi);
    for (const isi of Object.keys(harapan)) {
      assert.equal(tautan.filter(([t]) => t === isi).length, NASKAH.split(isi).length - 1, `semua ${isi} bertautan`);
    }
  });

  it('klaim halaman lama tidak ada lagi', () => {
    const isi = sebaris(pohon);
    for (const lama of [
      /Data safety/i, /Play Console/i, /Ringkasan/, /menu akun/i, /gateway WhatsApp/i, /gateway pesan/i,
      /dalam 30 hari\./, /Singapura/, /Instance ID/i, /Anak & Families/,
    ]) assert.doesNotMatch(isi, lama);
  });

  it('terbuka tanpa masuk akun: rute polos di BlankLayout dan tanpa impor API atau penyimpan sesi', () => {
    const router = readFileSync(join(AKAR_SRC, 'routes/Router.jsx'), 'utf8');
    const grupPublik = router.slice(router.indexOf('element: <BlankLayout />'), router.indexOf("path: '/dashboard/wali'"));
    assert.match(grupPublik, /\{ path: '\/privacy-policy', element: <><JudulPrivasi \/><PrivacyPolicy\/><\/> \},/);
    assert.doesNotMatch(grupPublik, /ProtectedRoute/);
    const impor = ['PrivacyPolicy.jsx', 'isiKebijakan.js']
      .flatMap((n) => [...readFileSync(join(FOLDER, n), 'utf8').matchAll(/from '([^']+)'/g)].map((c) => c[1]));
    assert.deepEqual(impor.sort(), ['./isiKebijakan', '@mui/material', 'react', 'react-router-dom']);
  });
});
