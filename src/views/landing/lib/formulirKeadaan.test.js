// Dua keadaan formulir konversi (flags.formulirAktif): aktif (endpoint valid atau
// DEV) dan tidak aktif (produksi tanpa endpoint: ajakan WhatsApp, tanpa formulir).
// Komponen dan data sungguhan dimuat lewat Vite SSR lalu dirender ke HTML.
// `import.meta.env` ditimpa dengan `define`, dan berkas .env tidak dibaca
// (envDir: false). Tidak ada port yang dibuka.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const AKAR = fileURLToPath(new URL('../../../../', import.meta.url));
const L = '/src/views/landing';
const URL_FORM = 'https://form.tiruan.test/x';
const WA = 'https://wa.me/6285789410532?text=';

const server = [];
after(() => Promise.all(server.map((s) => s.close())));

async function muat({ url = '', dev = false, tanpaWa = false, perusahaan = true } = {}) {
  const vite = await createServer({
    root: AKAR,
    configFile: false,
    envDir: false,
    cacheDir: join(tmpdir(), `vite-uji-formulir-${process.pid}-${server.length}`),
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    esbuild: { jsx: 'automatic' },
    // Node 24 memuat varian ESM ("module-sync") react-router; Vite disamakan.
    ssr: { resolve: { externalConditions: ['node', 'module-sync'] } },
    resolve: { alias: { src: join(AKAR, 'src') } },
    define: {
      'import.meta.env.DEV': JSON.stringify(dev),
      'import.meta.env.VITE_LANDING_FORM_URL': JSON.stringify(url),
      'import.meta.env.VITE_LANDING_LAD_AKTIF': '"true"',
      'import.meta.env.VITE_LANDING_PERUSAHAAN_AKTIF': JSON.stringify(String(perusahaan)),
    },
    plugins: tanpaWa
      ? [
          {
            name: 'uji-tanpa-kontak-resmi',
            enforce: 'pre',
            transform(kode, id) {
              if (!id.endsWith('/data/kontak.js')) return null;
              return kode.replace('export const KONTAK_RESMI = true;', 'export const KONTAK_RESMI = false;');
            },
          },
        ]
      : [],
  });
  server.push(vite);
  const modul = (jalur) => vite.ssrLoadModule(`${L}/${jalur}`);
  const { MemoryRouter } = await import('react-router-dom');
  const render = async (jalur, props = {}, rute = '/') => {
    const { default: Komponen } = await modul(jalur);
    return renderToStaticMarkup(
      createElement(MemoryRouter, { initialEntries: [rute] }, createElement(Komponen, props)),
    );
  };
  return { modul, render };
}

const tanpaGaya = (html) => html.replace(/<style[\s\S]*?<\/style>/g, '');
const teksDari = (html) =>
  tanpaGaya(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .replace(/ ([.,?])/g, '$1')
    .trim();
const tag = (html, nama) => tanpaGaya(html).match(new RegExp(`<${nama}[\\s>][^>]*>`, 'g')) ?? [];

const JENIS = {
  demo: { berkas: 'jadwalkanDemo', ambil: (m) => m.FORMULIR, rute: '/jadwalkan-demo' },
  guru: { berkas: 'guruMandiri', ambil: (m) => m.AKUN.formulir, rute: '/akun-guru-mandiri' },
  kerjaSama: { berkas: 'kerjaSama', ambil: (m) => m.FORMULIR.formulir, rute: '/kerja-sama' },
  afiliator: { berkas: 'afiliator', ambil: (m) => m.DAFTAR.formulir, rute: '/afiliator' },
};

// Props FormulirKonversi seperti disusun halaman pemakainya.
async function renderKartu(app, jenis) {
  const { berkas, ambil, rute } = JENIS[jenis];
  const { pilihTeks } = await app.modul('lib/teksFormulir.js');
  const { flags } = await app.modul('theme/tokens.js');
  const data = await app.modul(`data/${berkas}.js`);
  const mentah = ambil(data);
  const f = pilihTeks(flags.formulirAktif, mentah);
  const html = await app.render(
    'components/FormulirKonversi.jsx',
    {
      jenis,
      judul: f.judul,
      ajakan: f.ajakan,
      tingkatJudul: 'h3',
      teksKirim: f.teksKirim,
      pesanWa: f.pesanWa,
      terkirim: {},
      jaminan: f.jaminan,
    },
    rute,
  );
  return { html, f };
}

const HALAMAN = {
  demo: [['pages/JadwalkanDemo.jsx', '/jadwalkan-demo']],
  guru: [['pages/GuruMandiri.jsx', '/akun-guru-mandiri']],
  kerjaSama: [['pages/KerjaSama.jsx', '/kerja-sama']],
  afiliator: [['pages/Afiliator.jsx', '/afiliator']],
  analitik: [
    ['pages/analitik/HeroAnalitik.jsx', '/analitik-pembelajaran'],
    ['pages/analitik/JalurAkun.jsx', '/analitik-pembelajaran'],
    ['pages/analitik/KelasLatihan.jsx', '/analitik-pembelajaran'],
    ['pages/analitik/CtaLad.jsx', '/analitik-pembelajaran'],
    ['layout/PromoBar.jsx', '/analitik-pembelajaran'],
    ['layout/Footer.jsx', '/analitik-pembelajaran', { tampilkanAfiliator: true }],
  ],
};

const renderHalaman = async (app, nama) => {
  const bagian = [];
  for (const [jalur, rute, props] of HALAMAN[nama]) bagian.push(await app.render(jalur, props, rute));
  return bagian.join('\n');
};

// Teks saat formulir aktif: sama persis dengan teks sebelum perubahan ini.
const TEKS_AKTIF = {
  demo: [
    'Isi formulir singkat. Tim kami menghubungi lewat WhatsApp.',
    'Isi formulir, kami hubungi lewat WhatsApp.',
    'Dihubungi lewat WhatsApp',
    'Ke nomor yang Anda isi',
    'Formulir demo',
    'Kirim Permintaan Demo',
    'Sesudah Anda kirim',
    'Pesan WhatsApp masuk',
  ],
  guru: [
    'Minta Akun Guru',
    'Isi formulir, tim kami menyiapkan akun Anda.',
    'Isi formulir, akun kami siapkan.',
    'Akun dibuat setelah tim memeriksa permintaan Anda.',
    'Akun dibuat setelah permintaan diperiksa.',
    'Formulir permintaan akun',
    'Kirim Permintaan',
    'Minta akun, impor nilai, dan lihat hasilnya.',
    'Minta akun, impor nilai, lihat hasil.',
  ],
  kerjaSama: [
    'Tim kami membalas lewat WhatsApp atau email.',
    'Dibalas lewat WhatsApp atau email.',
    'Formulir kerja sama',
    'Kirim Pengajuan',
    'Kami terbuka. Kirim saja pengajuannya.',
    'Ajukan Kerja Sama',
  ],
  afiliator: [
    'Daftar Jadi Afiliator',
    'Isi formulir singkat di bawah.',
    'KTP dan rekening bank tidak diminta di formulir ini. Data itu diminta nanti, lewat cara yang aman.',
    'KTP dan rekening tidak diminta di sini.',
    'Formulir afiliator',
    'Kirim Pendaftaran',
  ],
  analitik: [
    'Minta Akun Guru',
    'Isi formulir permintaan akun.',
    'Minta Akun Guru Mandiri',
    'Minta akun untuk kelas sendiri, atau baca dulu cara kerjanya.',
    'Minta akun, mulai dari Kelas latihan',
    'Minta akun',
    'Daftar Afiliator',
  ],
};

const TEKS_NONAKTIF = {
  demo: [
    'Hubungi tim lewat WhatsApp untuk menyepakati jadwal demo.',
    'Sepakati jadwal demo lewat WhatsApp.',
    'Percakapan lewat WhatsApp',
    'Ke nomor resmi tim',
    'Jadwalkan demo lewat WhatsApp',
    'Kirim pesan ke tim, lalu sebutkan nama sekolah dan kota.',
    'Sesudah pesan terkirim',
    'Tim membalas di WhatsApp',
  ],
  guru: [
    'Minta Akun lewat WhatsApp',
    'Hubungi lewat WhatsApp, tim kami menyiapkan akun.',
    'Hubungi lewat WhatsApp, akun kami siapkan.',
    'Permintaan dikirim lewat WhatsApp. Akun dibuat setelah tim memeriksanya.',
    'Lewat WhatsApp, akun dibuat setelah diperiksa.',
    'Minta akun lewat WhatsApp',
    'Kirim pesan ke tim, lalu sebutkan nama sekolah dan mata pelajaran.',
    'Minta akun lewat WhatsApp, impor nilai, dan lihat hasilnya.',
    'Minta akun lewat WhatsApp, impor nilai, lihat hasil.',
  ],
  kerjaSama: [
    'Tim kami membalas lewat WhatsApp.',
    'Dibalas lewat WhatsApp.',
    'Ajukan kerja sama lewat WhatsApp',
    'Kirim pesan ke tim, lalu sebutkan instansi dan bentuk kerja sama.',
    'Kami terbuka. Ajukan lewat WhatsApp.',
    'Ajukan lewat WhatsApp',
  ],
  afiliator: [
    'Daftar lewat WhatsApp',
    'Hubungi tim lewat WhatsApp.',
    'KTP dan rekening bank tidak diminta saat mendaftar lewat WhatsApp. Data itu diminta nanti, lewat cara yang aman.',
    'KTP dan rekening tidak diminta lewat WhatsApp.',
    'Kirim pesan ke tim, lalu sebutkan nama dan kota.',
  ],
  analitik: [
    'Minta Akun lewat WhatsApp',
    'Hubungi tim lewat WhatsApp untuk meminta akun.',
    'Minta akun lewat WhatsApp untuk kelas sendiri, atau baca dulu cara kerjanya.',
    'Minta akun lewat WhatsApp, mulai dari Kelas latihan',
    'Minta lewat WhatsApp',
    'Daftar lewat WhatsApp',
  ],
};

describe('pilihTeks (lib/teksFormulir.js)', () => {
  it('aktif memakai teks dasar, tidak aktif menimpa hanya kunci di tanpaFormulir', async () => {
    const app = await muat();
    const { pilihTeks } = await app.modul('lib/teksFormulir.js');
    const data = { judul: 'A', tetap: 'T', tanpaFormulir: { judul: 'B' } };
    assert.deepEqual(pilihTeks(true, data), { judul: 'A', tetap: 'T' });
    assert.deepEqual(pilihTeks(false, data), { judul: 'B', tetap: 'T' });
    assert.deepEqual(pilihTeks(false, { judul: 'A' }), { judul: 'A' });
    assert.equal(data.judul, 'A', 'data asal tidak diubah');
  });
});

describe('formulir tidak aktif (produksi tanpa endpoint)', () => {
  const kasus = [
    ['tanpa VITE_LANDING_FORM_URL', ''],
    ['URL http (tidak sah di produksi)', 'http://form.tiruan.test/x'],
  ];

  for (const [nama, url] of kasus) {
    it(`${nama}: tanpa form, kolom, kolom jebakan, atau tombol; hanya tautan WhatsApp aman`, async () => {
      const app = await muat({ url });
      const { KOLOM_JEBAKAN } = await app.modul('data/formulir.js');
      for (const jenis of Object.keys(JENIS)) {
        const { html, f } = await renderKartu(app, jenis);
        for (const elemen of ['form', 'fieldset', 'input', 'select', 'textarea', 'button']) {
          assert.deepEqual(tag(html, elemen), [], `${jenis}: masih ada <${elemen}>`);
        }
        assert.ok(!html.includes(KOLOM_JEBAKAN), `${jenis}: kolom jebakan masih ada`);
        const tautan = tag(html, 'a').filter((a) => a.includes(WA));
        assert.equal(tautan.length, 1, `${jenis}: harus satu tautan WhatsApp`);
        assert.ok(tautan[0].includes(`href="${WA}${encodeURIComponent(f.pesanWa)}"`), tautan[0]);
        assert.match(tautan[0], /target="_blank"/);
        assert.match(tautan[0], /rel="noopener noreferrer"/);
        assert.doesNotMatch(tautan[0], /tabindex="-1"|aria-disabled/);
        const teks = teksDari(html);
        assert.ok(teks.includes('Hubungi lewat WhatsApp (buka di tab baru)'), teks);
        assert.ok(teks.includes(f.judul), `${jenis}: judul kartu`);
        assert.ok(teks.includes(f.ajakan), `${jenis}: kalimat ajakan`);
        for (const j of f.jaminan) assert.ok(teks.includes(j.label), `${jenis}: jaminan ${j.label}`);
        assert.doesNotMatch(teks, /belum aktif|belum bisa|formulir|wajib diisi/i);
        assert.equal(tag(html, 'h3').length, 1, `${jenis}: satu judul h3`);
      }
    });
  }

  it('kartu ajakan guru punya tepat satu tautan Kebijakan Privasi', async () => {
    const app = await muat();
    const { html } = await renderKartu(app, 'guru');
    assert.equal(tag(html, 'a').filter((a) => a.includes('href="/privacy-policy"')).length, 1, teksDari(html));
  });

  for (const nama of Object.keys(HALAMAN)) {
    it(`halaman ${nama}: teks sekitar menyebut WhatsApp, tidak menyuruh mengisi formulir`, async () => {
      const app = await muat();
      const html = await renderHalaman(app, nama);
      const teks = teksDari(html);
      for (const t of TEKS_NONAKTIF[nama]) assert.ok(teks.includes(t), `${nama}: tidak ada "${t}"`);
      assert.doesNotMatch(teks, /formulir|belum aktif|Sesudah Anda kirim|nomor yang Anda isi/i);
      for (const t of ['Kirim Permintaan', 'Kirim Pengajuan', 'Kirim Pendaftaran', 'Daftar Jadi Afiliator', 'Daftar Afiliator', 'Ajukan Kerja Sama', 'Minta Akun Guru']) {
        assert.ok(!teks.includes(t), `${nama}: masih ada "${t}"`);
      }
      assert.deepEqual(tag(html, 'input'), []);
    });
  }

  it('program afiliator belum dibuka: tombol footer nonaktif tidak menjanjikan WhatsApp', async () => {
    const app = await muat({ perusahaan: false });
    const teks = teksDari(await app.render('layout/Footer.jsx', { tampilkanAfiliator: true }));
    assert.ok(teks.includes('Daftar Afiliator'), teks);
    assert.ok(!teks.includes('Daftar lewat WhatsApp'), teks);
  });

  it('deskripsi META halaman Jadwalkan Demo menyebut WhatsApp', async () => {
    const app = await muat();
    await app.render('pages/JadwalkanDemo.jsx', {}, '/jadwalkan-demo');
    const { Helmet } = await import('react-helmet');
    const meta = Helmet.renderStatic().meta.toString();
    assert.ok(meta.includes('content="Hubungi tim lewat WhatsApp untuk menyepakati jadwal demo."'), meta);
  });

  it('tombol navigasi jangkar Analitik menyebut WhatsApp', async () => {
    const app = await muat();
    const { pilihTeks } = await app.modul('lib/teksFormulir.js');
    const { NAV_JANGKAR } = await app.modul('data/analitik.js');
    assert.equal(pilihTeks(false, NAV_JANGKAR).aksi.label, 'Minta Akun lewat WhatsApp');
    assert.equal(pilihTeks(false, NAV_JANGKAR).aksi.rute, 'akunGuruMandiri');
    assert.equal(pilihTeks(true, NAV_JANGKAR).aksi.label, 'Minta Akun');
  });

  it('teks baru tanpa "Anda", "siswa", emdash, atau janji waktu', async () => {
    const app = await muat();
    const kumpul = (n, hasil = []) => {
      if (typeof n === 'string') hasil.push(n);
      else if (n && typeof n === 'object' && !n.$$typeof) Object.values(n).forEach((v) => kumpul(v, hasil));
      return hasil;
    };
    const baru = [];
    for (const berkas of ['jadwalkanDemo', 'guruMandiri', 'kerjaSama', 'afiliator', 'analitik', 'layout']) {
      const m = await app.modul(`data/${berkas}.js`);
      // Hanya string pengganti yang berbeda dari teks dasarnya dianggap teks baru.
      const telusuri = (n) => {
        if (!n || typeof n !== 'object' || n.$$typeof) return;
        if (n.tanpaFormulir) {
          const lama = new Set(kumpul({ ...n, tanpaFormulir: undefined }));
          baru.push(...kumpul(n.tanpaFormulir).filter((t) => !lama.has(t)));
        }
        Object.entries(n).forEach(([kunci, v]) => kunci !== 'tanpaFormulir' && telusuri(v));
      };
      Object.values(m).forEach(telusuri);
    }
    const { TEKS_FORMULIR } = await app.modul('data/formulir.js');
    baru.push(...kumpul(TEKS_FORMULIR.ajakanWa));
    assert.ok(baru.length > 20, `teks baru terkumpul: ${baru.length}`);
    for (const t of baru) {
      assert.doesNotMatch(t, /\banda\b|siswa|—/i, t);
      assert.doesNotMatch(t, /segera|secepat|\bjam\b|\bhari\b|menit|24/i, t);
    }
  });

  it('tautan jangkar ke bagian formulir tetap punya sasaran', async () => {
    const app = await muat();
    for (const [nama, id] of [['guru', 'minta-akun'], ['afiliator', 'pendaftaran-afiliator'], ['kerjaSama', 'ajukan-kerja-sama']]) {
      const html = await renderHalaman(app, nama);
      assert.ok(tag(html, 'section').some((s) => s.includes(`id="${id}"`)), `${nama}: sasaran #${id}`);
      assert.ok(tag(html, 'a').some((a) => a.includes(`href="#${id}"`)), `${nama}: tautan #${id}`);
    }
  });

  it('tanpa tautan WhatsApp: keadaan jujur tanpa tombol, tautan, atau jaminan balasan', async () => {
    const app = await muat({ tanpaWa: true });
    for (const jenis of Object.keys(JENIS)) {
      const { html, f } = await renderKartu(app, jenis);
      for (const elemen of ['form', 'input', 'select', 'textarea', 'button', 'a', 'ul']) {
        assert.deepEqual(tag(html, elemen), [], `${jenis}: masih ada <${elemen}>`);
      }
      const teks = teksDari(html);
      assert.equal(teks, 'Kontak WhatsApp belum tersedia Nomor resmi tim belum dapat ditampilkan di halaman ini.');
      assert.ok(!teks.includes(f.judul));
    }
  });
});

describe('formulir aktif (endpoint sah atau DEV)', () => {
  const kasus = [
    ['produksi dengan endpoint https', { url: URL_FORM }],
    ['DEV tanpa endpoint (simulasi)', { dev: true }],
  ];

  for (const [nama, env] of kasus) {
    it(`${nama}: formulir utuh dengan semua kolom, kolom jebakan, dan tombol kirim`, async () => {
      const app = await muat(env);
      const { SKEMA, KOLOM_JEBAKAN } = await app.modul('data/formulir.js');
      for (const jenis of Object.keys(JENIS)) {
        const { html, f } = await renderKartu(app, jenis);
        assert.equal(tag(html, 'form').length, 1, `${jenis}: form`);
        const isian = [...tag(html, 'input'), ...tag(html, 'select'), ...tag(html, 'textarea')];
        for (const nama of [...SKEMA[jenis].map((k) => k.nama), KOLOM_JEBAKAN]) {
          assert.ok(isian.some((e) => e.includes(`name="${nama}"`)), `${jenis}: kolom ${nama}`);
        }
        assert.equal(isian.length, SKEMA[jenis].length + 1);
        assert.doesNotMatch(tag(html, 'fieldset')[0], /disabled/);
        const kirim = tag(html, 'button').filter((b) => b.includes('type="submit"'));
        assert.equal(kirim.length, 1, `${jenis}: tombol kirim`);
        assert.doesNotMatch(kirim[0], /\sdisabled/);
        assert.ok(tag(html, 'a').every((a) => !a.includes('wa.me')), `${jenis}: tidak ada ajakan WhatsApp`);
        const teks = teksDari(html);
        for (const t of [f.judul, f.teksKirim, 'Kolom bertanda * wajib diisi.', 'Baca Kebijakan Privasi.']) {
          assert.ok(teks.includes(t), `${jenis}: ${t}`);
        }
      }
    });

    it(`${nama}: tiap formulir punya tepat satu tautan Kebijakan Privasi, jaminan tetap ada`, async () => {
      const app = await muat(env);
      for (const jenis of Object.keys(JENIS)) {
        const { html, f } = await renderKartu(app, jenis);
        assert.equal(tag(html, 'a').filter((a) => a.includes('href="/privacy-policy"')).length, 1, `${jenis}: ${teksDari(html)}`);
        for (const j of f.jaminan) assert.ok(teksDari(html).includes(j.label), `${jenis}: jaminan ${j.label}`);
      }
    });

    it(`${nama}: teks halaman sama seperti sebelumnya`, async () => {
      const app = await muat(env);
      for (const halaman of Object.keys(HALAMAN)) {
        const teks = teksDari(await renderHalaman(app, halaman));
        for (const t of TEKS_AKTIF[halaman]) assert.ok(teks.includes(t), `${halaman}: tidak ada "${t}"`);
        for (const t of TEKS_NONAKTIF[halaman]) {
          // "Hubungi lewat WhatsApp" dkk. tidak boleh bocor ke keadaan aktif.
          if (TEKS_AKTIF[halaman].some((a) => a.includes(t))) continue;
          assert.ok(!teks.includes(t), `${halaman}: teks tidak aktif bocor "${t}"`);
        }
      }
    });
  }
});
