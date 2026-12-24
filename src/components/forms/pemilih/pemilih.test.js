// Komponen bersama dirender dengan Vite SSR + react-dom/server (pola formulirKeadaan.test.js),
// di bawah penyedia lokalisasi yang sama dengan PenyediaPemilih (dipasang FullLayout). Tidak ada port yang dibuka.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { id as localeId } from 'date-fns/locale/id';
import { LOCALE_TEKS_INDONESIA } from './localeTeksIndonesia.js';

const AKAR = fileURLToPath(new URL('../../../../', import.meta.url));
const vite = await createServer({
  root: AKAR,
  configFile: false,
  envDir: false,
  cacheDir: join(tmpdir(), `vite-uji-pemilih-${process.pid}`),
  appType: 'custom',
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
  esbuild: { jsx: 'automatic' },
  ssr: { resolve: { externalConditions: ['node', 'module-sync'] } },
  resolve: { alias: { src: join(AKAR, 'src') } },
});
after(() => vite.close());

const { default: PemilihTanggal } = await vite.ssrLoadModule('/src/components/forms/pemilih/PemilihTanggal.jsx');
const { default: PemilihJam } = await vite.ssrLoadModule('/src/components/forms/pemilih/PemilihJam.jsx');

const dalamPenyedia = (anak, { indonesia = true } = {}) =>
  renderToString(
    createElement(
      LocalizationProvider,
      indonesia
        ? { dateAdapter: AdapterDateFns, adapterLocale: localeId, localeText: LOCALE_TEKS_INDONESIA }
        : { dateAdapter: AdapterDateFns },
      anak,
    ),
  );
const atribut = (html, nama) => [...html.matchAll(new RegExp(`(?:^|\\s)${nama}="([^"]*)"`, 'g'))].map((m) => m[1]);
const inputTag = (html) => html.match(/<input[^>]*>/)?.[0] ?? '';
const nilaiInput = (html) => atribut(inputTag(html), 'value')[0];

describe('PemilihTanggal', () => {
  const tanggal = new Date(2025, 2, 5);

  it('menampilkan hari dan tanggal Indonesia, bukan MM/DD/YYYY bawaan', () => {
    const html = dalamPenyedia(createElement(PemilihTanggal, { value: tanggal, onChange() {} }));
    assert.equal(nilaiInput(html), 'Rab, 5 Mar 2025');
  });

  it('format tetap walau penyedia tidak berlokal Indonesia (penyedia bersarang lama)', () => {
    const html = dalamPenyedia(createElement(PemilihTanggal, { value: tanggal, onChange() {} }), { indonesia: false });
    assert.equal(nilaiInput(html), 'Rab, 5 Mar 2025');
  });

  it('kontrol positif: DatePicker mentah tanpa format baku menampilkan MM/DD/YYYY', () => {
    const html = dalamPenyedia(
      createElement(DatePicker, { value: tanggal, enableAccessibleFieldDOMStructure: false }),
      { indonesia: false },
    );
    assert.equal(nilaiInput(html), '03/05/2025');
  });

  it('kosong: placeholder dan tombol buka kalender berbahasa Indonesia', () => {
    const html = dalamPenyedia(createElement(PemilihTanggal, { value: null, onChange() {} }));
    assert.deepEqual(atribut(inputTag(html), 'placeholder'), ['Pilih tanggal']);
    assert.match(html, /aria-label="Pilih tanggal"/);
    assert.doesNotMatch(html, /Choose date|DD\/MM|MM\/DD/);
  });

  it('tanpa penyedia lokalisasi sama sekali teksnya tetap Indonesia, isian tidak bisa diketik', () => {
    const html = renderToString(createElement(PemilihTanggal, { value: null, onChange() {} }));
    assert.match(html, /aria-label="Pilih tanggal"/);
    assert.deepEqual(atribut(inputTag(html), 'placeholder'), ['Pilih tanggal']);
    assert.match(inputTag(html), /inputMode="none"/);
    assert.match(inputTag(html), /aria-haspopup="dialog"/);
    assert.doesNotMatch(html, /Choose date|DD\/MM|MM\/DD/);
  });

  it('readOnly meneruskan atribut readonly, tanpa readOnly isian tetap bisa divalidasi peramban', () => {
    const baca = dalamPenyedia(createElement(PemilihTanggal, { value: tanggal, onChange() {}, readOnly: true }));
    assert.match(inputTag(baca), /readOnly=""/);
    const biasa = dalamPenyedia(createElement(PemilihTanggal, { value: null, onChange() {}, required: true }));
    assert.doesNotMatch(inputTag(biasa), /readOnly/);
  });

  it('selebar kolom, ukuran medium, error, helperText, disabled, required, id dan name', () => {
    const html = dalamPenyedia(
      createElement(PemilihTanggal, {
        value: tanggal,
        onChange() {},
        error: true,
        helperText: 'Tanggal wajib diisi',
        disabled: true,
        required: true,
        id: 'tanggal_pencapaian',
        name: 'tanggal_pencapaian',
      }),
    );
    const tag = inputTag(html);
    assert.match(html, /MuiFormControl-fullWidth/);
    assert.match(html, /Tanggal wajib diisi/);
    assert.match(html, /class="[^"]*MuiFormHelperText-root[^"]*Mui-error/);
    assert.match(tag, /aria-invalid="true"/);
    assert.match(tag, /disabled=""/);
    assert.match(tag, /required=""/);
    assert.deepEqual(atribut(tag, 'id'), ['tanggal_pencapaian']);
    assert.deepEqual(atribut(tag, 'name'), ['tanggal_pencapaian']);
    assert.doesNotMatch(html, /MuiInputBase-sizeSmall/);
  });

  it('slotProps tambahan digabung dengan bawaan, bukan menggantikan', () => {
    const html = dalamPenyedia(
      createElement(PemilihTanggal, {
        value: null,
        onChange() {},
        slotProps: { textField: { placeholder: 'Pilih tanggal lahir' } },
      }),
    );
    assert.match(html, /MuiFormControl-fullWidth/);
    assert.deepEqual(atribut(inputTag(html), 'placeholder'), ['Pilih tanggal lahir']);
  });

  it('tanpa error: tidak ditandai tidak sah', () => {
    const html = dalamPenyedia(createElement(PemilihTanggal, { value: tanggal, onChange() {}, helperText: 'Petunjuk' }));
    assert.match(inputTag(html), /aria-invalid="false"/);
    assert.doesNotMatch(html, /class="[^"]*MuiFormHelperText-root[^"]*Mui-error/);
  });

  describe('validasi bawaan MUI tetap tampil bila error tidak diberikan atau false', () => {
    const galat = (html) => {
      assert.match(inputTag(html), /aria-invalid="true"/);
      assert.match(html, /class="[^"]*MuiOutlinedInput-root[^"]*Mui-error/);
    };
    const sah = (html) => {
      assert.match(inputTag(html), /aria-invalid="false"/);
      assert.doesNotMatch(html, /class="[^"]*MuiOutlinedInput-root[^"]*Mui-error/);
    };
    const render = (props) => dalamPenyedia(createElement(PemilihTanggal, { onChange() {}, ...props }));

    it('nilai kurang dari minDate, tanpa prop error', () => {
      galat(render({ value: new Date(2024, 0, 1), minDate: new Date(2025, 0, 1) }));
    });

    it('nilai lebih dari maxDate, tanpa prop error', () => {
      galat(render({ value: new Date(2026, 0, 1), maxDate: new Date(2025, 0, 1) }));
    });

    it('Invalid Date, tanpa prop error', () => {
      galat(render({ value: new Date('invalid') }));
    });

    it('error={false} tetap membiarkan validasi MUI tampil (pola error={Boolean(errors.x)})', () => {
      galat(render({ value: new Date(2024, 0, 1), minDate: new Date(2025, 0, 1), error: false }));
    });

    it('error={true} memaksa galat walau nilai sah', () => {
      galat(render({ value: new Date(2025, 2, 5), error: true }));
    });

    it('error={false} dengan nilai sah tidak galat', () => {
      sah(render({ value: new Date(2025, 2, 5), minDate: new Date(2025, 0, 1), maxDate: new Date(2025, 11, 31), error: false }));
    });

    it('kontrol positif: error={false} yang diteruskan ke textField meredam validasi MUI', () => {
      const html = dalamPenyedia(
        createElement(DatePicker, {
          value: new Date(2024, 0, 1),
          minDate: new Date(2025, 0, 1),
          enableAccessibleFieldDOMStructure: false,
          slotProps: { textField: { error: false } },
        }),
      );
      sah(html);
    });

    it('slotProps pemakai tetap bisa membungkam validasi MUI dengan error: false', () => {
      sah(render({ value: new Date(2024, 0, 1), minDate: new Date(2025, 0, 1), slotProps: { textField: { error: false } } }));
    });
  });

  it('fullWidth dapat dimatikan', () => {
    const html = dalamPenyedia(createElement(PemilihTanggal, { value: null, onChange() {}, fullWidth: false }));
    assert.doesNotMatch(html, /MuiFormControl-fullWidth/);
  });

  it('format tidak dapat ditimpa lewat props lain', () => {
    const html = dalamPenyedia(createElement(PemilihTanggal, { value: tanggal, onChange() {}, format: 'MM/dd/yyyy' }));
    assert.equal(nilaiInput(html), 'Rab, 5 Mar 2025');
  });
});

describe('PemilihJam', () => {
  // Roda jam hanya tampil di peramban (tidak ada pada render server pemilih), jadi panelnya dirender langsung.
  it('roda 24 jam: jam 00 sampai 23 dan menit 00 sampai 59 berurutan, tanpa AM/PM, tanpa pemilih MUI', async () => {
    const { default: PanelJam } = await vite.ssrLoadModule('/src/components/forms/pemilih/PanelJam.jsx');
    const html = renderToString(
      createElement(PanelJam, { nilai: { jam: 15, menit: 30 }, keterangan: () => 'Jam', onUbah() {}, onPakai() {} }),
    );
    const dua = (n) => String(n).padStart(2, '0');
    const label = [...html.matchAll(/aria-label="(Jam|Menit) (\d\d)"/g)].map((m) => `${m[1]} ${m[2]}`);
    assert.deepEqual(label, [
      ...Array.from({ length: 24 }, (_, i) => `Jam ${dua(i)}`),
      ...Array.from({ length: 60 }, (_, i) => `Menit ${dua(i)}`),
    ]);
    assert.doesNotMatch(html, /\b(AM|PM)\b/);
    assert.equal([...html.matchAll(/aria-checked="true"/g)].length, 2);
    assert.match(html, />Pakai</);
    const { readFile } = await import('node:fs/promises');
    const sumber = await readFile(new URL('./PemilihJam.jsx', import.meta.url), 'utf8');
    assert.doesNotMatch(sumber, /x-date-pickers/);
  });

  const jam = new Date(1970, 0, 1, 15, 30);

  it('24 jam HH.mm tanpa AM/PM', () => {
    const html = dalamPenyedia(createElement(PemilihJam, { value: jam, onChange() {} }));
    assert.equal(nilaiInput(html), '15.30');
    assert.doesNotMatch(html, /\b(AM|PM)\b/i);
  });

  it('kontrol positif: TimePicker tanpa ampm={false} memakai 12 jam', async () => {
    const { TimePicker } = await import('@mui/x-date-pickers');
    const html = dalamPenyedia(createElement(TimePicker, { value: jam, enableAccessibleFieldDOMStructure: false }), { indonesia: false });
    assert.equal(nilaiInput(html), '03:30 PM');
  });

  it('kosong: placeholder dan tombol buka berbahasa Indonesia', () => {
    const html = dalamPenyedia(createElement(PemilihJam, { value: null, onChange() {} }));
    assert.deepEqual(atribut(inputTag(html), 'placeholder'), ['Pilih jam']);
    assert.match(html, /aria-label="Pilih jam"/);
  });

  it('selebar kolom, error, helperText, disabled, required', () => {
    const html = dalamPenyedia(
      createElement(PemilihJam, {
        value: null,
        onChange() {},
        error: true,
        helperText: 'Jam wajib diisi',
        disabled: true,
        required: true,
        id: 'jam_mulai',
        name: 'jam_mulai',
      }),
    );
    const tag = inputTag(html);
    assert.match(html, /MuiFormControl-fullWidth/);
    assert.match(html, /Jam wajib diisi/);
    assert.match(html, /class="[^"]*MuiFormHelperText-root[^"]*Mui-error/);
    assert.match(tag, /aria-invalid="true"/);
    assert.match(tag, /disabled=""/);
    assert.match(tag, /required=""/);
    assert.deepEqual(atribut(tag, 'id'), ['jam_mulai']);
  });
  describe('validasi bawaan MUI tetap tampil bila error tidak diberikan atau false', () => {
    const galat = (html) => {
      assert.match(inputTag(html), /aria-invalid="true"/);
      assert.match(html, /class="[^"]*MuiOutlinedInput-root[^"]*Mui-error/);
    };
    const render = (props) => dalamPenyedia(createElement(PemilihJam, { onChange() {}, ...props }));
    const jamDelapan = new Date(1970, 0, 1, 8, 0);

    it('nilai kurang dari minTime, tanpa prop error', () => {
      galat(render({ value: new Date(1970, 0, 1, 6, 0), minTime: jamDelapan }));
    });

    it('error={false} tetap membiarkan validasi MUI tampil', () => {
      galat(render({ value: new Date(1970, 0, 1, 6, 0), minTime: jamDelapan, error: false }));
    });

    it('error={true} memaksa galat walau nilai sah', () => {
      galat(render({ value: new Date(1970, 0, 1, 9, 0), error: true }));
    });

    it('error={false} dengan nilai sah tidak galat', () => {
      const html = render({ value: new Date(1970, 0, 1, 9, 0), minTime: jamDelapan, error: false });
      assert.match(inputTag(html), /aria-invalid="false"/);
      assert.doesNotMatch(html, /class="[^"]*MuiOutlinedInput-root[^"]*Mui-error/);
    });
  });
});
