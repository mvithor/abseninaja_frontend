// Penjaga migrasi pemilih tanggal, jam, dan dropdown untuk lingkup B (tahap 2):
// src/apps/admin-sekolah/ppdb, src/apps/kepala-jurusan, src/views/apps/kepala-jurusan,
// src/views/apps/admin-kantin, dan src/apps/super-admin.
// Isi: (1) pemindai sumber yang memastikan tidak ada lagi pemilih lama, dengan kontrol positif;
// (2) berkas yang dimigrasi memakai komponen baku; (3) fungsi murni konversi, termasuk lintas zona
// waktu; (4) render server (pola pemilih.test.js) untuk tampilan dd/MM/yyyy dan HH:mm.
// Tidak ada port yang dibuka.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';
import dayjs from 'dayjs';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { id as localeId } from 'date-fns/locale/id';
import { LOCALE_TEKS_INDONESIA } from '../../../components/forms/pemilih/localeTeksIndonesia.js';
import {
  hmKeTanggal,
  jamKeHM,
  tanggalKeYMD,
  ymdKeTanggal,
} from '../../../components/forms/pemilih/formatPemilih.js';
import { FORMAT_JAM_DAYJS, FORMAT_TANGGAL_DAYJS } from './formatPemilihDayjs.js';
import { jamDariPemilih, tanggalDariPemilih } from '../../kepala-jurusan/pembekalan-pkl/nilaiPemilihJadwal.js';
import { nilaiUntukInduk } from '../../../components/forms/pemilih/useTanggalString.js';
import { bacaTanggalMitra } from '../../kepala-jurusan/mitra-industri/tanggalMitra.js';

const AKAR = fileURLToPath(new URL('../../../../', import.meta.url));
const DIREKTORI_LINGKUP = [
  'src/apps/admin-sekolah/ppdb',
  'src/apps/kepala-jurusan',
  'src/views/apps/kepala-jurusan',
  'src/views/apps/admin-kantin',
  'src/apps/super-admin',
];

// Pengecualian yang disengaja. Pembungkus Dayjs memang memuat DatePicker dan TimePicker MUI karena
// berkas PPDB harus tetap bernilai Dayjs (adapter Dayjs), sehingga PemilihTanggal bersama (Date) tidak dapat dipakai.
const PENGECUALIAN_PEMBUNGKUS = new Set(['src/apps/admin-sekolah/ppdb/pemilihDayjs.jsx']);

function kumpulkanSumber(direktori) {
  const hasil = [];
  for (const nama of readdirSync(join(AKAR, direktori))) {
    const relatif = `${direktori}/${nama}`;
    const penuh = join(AKAR, relatif);
    if (statSync(penuh).isDirectory()) hasil.push(...kumpulkanSumber(relatif));
    else if (/\.(jsx?|tsx?)$/.test(nama) && !/\.test\.[jt]sx?$/.test(nama)) hasil.push(relatif);
  }
  return hasil;
}
const SEMUA_SUMBER = DIREKTORI_LINGKUP.flatMap(kumpulkanSumber);
const baca = (relatif) => readFileSync(join(AKAR, relatif), 'utf8');

// Mengembalikan daftar pelanggaran pada satu sumber: bentuk pemilih dan dropdown lama.
export function temukanPemilihLama(sumber) {
  const temuan = [];
  const cek = (nama, pola) => pola.test(sumber) && temuan.push(nama);
  cek('type="date"', /type=["']date["']/);
  cek('type="time"', /type=["']time["']/);
  cek('type={date|time}', /type=\{\s*["'](?:date|time)["']\s*\}/);
  cek('DatePicker/TimePicker/DateTimePicker', /<(?:Desktop|Mobile|Static)?(?:Date|Time|DateTime)Picker\b/);
  cek('Select mentah', /<Select\b/);
  cek('NativeSelect', /<NativeSelect\b/);
  cek('<select> HTML', /<select\b/);
  cek('TextField select', /<(?:Custom)?TextField\b[^>]*\bselect\b(?!\w)/s);
  cek('LocalizationProvider lokal', /<LocalizationProvider\b/);
  cek('AdapterDateFns/AdapterDayjs lokal', /\bAdapter(?:DateFns|Dayjs)\b/);
  return temuan;
}

describe('pemindai pemilih lama (kontrol positif)', () => {
  const contoh = {
    'type="date"': '<TextField type="date" />',
    'type="time"': '<CustomOutlinedInput type="time" />',
    'DatePicker/TimePicker/DateTimePicker': '<DatePicker value={x} />',
    'Select mentah': '<Select value={x}><MenuItem /></Select>',
    '<select> HTML': '<select><option /></select>',
    'TextField select': '<TextField\n  select\n  label="Sesi"\n>',
    'LocalizationProvider lokal': '<LocalizationProvider dateAdapter={AdapterDateFns}>',
  };
  for (const [nama, sumber] of Object.entries(contoh)) {
    it(`menandai ${nama}`, () => {
      assert.ok(temukanPemilihLama(sumber).includes(nama), `tidak ditandai: ${sumber}`);
    });
  }
  it('TimePicker dan DateTimePicker ikut ditandai', () => {
    assert.ok(temukanPemilihLama('<TimePicker ampm={false} />').length > 0);
    assert.ok(temukanPemilihLama('<DateTimePicker />').length > 0);
  });
  it('tidak menandai bentuk baku', () => {
    const baku = `
      <PemilihTanggal id="a" value={x} onChange={f} />
      <PemilihJam id="b" value={y} onChange={g} />
      <CustomSelect id="c" value="" onChange={h}><MenuItem value="">Pilih</MenuItem></CustomSelect>
      <TablePagination SelectProps={{ native: true }} />
      <CustomTextField label="Nama" />
    `;
    assert.deepEqual(temukanPemilihLama(baku), []);
  });
});

describe('lingkup B tidak lagi memuat pemilih tanggal, jam, dan dropdown lama', () => {
  it('pemindai menemukan berkas lingkup', () => {
    assert.ok(SEMUA_SUMBER.length > 100, `hanya ${SEMUA_SUMBER.length} berkas`);
  });

  it('tidak ada pelanggaran di seluruh lingkup (kecuali pembungkus Dayjs)', () => {
    const pelanggaran = SEMUA_SUMBER.filter((f) => !PENGECUALIAN_PEMBUNGKUS.has(f))
      .map((f) => ({ f, temuan: temukanPemilihLama(baca(f)) }))
      .filter((x) => x.temuan.length > 0)
      .map((x) => `${x.f}: ${x.temuan.join(', ')}`);
    assert.deepEqual(pelanggaran, []);
  });

  it('tidak ada berkas yang memuat penyedia atau pemilih MUI langsung, termasuk pembungkus Dayjs', () => {
    const dengan = SEMUA_SUMBER.filter((f) => /<LocalizationProvider\b|<(?:Date|Time)Picker\b|@mui\/x-date-pickers/.test(baca(f)));
    assert.deepEqual(dengan, []);
    for (const f of PENGECUALIAN_PEMBUNGKUS) assert.match(baca(f), /forms\/pemilih\/PemilihTanggal/);
  });
});

describe('berkas yang dimigrasi memakai komponen baku', () => {
  const PPDB = [
    'ppdb-period/PpdbPeriodForm.jsx',
    'ppdb-period/PpdbPeriodEditForm.jsx',
    'ppdb-sesi-jadwal/PpdbSesiJadwalForm.jsx',
    'ppdb-sesi-jadwal/PpdbSesiJadwalEditForm.jsx',
    'ppdb-jadwal-tahapan/PpdbJadwalTahapanForm.jsx',
    'ppdb-jadwal-tahapan/PpdbJadwalTahapanEditForm.jsx',
    'ppdb-wave/PpdbWaveForm.jsx',
    'ppdb-wave/PpdbWaveEditForm.jsx',
    'ppdb-wave-track/PpdbWaveTrackForm.jsx',
    'ppdb-wave-track/PpdbWaveTrackEditForm.jsx',
  ].map((f) => `src/apps/admin-sekolah/ppdb/${f}`);

  for (const f of PPDB) {
    it(`${relative('src/apps/admin-sekolah/ppdb', f)}: pembungkus Dayjs, nilai tetap Dayjs, tanpa format lama`, () => {
      const s = baca(f);
      assert.match(s, /from "src\/apps\/admin-sekolah\/ppdb\/pemilihDayjs"/);
      assert.match(s, /<PenyediaTanggalDayjs>/);
      assert.match(s, /<PemilihTanggalDayjs\b/);
      assert.match(s, /<PemilihJamDayjs\b/);
      // Nilai pemilih tetap Dayjs, kini dibuat pembantu zona sekolah.
      assert.match(s, /= useWaktuPpdb\(\)/);
      assert.match(baca('src/apps/admin-sekolah/ppdb/waktuPpdb.js'), /from 'dayjs'/);
      assert.doesNotMatch(s, /DD MMM YYYY/);
      assert.doesNotMatch(s, /PICKER_TEXTFIELD_PROPS/);
    });
  }

  it('semua pemilih tanggal dan jam PPDB lewat pembungkus (jumlah pemakaian cocok dengan sebelum migrasi)', () => {
    const hitung = (re) => PPDB.reduce((n, f) => n + (baca(f).match(re) ?? []).length, 0);
    // Sebelum migrasi (HEAD): 26 DatePicker dan 26 TimePicker pada sepuluh berkas ini.
    assert.equal(hitung(/<PemilihTanggalDayjs\b/g), 26);
    assert.equal(hitung(/<PemilihJamDayjs\b/g), 26);
    assert.equal(hitung(/<PenyediaTanggalDayjs>/g), PPDB.length);
  });

  const DATE_FNS = [
    ['src/apps/kepala-jurusan/mitra-industri/Add/MitraIndustriForm.jsx', ['PemilihTanggal', 'CustomSelect']],
    ['src/apps/kepala-jurusan/mitra-industri/Edit/MitraIndustriEditForm.jsx', ['PemilihTanggal', 'CustomSelect', 'bacaTanggalMitra']],
    ['src/apps/kepala-jurusan/pembekalan-pkl/JadwalSesiForm.jsx', ['IsianTanggalString', 'PemilihJam', 'CustomSelect', 'CustomFormLabel']],
    ['src/apps/kepala-jurusan/pembekalan-pkl/PemateriSelect.jsx', ['CustomSelect']],
    ['src/apps/kepala-jurusan/penempatan-pkl/PenempatanPklPanel.jsx', ['CustomSelect']],
    ['src/apps/kepala-jurusan/skkni-unit/Edit/SkkniEditForm.jsx', ['CustomSelect']],
    ['src/views/apps/kepala-jurusan/pembekalan-pkl/PembekalanPKL.jsx', ['CustomSelect', 'CustomFormLabel']],
    ['src/views/apps/admin-kantin/TransaksiKantinPage.jsx', ['IsianTanggalString', 'CustomSelect']],
    ['src/apps/super-admin/pendaftaran-sekolah/Add/PendaftaranSekolahForm.jsx', ['CustomSelect']],
    ['src/apps/super-admin/pendaftaran-sekolah/Edit/PendaftaranEditForm.jsx', ['CustomSelect']],
  ];
  for (const [f, komponen] of DATE_FNS) {
    it(`${f.replace('src/', '')}: memakai ${komponen.join(', ')}`, () => {
      const s = baca(f);
      for (const k of komponen) assert.match(s, new RegExp(`\\b${k}\\b`), `${k} tidak dipakai`);
      assert.deepEqual(temukanPemilihLama(s), []);
    });
  }
});

describe('konversi nilai di tepi pemilih: state dan payload tetap string seperti semula', () => {
  // Salinan fungsi lama (formatDateToYYYYMMDD di MitraIndustriForm dan MitraIndustriEdit) sebagai acuan.
  const formatLama = (date) => {
    if (!date) return null;
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return null;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  it('Date lokal tengah malam -> YYYY-MM-DD identik dengan fungsi lama, sepanjang tahun kabisat dan biasa', () => {
    for (const tahun of [2024, 2025, 2100]) {
      for (let hari = 0; hari < 366; hari += 1) {
        const tanggal = new Date(tahun, 0, 1 + hari);
        if (tanggal.getFullYear() !== tahun) break;
        assert.equal(tanggalKeYMD(tanggal), formatLama(tanggal));
      }
    }
  });

  it('YYYY-MM-DD -> Date -> YYYY-MM-DD bulat balik, tidak bergeser sehari', () => {
    for (const teks of ['2025-01-01', '2025-02-28', '2024-02-29', '2025-12-31', '2026-03-05']) {
      const tanggal = ymdKeTanggal(teks);
      assert.equal(tanggal.getHours(), 0);
      assert.equal(tanggalKeYMD(tanggal), teks);
    }
  });

  it('bulat balik tanggal tidak bergeser di zona waktu lain (UTC-12 sampai UTC+14)', () => {
    const skrip = `
      import { tanggalKeYMD, ymdKeTanggal, jamKeHM, hmKeTanggal } from ${JSON.stringify(
        new URL('../../../components/forms/pemilih/formatPemilih.js', import.meta.url).href,
      )};
      const hasil = [];
      for (const t of ['2025-01-01', '2025-03-30', '2025-10-26', '2024-02-29', '2025-12-31']) hasil.push(tanggalKeYMD(ymdKeTanggal(t)) === t);
      for (const j of ['00:00', '08:05', '12:00', '23:59']) hasil.push(jamKeHM(hmKeTanggal(j)) === j);
      console.log(hasil.every(Boolean) ? 'ok' : 'gagal ' + JSON.stringify(hasil));
    `;
    for (const TZ of ['Asia/Jakarta', 'America/Los_Angeles', 'Pacific/Kiritimati', 'Etc/GMT+12', 'Europe/London']) {
      const keluaran = execFileSync(process.execPath, ['--input-type=module', '-e', skrip], {
        env: { ...process.env, TZ },
        encoding: 'utf8',
      }).trim();
      assert.equal(keluaran, 'ok', `zona ${TZ}: ${keluaran}`);
    }
  });

  it('bacaTanggalMitra: string API YYYY-MM-DD dibaca lokal; ISO dan Date tetap dibaca seperti semula', () => {
    assert.equal(tanggalKeYMD(bacaTanggalMitra('2025-03-05')), '2025-03-05');
    // ISO ber-offset dibaca seperti induknya (new Date), apa pun zona waktu mesin penguji
    assert.equal(
      tanggalKeYMD(bacaTanggalMitra('2025-03-05T00:00:00.000Z')),
      tanggalKeYMD(new Date('2025-03-05T00:00:00.000Z')),
    );
    const date = new Date(2025, 5, 7);
    assert.equal(bacaTanggalMitra(date), date);
    assert.equal(bacaTanggalMitra(null), null);
    assert.equal(bacaTanggalMitra(''), null);
    assert.equal(bacaTanggalMitra('bukan tanggal'), null);
    // Invalid Date dikembalikan apa adanya supaya galat MUI tampil (induk mengirimnya sebagai null)
    const tidakSah = new Date('x');
    assert.equal(bacaTanggalMitra(tidakSah), tidakSah);
  });

  it('tanggalDariPemilih dan jamDariPemilih: string seperti type="date" dan type="time" lama', () => {
    assert.equal(tanggalDariPemilih(new Date(2025, 2, 5)), '2025-03-05');
    assert.equal(jamDariPemilih(new Date(1970, 0, 1, 8, 5)), '08:05');
    assert.equal(jamDariPemilih(new Date(2025, 2, 5, 23, 59)), '23:59');
    // dikosongkan -> '' (sama seperti isian native yang dikosongkan)
    assert.equal(tanggalDariPemilih(null, '2025-03-05'), '');
    assert.equal(jamDariPemilih(null, '08:05'), '');
    // sedang mengetik sebagian (Date tidak sah) -> nilai lama bertahan, bukan ''
    assert.equal(tanggalDariPemilih(new Date('x'), '2025-03-05'), '2025-03-05');
    assert.equal(jamDariPemilih(new Date('x'), '08:05'), '08:05');
    assert.equal(tanggalDariPemilih(new Date('x')), '');
  });

  it('jam terbaca dari HH:mm, HH:mm:ss, dan HH.mm lalu ditulis kembali HH:mm', () => {
    assert.equal(jamKeHM(hmKeTanggal('08:05')), '08:05');
    assert.equal(jamKeHM(hmKeTanggal('08:05:30')), '08:05');
    assert.equal(jamKeHM(hmKeTanggal('8.05')), '08:05');
    assert.equal(hmKeTanggal(''), null);
    assert.equal(hmKeTanggal('24:00'), null);
  });

  it('filter riwayat transaksi kantin (IsianTanggalString): induk hanya menerima YYYY-MM-DD atau kosong', () => {
    // Filter TransaksiKantinPage dan TransaksiSekolahPage memakai IsianTanggalString -> useTanggalString -> nilaiUntukInduk.
    // (Helper lama nilaiPemilihKantin.js tidak dipakai UI lagi dan sudah dihapus; perilaku "pertahankan nilai lama saat
    // Invalid Date" tidak berlaku: pemilih menahan Invalid Date sendiri dan induk melihat '' sampai tanggalnya sah.)
    assert.equal(nilaiUntukInduk(new Date(2025, 0, 31)), '2025-01-31');
    assert.equal(nilaiUntukInduk(null), '');
    assert.equal(nilaiUntukInduk(undefined), '');
    assert.equal(nilaiUntukInduk(new Date('x')), '');
  });

  it('format Dayjs PPDB menghasilkan tampilan yang sama dengan format baku date-fns', () => {
    const d = dayjs(new Date(2025, 2, 5, 14, 5));
    assert.equal(FORMAT_TANGGAL_DAYJS, 'DD/MM/YYYY');
    assert.equal(FORMAT_JAM_DAYJS, 'HH:mm');
    assert.equal(d.format(FORMAT_TANGGAL_DAYJS), '05/03/2025');
    assert.equal(d.format(FORMAT_JAM_DAYJS), '14:05');
    // kontrol positif: token date-fns di Dayjs salah ('dd' adalah hari dalam pekan)
    assert.notEqual(d.format('dd/MM/yyyy'), '05/03/2025');
  });
});

const vite = await createServer({
  root: AKAR,
  configFile: false,
  envDir: false,
  cacheDir: join(tmpdir(), `vite-uji-pemilih-b-${process.pid}`),
  appType: 'custom',
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
  esbuild: { jsx: 'automatic' },
  ssr: { resolve: { externalConditions: ['node', 'module-sync'] } },
  resolve: { alias: { src: join(AKAR, 'src') } },
});
after(() => vite.close());

describe('tampilan (render server) di bawah penyedia yang sama dengan produksi', () => {

  const muat = async (jalur) => (await vite.ssrLoadModule(jalur)).default;
  const global = (anak) =>
    renderToString(
      createElement(
        LocalizationProvider,
        { dateAdapter: AdapterDateFns, adapterLocale: localeId, localeText: LOCALE_TEKS_INDONESIA },
        anak,
      ),
    );
  const atribut = (tag, nama) => tag.match(new RegExp(`(?:^|\\s)${nama}="([^"]*)"`))?.[1];
  const semuaInput = (html) => [...html.matchAll(/<input[^>]*>/g)].map((m) => m[0]);

  it('PPDB (Dayjs): tanggal "Rab, 5 Mar 2025", jam HH.mm 24 jam, bagian Indonesia, nilai Dayjs', async () => {
    const mod = await vite.ssrLoadModule('/src/apps/admin-sekolah/ppdb/pemilihDayjs.jsx');
    const { PenyediaTanggalDayjs, PemilihTanggalDayjs, PemilihJamDayjs } = mod;
    const nilai = dayjs(new Date(2025, 2, 5, 14, 5));
    const html = renderToString(
      createElement(PenyediaTanggalDayjs, null, [
        createElement(PemilihTanggalDayjs, { key: 't', value: nilai, onChange() {} }),
        createElement(PemilihJamDayjs, { key: 'j', value: nilai, onChange() {}, timeSteps: { minutes: 5 } }),
        createElement(PemilihTanggalDayjs, { key: 'k', value: null, onChange() {} }),
      ]),
    );
    const [tanggal, jam, kosong] = semuaInput(html);
    assert.equal(atribut(tanggal, 'value'), 'Rab, 5 Mar 2025');
    assert.equal(atribut(jam, 'value'), '14.05');
    assert.match(html, /aria-label="Pilih tanggal, tanggal terpilih 5 Mar 2025"/);
    assert.match(html, /aria-label="Pilih jam, jam terpilih 14\.05"/);
    assert.match(html, /aria-label="Pilih tanggal"/);
    assert.doesNotMatch(html, /Choose (date|time)/);
    assert.doesNotMatch(html, /MM\/DD\/YYYY|AM|PM/);
    assert.equal(atribut(kosong, 'placeholder'), 'Pilih tanggal');
    assert.match(html, /MuiFormControl-fullWidth/);
  });

  it('PPDB (Dayjs): minDate dan minTime bawaan MUI tetap menandai nilai tidak sah, nilai di atas batas tidak', async () => {
    const { PenyediaTanggalDayjs, PemilihTanggalDayjs, PemilihJamDayjs } = await vite.ssrLoadModule(
      '/src/apps/admin-sekolah/ppdb/pemilihDayjs.jsx',
    );
    const render = (anak) => renderToString(createElement(PenyediaTanggalDayjs, null, anak));
    const tanggalDiBawah = render(
      createElement(PemilihTanggalDayjs, {
        value: dayjs(new Date(2024, 0, 1)),
        minDate: dayjs(new Date(2025, 0, 1)),
        onChange() {},
      }),
    );
    assert.match(semuaInput(tanggalDiBawah)[0], /aria-invalid="true"/);
    const jamDiBawah = render(
      createElement(PemilihJamDayjs, {
        value: dayjs(new Date(2025, 0, 1, 7, 30)),
        minTime: dayjs(new Date(2025, 0, 1, 8, 0)),
        onChange() {},
      }),
    );
    assert.match(semuaInput(jamDiBawah)[0], /aria-invalid="true"/);
    const jamSesuai = render(
      createElement(PemilihJamDayjs, {
        value: dayjs(new Date(2025, 0, 1, 9, 30)),
        minTime: dayjs(new Date(2025, 0, 1, 8, 0)),
        onChange() {},
      }),
    );
    assert.match(semuaInput(jamSesuai)[0], /aria-invalid="false"/);
  });

  it('JadwalSesiForm: nilai string tampil "Kam, 5 Mar 2026" dan HH.mm, tanpa isian native', async () => {
    const JadwalSesiForm = await muat('/src/apps/kepala-jurusan/pembekalan-pkl/JadwalSesiForm.jsx');
    const html = global(
      createElement(JadwalSesiForm, {
        jadwal: { tanggal: '2026-03-05', jamMulai: '08:05', jamSelesai: '10:30' },
        sesi: 'Sesi 2',
        lokasi: 'Aula',
        onChange() {},
      }),
    );
    const nilai = semuaInput(html).map((t) => atribut(t, 'value'));
    assert.ok(nilai.includes('Kam, 5 Mar 2026'), nilai.join('|'));
    assert.ok(nilai.includes('08.05'), nilai.join('|'));
    assert.ok(nilai.includes('10.30'), nilai.join('|'));
    assert.doesNotMatch(html, /type="date"|type="time"/);
    assert.match(html, />Sesi 2</);
    assert.match(html, />Jam Mulai</);
  });

  it('JadwalSesiForm: jadwal kosong tidak error dan sesi kosong menampilkan placeholder', async () => {
    const JadwalSesiForm = await muat('/src/apps/kepala-jurusan/pembekalan-pkl/JadwalSesiForm.jsx');
    const html = global(createElement(JadwalSesiForm, { jadwal: null, sesi: '', lokasi: '', onChange() {} }));
    assert.match(html, /Pilih sesi/);
    assert.doesNotMatch(html, /type="date"|type="time"/);
  });

  it('MitraIndustriEditForm: tanggal API YYYY-MM-DD tampil "Kam, 5 Mar 2026" dan dropdown berupa CustomSelect', async () => {
    const Form = await muat('/src/apps/kepala-jurusan/mitra-industri/Edit/MitraIndustriEditForm.jsx');
    const html = global(
      createElement(Form, {
        mitraIndustriData: {
          tanggal_mulai_kemitraan: '2026-03-05',
          kemauan_membimbing_teknis: true,
          status_aktif: false,
        },
        handleChange() {},
        handleDateChange() {},
        selectedSkkni: [],
        onSkkniChange() {},
        skkniOptions: [],
        isSkkniLoading: false,
        handleSubmit() {},
        handleCancel() {},
        isLoading: false,
      }),
    );
    assert.ok(semuaInput(html).some((t) => atribut(t, 'value') === 'Kam, 5 Mar 2026'));
    assert.match(html, />Ya</);
    assert.match(html, />Nonaktif</);
    assert.match(html, /id="tanggal_mulai_kemitraan"/);
  });

  it('SkkniEditForm dan PemateriSelect: dropdown tampil dengan nilai terpilih', async () => {
    const Skkni = await muat('/src/apps/kepala-jurusan/skkni-unit/Edit/SkkniEditForm.jsx');
    const html = global(
      createElement(Skkni, {
        skkniUnitData: { kode_unit: 'X', judul_unit: 'Y', kategori: 'kompetensi_inti', is_aktif: true },
        handleChange() {},
        handleSubmit() {},
        handleCancel() {},
        isLoading: false,
      }),
    );
    assert.match(html, />Aktif</);
    const Pemateri = await muat('/src/apps/kepala-jurusan/pembekalan-pkl/PemateriSelect.jsx');
    const html2 = global(
      createElement(Pemateri, {
        pemateriId: 'g1',
        options: [{ id: 'g1', nama: 'Bu Sari', bidang: 'TKJ' }],
        onChange() {},
      }),
    );
    assert.match(html2, /Bu Sari/);
    const html3 = global(createElement(Pemateri, { pemateriId: '', options: [], onChange() {} }));
    assert.match(html3, /Pilih pemateri/);
  });
});
