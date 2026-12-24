// Perbaikan sesudah tinjauan lingkup B: (1) bacaTanggalMitra lintas zona waktu dan Invalid Date,
// (2) isian tanggal dan jam tidak sah di JadwalSesiForm dan TransaksiKantinPage, (3) disabled pada
// pemilih Dayjs PpdbSesiJadwalEditForm, (4) kelengkapan prop pembungkus pemilihDayjs.
// Tidak ada port yang dibuka.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';
import dayjs from 'dayjs';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { id as localeId } from 'date-fns/locale/id';
import { LOCALE_TEKS_INDONESIA } from '../../../components/forms/pemilih/localeTeksIndonesia.js';
import { jadwalBerubah } from '../../kepala-jurusan/pembekalan-pkl/nilaiPemilihJadwal.js';
import { selaraskanTanggal } from '../../../components/forms/pemilih/useTanggalString.js';

const AKAR = fileURLToPath(new URL('../../../../', import.meta.url));
const baca = (relatif) => readFileSync(join(AKAR, relatif), 'utf8');
const KELAS_GALAT = /class="[^"]*\bMui-error\b/;

const vite = await createServer({
  root: AKAR,
  configFile: false,
  envDir: false,
  cacheDir: join(tmpdir(), `vite-uji-perbaikan-b-${process.pid}`),
  appType: 'custom',
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
  esbuild: { jsx: 'automatic' },
  ssr: { resolve: { externalConditions: ['node', 'module-sync'] } },
  resolve: { alias: { src: join(AKAR, 'src') } },
});
after(() => vite.close());

const bungkus = (anak) =>
  createElement(
    LocalizationProvider,
    { dateAdapter: AdapterDateFns, adapterLocale: localeId, localeText: LOCALE_TEKS_INDONESIA },
    anak,
  );

describe('Temuan 1: bacaTanggalMitra lintas zona waktu', () => {
  const URL_TANGGAL_MITRA = new URL('../../kepala-jurusan/mitra-industri/tanggalMitra.js', import.meta.url).href;
  const URL_FORMAT = new URL('../../../components/forms/pemilih/formatPemilih.js', import.meta.url).href;
  const skrip = `
    import { bacaTanggalMitra } from ${JSON.stringify(URL_TANGGAL_MITRA)};
    import { tanggalKeYMD } from ${JSON.stringify(URL_FORMAT)};
    const tidakSah = new Date('x');
    const hasil = {
      isoUtc1700: tanggalKeYMD(bacaTanggalMitra('2025-03-04T17:00:00.000Z')),
      isoUtc0000: tanggalKeYMD(bacaTanggalMitra('2025-03-05T00:00:00.000Z')),
      ymdMurni: tanggalKeYMD(bacaTanggalMitra('2025-03-05')),
      ymdSpasi: tanggalKeYMD(bacaTanggalMitra(' 2025-03-05 ')),
      ymdMustahil: bacaTanggalMitra('2025-02-31'),
      invalidDate: bacaTanggalMitra(tidakSah) === tidakSah,
      kosong: bacaTanggalMitra(''),
      nol: bacaTanggalMitra(null),
      bukanTanggal: bacaTanggalMitra('bukan tanggal'),
      // yang dipakai induk (formatDateToYYYYMMDD): new Date(nilai) lalu komponen lokal
      indukIsoUtc1700: tanggalKeYMD(new Date('2025-03-04T17:00:00.000Z')),
    };
    console.log(JSON.stringify(hasil));
  `;
  const jalankan = (TZ) =>
    JSON.parse(
      execFileSync(process.execPath, ['--input-type=module', '-e', skrip], {
        env: { ...process.env, TZ },
        encoding: 'utf8',
      }).trim(),
    );

  it('Asia/Jakarta: ISO UTC 17:00 menjadi 05 Maret (sama dengan induk), YYYY-MM-DD murni tidak bergeser', () => {
    const h = jalankan('Asia/Jakarta');
    assert.equal(h.isoUtc1700, '2025-03-05');
    assert.equal(h.isoUtc1700, h.indukIsoUtc1700);
    assert.equal(h.isoUtc0000, '2025-03-05');
    assert.equal(h.ymdMurni, '2025-03-05');
    assert.equal(h.ymdSpasi, '2025-03-05');
  });

  it('America/Los_Angeles dan Pacific/Kiritimati: ISO selalu sama dengan induk, YYYY-MM-DD murni tidak bergeser', () => {
    for (const TZ of ['America/Los_Angeles', 'Pacific/Kiritimati', 'Etc/GMT+12']) {
      const h = jalankan(TZ);
      assert.equal(h.isoUtc1700, h.indukIsoUtc1700, TZ);
      assert.equal(h.ymdMurni, '2025-03-05', TZ);
    }
  });

  it('Invalid Date dikembalikan apa adanya; kosong, null, tanggal mustahil, dan teks bebas menjadi null', () => {
    const h = jalankan('Asia/Jakarta');
    assert.equal(h.invalidDate, true);
    assert.equal(h.kosong, null);
    assert.equal(h.nol, null);
    assert.equal(h.ymdMustahil, null);
    assert.equal(h.bukanTanggal, null);
  });

  it('SSR: MitraIndustriEditForm dengan Invalid Date di state menampilkan Mui-error, nilai kosong tidak', async () => {
    const { default: Form } = await vite.ssrLoadModule('/src/apps/kepala-jurusan/mitra-industri/Edit/MitraIndustriEditForm.jsx');
    const props = (tanggal) => ({
      mitraIndustriData: { tanggal_mulai_kemitraan: tanggal, kemauan_membimbing_teknis: true, status_aktif: true },
      handleChange() {},
      handleDateChange() {},
      selectedSkkni: [],
      onSkkniChange() {},
      skkniOptions: [],
      isSkkniLoading: false,
      handleSubmit() {},
      handleCancel() {},
      isLoading: false,
    });
    const ambilKolom = (html) => html.match(/<input[^>]*id="tanggal_mulai_kemitraan"[^>]*>/)[0];
    const tidakSah = renderToString(bungkus(createElement(Form, props(new Date('x')))));
    const kosong = renderToString(bungkus(createElement(Form, props(null))));
    assert.match(ambilKolom(tidakSah), /aria-invalid="true"/);
    assert.match(tidakSah, KELAS_GALAT);
    assert.match(ambilKolom(kosong), /aria-invalid="false"/);
    // kontrol positif: ISO UTC 17:00 di Asia/Jakarta tampil "Rab, 5 Mar 2025" lewat jalur render yang sama
    // dibuktikan oleh uji zona di atas; di sini tanggal sah tidak menandai galat
    const sah = renderToString(bungkus(createElement(Form, props('2025-03-05'))));
    assert.match(ambilKolom(sah), /value="Rab, 5 Mar 2025"/);
    assert.match(ambilKolom(sah), /aria-invalid="false"/);
  });
});

describe('Temuan 2: tanggal dan jam tidak sah tidak mereset atau membungkam galat', () => {
  it('jadwalBerubah: null bila string tidak berubah (tanpa onChange), objek baru bila berubah', () => {
    const j = { tanggal: '2026-03-05', jamMulai: '08:05' };
    assert.equal(jadwalBerubah(j, 'tanggal', '2026-03-05'), null);
    assert.equal(jadwalBerubah(j, 'jamMulai', '08:05'), null);
    assert.equal(jadwalBerubah({}, 'jamSelesai', ''), null);
    assert.equal(jadwalBerubah(undefined, 'tanggal', ''), null);
    assert.deepEqual(jadwalBerubah(j, 'tanggal', '2026-03-06'), { tanggal: '2026-03-06', jamMulai: '08:05' });
    assert.deepEqual(jadwalBerubah(j, 'jamMulai', ''), { tanggal: '2026-03-05', jamMulai: '' });
    assert.equal(j.tanggal, '2026-03-05');
  });

  it('tanggal mustahil diketik: induk memegang string kosong, pemilih tetap memegang Invalid Date sesudah render ulang induk', () => {
    const tidakSah = new Date('x');
    // induk menerima '' lalu merender ulang berkali-kali dengan string yang sama
    for (let i = 0; i < 3; i += 1) {
      const hasil = selaraskanTanggal(tidakSah, '');
      assert.equal(hasil.selaras, true);
      assert.equal(hasil.tanggal, tidakSah);
    }
  });

  it('SSR: pemilih jam dengan Invalid Date menampilkan Mui-error, nilai sah dan kosong tidak', async () => {
    const { default: PemilihJam } = await vite.ssrLoadModule('/src/components/forms/pemilih/PemilihJam.jsx');
    const html = (value) => renderToString(bungkus(createElement(PemilihJam, { value, onChange() {} })));
    assert.match(html(new Date('x')), KELAS_GALAT);
    assert.doesNotMatch(html(new Date(1970, 0, 1, 8, 5)), KELAS_GALAT);
    assert.doesNotMatch(html(null), KELAS_GALAT);
  });

  it('SSR: JadwalSesiForm dan IsianTanggalString menampilkan nilai string dan tidak menandai galat', async () => {
    const { default: Form } = await vite.ssrLoadModule('/src/apps/kepala-jurusan/pembekalan-pkl/JadwalSesiForm.jsx');
    const html = renderToString(
      bungkus(
        createElement(Form, {
          jadwal: { tanggal: '2026-03-05', jamMulai: '08:05', jamSelesai: '10:30' },
          sesi: 'Sesi 1',
          lokasi: '',
          onChange() {},
        }),
      ),
    );
    assert.match(html, /value="Kam, 5 Mar 2026"/);
    assert.match(html, /value="08\.05"/);
    assert.match(html, /value="10\.30"/);
    assert.doesNotMatch(html, KELAS_GALAT);
  });

  it('JadwalSesiForm: tanggal lewat IsianTanggalString, Date jam di-memo, setJadwal lewat jadwalBerubah', () => {
    const isi = baca('src/apps/kepala-jurusan/pembekalan-pkl/JadwalSesiForm.jsx');
    assert.match(isi, /<IsianTanggalString\b/);
    assert.doesNotMatch(isi, /<PemilihTanggal\b|ymdKeTanggal|tanggalDariPemilih/);
    assert.equal(isi.match(/useMemo\(\(\) => hmKeTanggal\(/g)?.length, 2);
    assert.match(isi, /jadwalBerubah\(j, field, value\)/);
    assert.doesNotMatch(isi, /value=\{hmKeTanggal\(/);
    // hook tanpa syarat: useMemo dipanggil sebelum return pertama
    assert.ok(isi.indexOf('useMemo(') < isi.indexOf('return ('));
  });

  it('TransaksiKantinPage: dua filter lewat IsianTanggalString dengan key reset, tanpa konversi langsung', () => {
    const isi = baca('src/views/apps/admin-kantin/TransaksiKantinPage.jsx');
    assert.equal(isi.match(/<IsianTanggalString\b/g)?.length, 2);
    assert.doesNotMatch(isi, /<PemilihTanggal\b|ymdKeTanggal|tanggalFilterDariPemilih/);
    assert.match(isi, /key=\{`dari-\$\{kunciTanggal\}`\}/);
    assert.match(isi, /key=\{`sampai-\$\{kunciTanggal\}`\}/);
    assert.match(isi, /setKunciTanggal\(\(n\) => n \+ 1\)/);
  });

  it('komentar nilaiPemilih*.js sesuai perilaku: Backspace mengirim null, tanggal mustahil mengirim Invalid Date', () => {
    // nilaiPemilihKantin.js dihapus: hanya dirujuk uji, UI memakai IsianTanggalString.
    for (const jalur of ['src/apps/kepala-jurusan/pembekalan-pkl/nilaiPemilihJadwal.js']) {
      const isi = baca(jalur);
      assert.match(isi, /Backspace/, jalur);
      assert.match(isi, /Invalid Date/, jalur);
      assert.doesNotMatch(isi, /pengguna sedang\s+mengetik sebagian/, jalur);
    }
  });
});

describe('Temuan 3: disabled pada pemilih Dayjs PpdbSesiJadwalEditForm', () => {
  it('semua 10 pemilih memakai prop disabled={disableAll}, tidak ada lagi disabled di slotProps.textField', () => {
    const isi = baca('src/apps/admin-sekolah/ppdb/ppdb-sesi-jadwal/PpdbSesiJadwalEditForm.jsx');
    const buka = isi.match(/<Pemilih(?:Tanggal|Jam)Dayjs\s+disabled=\{disableAll\}/g) ?? [];
    assert.equal(buka.length, 10);
    assert.equal(isi.match(/<Pemilih(?:Tanggal|Jam)Dayjs\b/g)?.length, 10);
    assert.doesNotMatch(isi, /disabled:\s*disableAll/);
  });

  it('SSR: prop disabled menonaktifkan tombol pembuka kalender dan jam; hanya di slotProps tidak (kontrol positif)', async () => {
    const { PenyediaTanggalDayjs, PemilihTanggalDayjs, PemilihJamDayjs } = await vite.ssrLoadModule(
      '/src/apps/admin-sekolah/ppdb/pemilihDayjs.jsx',
    );
    const nilai = dayjs(new Date(2025, 2, 5, 14, 5));
    const render = (anak) => renderToString(createElement(PenyediaTanggalDayjs, null, anak));
    const tombol = (html) => [...html.matchAll(/<button[^>]*>/g)].map((m) => m[0]);
    const tanggal = render(createElement(PemilihTanggalDayjs, { value: nilai, disabled: true, onChange() {} }));
    const jam = render(createElement(PemilihJamDayjs, { value: nilai, disabled: true, onChange() {} }));
    assert.ok(tombol(tanggal).length > 0 && tombol(tanggal).every((t) => /\sdisabled(=|\s|>)/.test(t)), tombol(tanggal).join());
    assert.ok(tombol(jam).length > 0 && tombol(jam).every((t) => /\sdisabled(=|\s|>)/.test(t)), tombol(jam).join());
    const hanyaSlot = render(
      createElement(PemilihTanggalDayjs, {
        value: nilai,
        onChange() {},
        slotProps: { textField: { disabled: true } },
      }),
    );
    assert.ok(tombol(hanyaSlot).some((t) => !/\sdisabled(=|\s|>)/.test(t)), 'kontrol positif: pola lama membiarkan tombol aktif');
  });
});

describe('Temuan 4: pembungkus pemilihDayjs menormalkan value dan error', () => {
  it('value undefined dibaca sebagai null (kolom kosong, tanpa peringatan kontrol), error=false tidak menandai galat', async () => {
    const { PenyediaTanggalDayjs, PemilihTanggalDayjs, PemilihJamDayjs } = await vite.ssrLoadModule(
      '/src/apps/admin-sekolah/ppdb/pemilihDayjs.jsx',
    );
    const render = (anak) => renderToString(createElement(PenyediaTanggalDayjs, null, anak));
    const peringatan = [];
    const asli = console.error;
    console.error = (...argumen) => peringatan.push(argumen.join(' '));
    let tanggal;
    let jam;
    try {
      tanggal = render(createElement(PemilihTanggalDayjs, { value: undefined, error: false, onChange() {} }));
      jam = render(createElement(PemilihJamDayjs, { onChange() {} }));
    } finally {
      console.error = asli;
    }
    assert.match(tanggal, /placeholder="Pilih tanggal"/);
    assert.doesNotMatch(tanggal, KELAS_GALAT);
    assert.doesNotMatch(jam, KELAS_GALAT);
    assert.deepEqual(peringatan.filter((p) => /uncontrolled|controlled/i.test(p)), []);
  });

  it('error=true diteruskan ke isian dan menandai galat', async () => {
    const { PenyediaTanggalDayjs, PemilihTanggalDayjs, PemilihJamDayjs } = await vite.ssrLoadModule(
      '/src/apps/admin-sekolah/ppdb/pemilihDayjs.jsx',
    );
    const render = (anak) => renderToString(createElement(PenyediaTanggalDayjs, null, anak));
    assert.match(render(createElement(PemilihTanggalDayjs, { value: null, error: true, onChange() {} })), KELAS_GALAT);
    assert.match(render(createElement(PemilihJamDayjs, { value: null, error: true, onChange() {} })), KELAS_GALAT);
  });

  it('sumber: nilai ?? null dan error || undefined ada di kedua pembungkus', () => {
    const isi = baca('src/apps/admin-sekolah/ppdb/pemilihDayjs.jsx');
    assert.equal(isi.match(/value=\{nilai \?\? null\}/g)?.length, 2);
    assert.match(isi, /error: error \|\| undefined/);
  });
});
