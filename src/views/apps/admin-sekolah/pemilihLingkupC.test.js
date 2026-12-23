// Migrasi pemilih tanggal, jam, dan dropdown tahap 2, lingkup C: waka-kurikulum, guru-bk, views guru-bk,
// views admin-sekolah, dan dashboards-admin-sekolah. Berisi (a) penjaga statis yang memindai seluruh direktori
// lingkup, (b) bukti nilai ke API tidak berubah (fungsi murni konversi), (c) kontrol positif penjaga, dan
// (d) render SSR pola gabungan yang dipakai berkas-berkas itu. Tidak ada port yang dibuka.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';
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
import { LOCALE_TEKS_DATAGRID } from './rekap-absensi-global/localeTeksDataGrid.js';

const AKAR = fileURLToPath(new URL('../../../../', import.meta.url));
const SRC = join(AKAR, 'src');
const baca = (jalur) => readFileSync(join(SRC, jalur), 'utf8');

// Direktori lingkup C (relatif ke src).
const DIREKTORI_LINGKUP = [
  'apps/waka-kurikulum',
  'apps/guru-bk',
  'views/apps/guru-bk',
  'views/apps/admin-sekolah',
  'components/dashboards-admin-sekolah',
];
// Pengecualian: berkas lingkup yang sengaja tidak diperiksa penjaga. Kosong; tiap isi wajib beralasan.
const PENGECUALIAN = new Set([]);

const sumberLingkup = () =>
  DIREKTORI_LINGKUP.flatMap((dir) =>
    readdirSync(join(SRC, dir), { recursive: true })
      .map((nama) => `${dir}/${String(nama).replaceAll('\\', '/')}`)
      .filter((jalur) => /\.jsx?$/.test(jalur) && !/\.test\.js$/.test(jalur) && !PENGECUALIAN.has(jalur)),
  );

// Pola pemilih lama: isian mentah type="date"/"time", DatePicker/TimePicker/DateTimePicker MUI langsung,
// penyedia lokalisasi lokal (nama bulan Inggris), adapter, Select mentah, TextField select, dan <select> asli.
const POLA_PEMILIH_LAMA = [
  ['type="date"', /type=["{'`]*\s*['"]?date['"]?/],
  ['type="time"', /type=["{'`]*\s*['"]?time['"]?/],
  ['DatePicker/TimePicker/DateTimePicker', /<(?:Mobile|Desktop|Static)?(?:DatePicker|TimePicker|DateTimePicker|DateRangePicker)\b/],
  ['LocalizationProvider lokal', /<LocalizationProvider\b/],
  ['AdapterDateFns/AdapterDayjs', /\bAdapter(?:DateFns|Dayjs)\b/],
  ['impor @mui/x-date-pickers', /from\s+['"]@mui\/x-date-pickers/],
  ['<Select mentah', /<Select\b/],
  ['<NativeSelect', /<NativeSelect\b/],
  ['<select asli', /<select\b/],
  ['TextField select', /<(?:Custom)?TextField\b[^>]*?\bselect\b(?!:)/s],
];
const cariPemilihLama = (isi) => POLA_PEMILIH_LAMA.filter(([, pola]) => pola.test(isi)).map(([nama]) => nama);

const vite = await createServer({
  root: AKAR,
  configFile: false,
  envDir: false,
  cacheDir: join(tmpdir(), `vite-uji-pemilih-c-${process.pid}`),
  appType: 'custom',
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
  esbuild: { jsx: 'automatic' },
  ssr: { resolve: { externalConditions: ['node', 'module-sync'] } },
  resolve: { alias: { src: join(AKAR, 'src') } },
});
after(() => vite.close());

describe('penjaga statis lingkup C: tidak ada pemilih tanggal, jam, atau dropdown mentah', () => {
  it('memindai berkas lingkup secara rekursif (tidak kosong)', () => {
    const berkas = sumberLingkup();
    assert.ok(berkas.length > 200, `berkas lingkup ${berkas.length}`);
    for (const dir of DIREKTORI_LINGKUP) assert.ok(berkas.some((b) => b.startsWith(`${dir}/`)), dir);
  });

  it('tidak satu pun berkas lingkup memuat pemilih lama', () => {
    const melanggar = {};
    for (const jalur of sumberLingkup()) {
      const temuan = cariPemilihLama(baca(jalur));
      if (temuan.length) melanggar[jalur] = temuan;
    }
    assert.deepEqual(melanggar, {});
  });

  it('kontrol positif: pola menangkap setiap bentuk pemilih lama', () => {
    const contoh = {
      'type="date"': '<CustomTextField type="date" value={v} />',
      'type="time"': '<CustomOutlinedInput type="time" size="small" />',
      'DatePicker/TimePicker/DateTimePicker': '<DatePicker value={v} format="dd/MM/yyyy" />',
      'LocalizationProvider lokal': '<LocalizationProvider dateAdapter={AdapterDateFns}>',
      'AdapterDateFns/AdapterDayjs': "import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';",
      'impor @mui/x-date-pickers': "import { TimePicker } from '@mui/x-date-pickers';",
      '<Select mentah': '<Select value={v} onChange={f}>',
      '<NativeSelect': '<NativeSelect value={v}>',
      '<select asli': '<select value={v}>',
      'TextField select': '<TextField\n  select\n  size="small"\n  label="Status"\n>',
    };
    for (const [nama, isi] of Object.entries(contoh)) {
      assert.ok(cariPemilihLama(isi).includes(nama), `pola "${nama}" tidak menangkap contohnya`);
    }
    assert.ok(cariPemilihLama('<TimePicker ampm={false} />').includes('DatePicker/TimePicker/DateTimePicker'));
    assert.ok(cariPemilihLama('<DateTimePicker />').includes('DatePicker/TimePicker/DateTimePicker'));
  });

  it('kontrol positif: pola tidak menangkap komponen baku dan opsi query select', () => {
    const bersih = [
      '<PemilihTanggal value={v} onChange={f} />',
      '<PemilihJam value={v} onChange={f} />',
      '<CustomSelect value={v} onChange={f}><MenuItem value="a">A</MenuItem></CustomSelect>',
      "useQuery({ select: (data) => Array.isArray(data) ? data : [] })",
      '<CustomTextField id="nama" type="text" />',
      "slotProps={{ select: { displayEmpty: true } }}",
    ];
    for (const isi of bersih) assert.deepEqual(cariPemilihLama(isi), [], isi);
  });

  it('kontrol positif: mengembalikan pemilih lama ke sumber yang dimigrasi membuat penjaga gagal', () => {
    const sumber = baca('apps/guru-bk/jadwal/JadwalFormDialog.jsx');
    assert.deepEqual(cariPemilihLama(sumber), []);
    const mutasi = sumber.replace('<PemilihJam', '<CustomOutlinedInput type="time"').replace('<PemilihTanggal', '<DatePicker');
    const temuan = cariPemilihLama(mutasi);
    assert.ok(temuan.includes('type="time"'));
    assert.ok(temuan.includes('DatePicker/TimePicker/DateTimePicker'));
  });
});

// Berkas yang dimigrasi dan komponen baku yang wajib mereka pakai.
const BERKAS_MIGRASI = {
  'apps/waka-kurikulum/deadline/Add/DeadlinePerangkatAjarForm.jsx': { tanggal: 1, jam: 1 },
  'apps/waka-kurikulum/deadline/Edit/DeadlinePerangkatAjarEditForm.jsx': { tanggal: 1, jam: 1 },
  'apps/waka-kurikulum/perangkat-ajar/Detail/BukaKunciDialog.jsx': { tanggal: 1, jam: 1 },
  'apps/guru-bk/jadwal/JadwalFormDialog.jsx': { tanggal: 1, jam: 2 },
  'apps/guru-bk/jurnal/JurnalForm.jsx': { tanggal: 2, jam: 2 },
  // Rentang tanggal Jurnal Harian pindah ke komponen saringannya saat halaman direvamp.
  'apps/guru-bk/jurnal/SaringJurnal.jsx': { tanggal: 2, jam: 0 },
  'views/apps/guru-bk/jurnal/JurnalHarianPage.jsx': { tanggal: 0, jam: 0 },
  'views/apps/admin-sekolah/absensi/AbsensiList.jsx': { tanggal: 3, jam: 1 },
  'views/apps/admin-sekolah/kantin/TransaksiSekolahPage.jsx': { tanggal: 0, jam: 0, isian: 2 },
  'views/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalList.jsx': { tanggal: 4, jam: 0 },
};
const hitung = (isi, pola) => (isi.match(pola) ?? []).length;

describe('berkas yang dimigrasi memakai PemilihTanggal dan PemilihJam', () => {
  for (const [jalur, harap] of Object.entries(BERKAS_MIGRASI)) {
    it(jalur, () => {
      const isi = baca(jalur);
      assert.equal(hitung(isi, /<PemilihTanggal\b/g), harap.tanggal, 'jumlah <PemilihTanggal');
      assert.equal(hitung(isi, /<PemilihJam\b/g), harap.jam, 'jumlah <PemilihJam');
      // Isian bernilai string 'YYYY-MM-DD' memakai IsianTanggalString (nilai tidak sah dipertahankan untuk pemilih).
      assert.equal(hitung(isi, /<IsianTanggalString\b/g), harap.isian ?? 0, 'jumlah <IsianTanggalString');
      if (harap.isian) {
        assert.match(isi, /import IsianTanggalString from ['"]src\/components\/forms\/pemilih\/IsianTanggalString['"]/);
        assert.doesNotMatch(isi, /value=\{ymdKeTanggal\(/, 'string tidak boleh dikonversi langsung ke value pemilih');
      }
      if (harap.tanggal) {
        assert.match(isi, /import PemilihTanggal from ['"]src\/components\/forms\/pemilih\/PemilihTanggal['"]/);
      }
      if (harap.jam) {
        assert.match(isi, /import PemilihJam from ['"]src\/components\/forms\/pemilih\/PemilihJam['"]/);
      }
      assert.deepEqual(cariPemilihLama(isi), []);
    });
  }

  // Rentang tanggal Jurnal Harian pindah ke SaringJurnal saat halaman direvamp; batas atasnya tetap
  // hari sekolah (maxDate), bukan disableFuture milik jam peramban.
  it('SaringJurnal: rentang tanggal tetap kecil, selebar 160, dan tidak melewati hari sekolah', () => {
    const isi = baca('apps/guru-bk/jurnal/SaringJurnal.jsx');
    assert.match(isi, /const sxTanggal = \{ textField: \{ size: ['"]small['"], sx: \{ width: 160 \} \} \}/);
    assert.equal(hitung(isi, /maxDate=\{batasHariIni\}/g), 2);
    assert.equal(hitung(isi, /fullWidth=\{false\}/g), 2);
    assert.doesNotMatch(isi, /disableFuture/);
  });

  it('BukaKunciDialog tetap melarang tanggal lampau dan JurnalForm tetap membatasi hari ini', () => {
    assert.match(baca('apps/waka-kurikulum/perangkat-ajar/Detail/BukaKunciDialog.jsx'), /<PemilihTanggal[^>]*minDate=\{tanggalSekolah\(zona\)\}/);
    // Jadwal BK: batas bawah memakai hari sekolah (minDate), bukan disablePast milik jam peramban.
    assert.match(baca('apps/guru-bk/jadwal/JadwalFormDialog.jsx'), /<PemilihTanggal[\s\S]*?minDate=\{batasBawah \?\? undefined\}[\s\S]*?shouldDisableDate=\{tanggalDilarang\}/);
    assert.doesNotMatch(baca('apps/guru-bk/jadwal/JadwalFormDialog.jsx'), /disablePast/);
    assert.match(baca('apps/guru-bk/jurnal/JurnalForm.jsx'), /<PemilihTanggal[^\n]*maxDate=\{hariIniSekolah\}/);
  });

  it('jam yang bernilai string dikonversi di tepi komponen, state dan payload tetap string', () => {
    const jadwal = baca('apps/guru-bk/jadwal/JadwalFormDialog.jsx');
    assert.match(jadwal, /useMemo\(\(\) => hmKeTanggal\(form\.jam_mulai\), \[form\.jam_mulai\]\)/);
    assert.match(jadwal, /useMemo\(\(\) => hmKeTanggal\(form\.jam_selesai\), \[form\.jam_selesai\]\)/);
    assert.match(jadwal, /jam_mulai: form\.jam_mulai,\s*jam_selesai: form\.jam_selesai,/);
    const jurnal = baca('apps/guru-bk/jurnal/JurnalForm.jsx');
    assert.match(jurnal, /jam_mulai: form\.jam_mulai,\s*jam_selesai: form\.jam_selesai \|\| null,/);
    const add = baca('apps/waka-kurikulum/deadline/Add/DeadlinePerangkatAjarForm.jsx');
    assert.match(add, /jam_deadline: formState\.jam_deadline,/);
    const buka = baca('apps/waka-kurikulum/perangkat-ajar/Detail/BukaKunciDialog.jsx');
    assert.match(buka, /jam_batas: jam,/);
  });

  it('AbsensiList tetap mengirim jam lokal HH:mm:00 dari Date dan tanggal lokal dari fmtLocalDate', () => {
    const isi = baca('views/apps/admin-sekolah/absensi/AbsensiList.jsx');
    assert.match(isi, /return `\$\{hh\}:\$\{mm\}:00`/);
    assert.match(isi, /tanggal_mulai: fmtLocalDate\(filters\.tanggal_mulai\)/);
    assert.match(isi, /tanggal: fmtLocalDate\(bulkForm\.tanggal\) \|\| fmtLocalDate\(tanggalSekolah\(zona\)\)/);
  });

  it('kontrol positif: sumber tanpa pemilih baku gagal hitungan', () => {
    const isi = baca('views/apps/admin-sekolah/kantin/TransaksiSekolahPage.jsx');
    const mutasi = isi.replaceAll('<IsianTanggalString', '<CustomTextField type="date"');
    assert.notEqual(hitung(mutasi, /<IsianTanggalString\b/g), BERKAS_MIGRASI['views/apps/admin-sekolah/kantin/TransaksiSekolahPage.jsx'].isian);
    assert.ok(cariPemilihLama(mutasi).includes('type="date"'));
  });
});

describe('dropdown mentah diganti CustomSelect dengan opsi dan nilai yang sama', () => {
  const ppdb = baca('views/apps/admin-sekolah/ppdb/ppdb-peserta-tes/PpdbPesertaTesList.jsx');
  const murid = baca('views/apps/admin-sekolah/data-siswa/MuridTidakDiSekolahList.jsx');

  it('PpdbPesertaTesList: sesi dan room tujuan memakai CustomFormLabel dan CustomSelect', () => {
    assert.deepEqual(cariPemilihLama(ppdb), []);
    for (const id of ['reschedule_sesi_tujuan', 'reschedule_room_tujuan']) {
      assert.match(ppdb, new RegExp(`<CustomFormLabel htmlFor="${id}"`));
      assert.match(ppdb, new RegExp(`<CustomSelect[\\s\\S]*?id="${id}"`));
    }
    assert.match(ppdb, /Pilih sesi tujuan/);
    assert.match(ppdb, /Pilih room tujuan/);
  });

  it('PpdbPesertaTesList: perilaku sesi dan room tidak berubah', () => {
    assert.match(ppdb, /value=\{targetSessionId\}\s*onChange=\{\(e\) => \{\s*setTargetSessionId\(e\.target\.value\);\s*setTargetRoomId\(''\);/);
    assert.match(ppdb, /value=\{targetRoomId\}\s*onChange=\{\(e\) => setTargetRoomId\(e\.target\.value\)\}/);
    assert.match(ppdb, /disabled=\{!gateForParticipant\.ok \|\| isMutating \|\| !targetSessionId \|\| isLoadingRescheduleRooms\}/);
    assert.match(ppdb, /\{sessionOptions\.map\(\(s\) => \(\s*<MenuItem key=\{s\.id\} value=\{s\.id\}>/);
    assert.match(ppdb, /<MenuItem key=\{r\.id\} value=\{r\.id\}>/);
    for (const kalimat of [
      'Boleh pindah sesi (opsional). Default tetap sesi yang sama.',
      'Pilih sesi dulu.',
      'Memuat room...',
      'Wajib pilih room tujuan.',
    ]) {
      assert.ok(ppdb.includes(kalimat), kalimat);
    }
    // Kolom lain di dialog yang sama tetap isian teks.
    assert.match(ppdb, /label="Seat \(opsional\)"/);
  });

  it('MuridTidakDiSekolahList: filter status dan kelas terakhir memakai CustomSelect', () => {
    assert.deepEqual(cariPemilihLama(murid), []);
    assert.match(murid, /<CustomFormLabel htmlFor="status_murid"/);
    assert.match(murid, /<CustomFormLabel htmlFor="kelas_terakhir_murid"/);
    assert.equal(hitung(murid, /<CustomSelect\b/g), 2);
    assert.equal(hitung(murid, /displayEmpty/g), 2);
    assert.doesNotMatch(murid, /\bTextField\b/);
  });

  it('MuridTidakDiSekolahList: nilai, penangan, dan opsi filter tidak berubah', () => {
    assert.match(murid, /value=\{statusFilter\}\s*onChange=\{\(e\) => \{\s*setStatusFilter\(e\.target\.value\);\s*setPage\(0\);/);
    assert.match(murid, /value=\{kelasTerakhirId\}\s*onChange=\{\(e\) => \{\s*setKelasTerakhirId\(e\.target\.value\);\s*setPage\(0\);/);
    assert.match(murid, /STATUS_FILTER_MURID\.map\(\(opsi\) => \(\s*<MenuItem key=\{opsi\.nilai \|\| 'semua'\} value=\{opsi\.nilai\}>/);
    assert.match(murid, /<MenuItem value="">Semua Kelas<\/MenuItem>/);
    assert.match(murid, /<MenuItem key=\{kelas\.id\} value=\{String\(kelas\.id\)\}>/);
  });

  it('kontrol positif: mengembalikan TextField select membuat penjaga gagal', () => {
    const mutasi = murid.replace('<CustomSelect', '<TextField\n            select');
    assert.ok(cariPemilihLama(mutasi).includes('TextField select'));
  });
});

describe('DataGrid RekapAbsensiGlobalList berteks Indonesia', () => {
  it('memasang localeText dan paginasi Indonesia', () => {
    const isi = baca('views/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalList.jsx');
    assert.match(isi, /import \{ LOCALE_TEKS_DATAGRID \} from '\.\/localeTeksDataGrid'/);
    assert.match(isi, /<DataGrid\s+localeText=\{LOCALE_TEKS_DATAGRID\}/);
    assert.equal(LOCALE_TEKS_DATAGRID.paginationRowsPerPage, 'Baris per halaman:');
    assert.equal(LOCALE_TEKS_DATAGRID.paginationDisplayedRows({ from: 1, to: 10, count: 25 }), '1–10 dari 25');
    assert.equal(LOCALE_TEKS_DATAGRID.toolbarColumns, 'Kolom');
    assert.equal(LOCALE_TEKS_DATAGRID.toolbarExportCSV, 'Unduh sebagai CSV');
    assert.equal(LOCALE_TEKS_DATAGRID.noResultsOverlayLabel, 'Tidak ada hasil yang ditemukan.');
  });

  it('dua teks bawaan idID yang salah ketik atau masih Inggris dikoreksi', () => {
    assert.equal(LOCALE_TEKS_DATAGRID.noRowsLabel, 'Tidak ada baris');
    assert.equal(LOCALE_TEKS_DATAGRID.noColumnsOverlayManageColumns, 'Kelola kolom');
  });

  it('teks tidak memuat kata "Anda", em dash, atau sisa Inggris yang terlihat pengguna', () => {
    const teks = Object.values(LOCALE_TEKS_DATAGRID)
      .filter((nilai) => typeof nilai === 'string')
      .join('\n');
    assert.doesNotMatch(teks, /\bAnda\b|—/);
    assert.doesNotMatch(teks, /\b(rows|columns|Rows per page|No rows)\b/);
  });

  it('kontrol positif: tanpa koreksi, bawaan idID masih salah ketik', async () => {
    const { idIDGrid } = await import('@mui/x-data-grid/locales');
    assert.equal(idIDGrid.noRowsLabel, 'Tidak ad abaris');
    assert.equal(idIDGrid.noColumnsOverlayManageColumns, 'Kelola columns');
  });
});

describe('nilai yang dikirim ke API tidak berubah (konversi murni di tepi komponen)', () => {
  // Fungsi lama yang dipakai berkas-berkas ini sebelum migrasi.
  const formatTanggalYMDLama = (date) => {
    if (!date) return null;
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return null;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const parseTanggalYMDLama = (ymd) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd || '');
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  };
  const fmtLocalTimeLama = (date) =>
    `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:00`;

  const semuaHari = function* (tahun) {
    for (let d = new Date(tahun, 0, 1); d.getFullYear() === tahun; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
      yield new Date(d);
    }
  };

  it('tanggalKeYMD identik dengan formatTanggalYMD lama untuk setiap hari kabisat dan biasa', () => {
    for (const tahun of [2024, 2025]) {
      for (const hari of semuaHari(tahun)) {
        assert.equal(tanggalKeYMD(hari), formatTanggalYMDLama(hari));
      }
    }
  });

  it('ymdKeTanggal identik dengan parseTanggalYMD lama dan kembali ke string yang sama', () => {
    for (const hari of semuaHari(2024)) {
      const ymd = formatTanggalYMDLama(hari);
      assert.equal(ymdKeTanggal(ymd).getTime(), parseTanggalYMDLama(ymd).getTime());
      assert.equal(tanggalKeYMD(ymdKeTanggal(ymd)), ymd);
    }
  });

  it('tanggal pada tengah malam lokal tidak bergeser satu hari (nilai yang dibaca dari pemilih)', () => {
    const tengahMalam = new Date(2026, 0, 1, 0, 0, 0, 0);
    assert.equal(tanggalKeYMD(tengahMalam), '2026-01-01');
    const akhirHari = new Date(2026, 11, 31, 23, 59, 59, 999);
    assert.equal(tanggalKeYMD(akhirHari), '2026-12-31');
  });

  it('tidak bergeser pada zona waktu mana pun, termasuk yang tengah malamnya terlompati DST', () => {
    const skrip = `
      import { tanggalKeYMD, ymdKeTanggal } from ${JSON.stringify(new URL('../../../components/forms/pemilih/formatPemilih.js', import.meta.url).href)};
      let salah = 0;
      for (let d = new Date(2018, 0, 1); d.getFullYear() < 2020; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
        const ymd = tanggalKeYMD(d);
        if (tanggalKeYMD(ymdKeTanggal(ymd)) !== ymd) salah += 1;
      }
      process.stdout.write(String(salah));
    `;
    for (const zona of ['Asia/Jayapura', 'Asia/Jakarta', 'America/Sao_Paulo', 'Pacific/Auckland', 'UTC']) {
      const keluar = execFileSync(process.execPath, ['--input-type=module', '-e', skrip], {
        env: { ...process.env, TZ: zona },
        encoding: 'utf8',
      });
      assert.equal(keluar, '0', zona);
    }
  });

  it('jam: string HH:mm kembali identik; string kosong menjadi nilai kosong, bukan Date tidak sah', () => {
    for (const jam of ['00:00', '07:05', '09:45', '12:30', '23:59']) {
      assert.equal(jamKeHM(hmKeTanggal(jam)), jam);
    }
    assert.equal(hmKeTanggal(''), null);
    assert.equal(jamKeHM(null) ?? '', '');
    assert.equal(jamKeHM(new Date('x')) ?? '', '');
  });

  it('jam dari API berbentuk HH:mm:ss atau HH.mm tampil benar tanpa mengubah state bila tidak disunting', () => {
    assert.equal(jamKeHM(hmKeTanggal('08:15:00')), '08:15');
    assert.equal(jamKeHM(hmKeTanggal('08.15')), '08:15');
    // State tidak disentuh sampai onChange dipanggil, jadi payload tetap string asal dari API.
    const state = { jam_mulai: '08:15:00' };
    hmKeTanggal(state.jam_mulai);
    assert.equal(state.jam_mulai, '08:15:00');
  });

  it('jam: Date dari pemilih menghasilkan HH:mm yang sama dengan isian type="time" lama', () => {
    for (const [jam, menit] of [[0, 0], [9, 5], [13, 0], [23, 59]]) {
      const lama = `${String(jam).padStart(2, '0')}:${String(menit).padStart(2, '0')}`;
      assert.equal(jamKeHM(new Date(2026, 5, 15, jam, menit, 37)), lama);
    }
  });

  it('AbsensiList: jam pulang Date tetap dikirim sebagai HH:mm:00 (fmtLocalTime lama sepadan dengan jamKeHM)', () => {
    const d = new Date(2026, 5, 15, 13, 7, 41);
    assert.equal(fmtLocalTimeLama(d), `${jamKeHM(d)}:00`);
  });

  it('tambahMenit JadwalFormDialog: durasi 45 menit dipertahankan, kosong tidak menghasilkan NaN', () => {
    const isi = baca('apps/guru-bk/jadwal/JadwalFormDialog.jsx');
    assert.match(isi, /jam_selesai: mulai && p\.jam_selesai <= mulai \? tambahMenit\(mulai, 45\) : p\.jam_selesai/);
    const tambahMenit = (jam, menit) => {
      const [h, m] = jam.split(':').map(Number);
      const total = Math.min(h * 60 + m + menit, 23 * 60 + 59);
      return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    };
    assert.equal(tambahMenit('09:00', 45), '09:45');
    assert.equal(tambahMenit('23:30', 45), '23:59');
    assert.equal(tambahMenit(jamKeHM(hmKeTanggal('10:15')), 45), '11:00');
  });
});

describe('render SSR pola gabungan yang dipakai berkas lingkup C', () => {
  it('PemilihJam berisi string HH:mm: tampil 24 jam dengan id dan name dari pemakai', async () => {
    const { default: PemilihJam } = await vite.ssrLoadModule('/src/components/forms/pemilih/PemilihJam.jsx');
    const html = renderToString(
      createElement(
        LocalizationProvider,
        { dateAdapter: AdapterDateFns, adapterLocale: localeId, localeText: LOCALE_TEKS_INDONESIA },
        createElement(PemilihJam, {
          id: 'jam_mulai',
          name: 'jam_mulai',
          value: hmKeTanggal('13:05'),
          onChange() {},
          slotProps: { textField: { size: 'small' } },
        }),
      ),
    );
    assert.match(html, /value="13:05"/);
    assert.match(html, /id="jam_mulai"/);
    assert.match(html, /name="jam_mulai"/);
    assert.match(html, /placeholder="jj:mm"/);
    assert.match(html, /MuiInputBase-sizeSmall/);
  });

  it('PemilihTanggal berlabel untuk filter kantin: dd/MM/yyyy, label Indonesia, nilai dari string YYYY-MM-DD', async () => {
    const { default: PemilihTanggal } = await vite.ssrLoadModule('/src/components/forms/pemilih/PemilihTanggal.jsx');
    const html = renderToString(
      createElement(
        LocalizationProvider,
        { dateAdapter: AdapterDateFns, adapterLocale: localeId, localeText: LOCALE_TEKS_INDONESIA },
        createElement(PemilihTanggal, {
          label: 'Dari Tanggal',
          value: ymdKeTanggal('2026-03-05'),
          onChange() {},
          fullWidth: false,
          slotProps: { textField: { size: 'small', InputLabelProps: { shrink: true } } },
        }),
      ),
    );
    assert.match(html, /value="05\/03\/2026"/);
    assert.match(html, /Dari Tanggal/);
    assert.match(html, /aria-label="Pilih tanggal, tanggal terpilih/);
    assert.match(html, /MuiInputLabel-shrink/);
    assert.match(html, /MuiInputBase-sizeSmall/);
    assert.doesNotMatch(html, /Choose date|MuiFormControl-fullWidth/);
  });

  it('PemilihTanggal kosong untuk filter: placeholder hh/bb/tttt, bukan DD/MM/YYYY', async () => {
    const { default: PemilihTanggal } = await vite.ssrLoadModule('/src/components/forms/pemilih/PemilihTanggal.jsx');
    const html = renderToString(
      createElement(
        LocalizationProvider,
        { dateAdapter: AdapterDateFns, adapterLocale: localeId, localeText: LOCALE_TEKS_INDONESIA },
        createElement(PemilihTanggal, { value: ymdKeTanggal(''), onChange() {} }),
      ),
    );
    assert.match(html, /placeholder="hh\/bb\/tttt"/);
    assert.doesNotMatch(html, /DD\/MM\/YYYY|MM\/DD/);
  });
});

describe('Temuan 2: isian tanggal bernilai string mempertahankan nilai tidak sah untuk pemilih', () => {
  // Kelas galat pada atribut class elemen (selektor CSS emotion di HTML tidak dihitung).
  const KELAS_GALAT = /class="[^"]*\bMui-error\b/;
  const bungkus = (anak) =>
    createElement(
      LocalizationProvider,
      { dateAdapter: AdapterDateFns, adapterLocale: localeId, localeText: LOCALE_TEKS_INDONESIA },
      anak,
    );

  it('PemilihTanggal yang menerima Invalid Date menampilkan Mui-error, sedangkan null tidak (kontrol positif)', async () => {
    const { default: PemilihTanggal } = await vite.ssrLoadModule('/src/components/forms/pemilih/PemilihTanggal.jsx');
    const tidakSah = renderToString(bungkus(createElement(PemilihTanggal, { value: new Date(NaN), onChange() {} })));
    const kosong = renderToString(bungkus(createElement(PemilihTanggal, { value: null, onChange() {} })));
    assert.match(tidakSah, KELAS_GALAT);
    assert.doesNotMatch(kosong, KELAS_GALAT);
  });

  it('IsianTanggalString: string YYYY-MM-DD tampil dd/MM/yyyy, kosong tampil placeholder, id dan label diteruskan', async () => {
    const { default: IsianTanggalString } = await vite.ssrLoadModule('/src/components/forms/pemilih/IsianTanggalString.jsx');
    const terisi = renderToString(
      bungkus(createElement(IsianTanggalString, { id: 'dari', label: 'Dari Tanggal', nilai: '2026-03-05', onChange() {} })),
    );
    assert.match(terisi, /value="05\/03\/2026"/);
    assert.match(terisi, /id="dari"/);
    assert.match(terisi, /Dari Tanggal/);
    assert.doesNotMatch(terisi, KELAS_GALAT);
    const kosong = renderToString(bungkus(createElement(IsianTanggalString, { nilai: '', onChange() {} })));
    assert.match(kosong, /placeholder="hh\/bb\/tttt"/);
    assert.doesNotMatch(kosong, KELAS_GALAT);
  });

  it('berkas dengan state string memakai IsianTanggalString, bukan konversi langsung ke value', () => {
    for (const jalur of [
      'views/apps/admin-sekolah/kantin/TransaksiSekolahPage.jsx',
    ]) {
      const isi = baca(jalur);
      assert.match(isi, /<IsianTanggalString\b/, jalur);
      assert.doesNotMatch(isi, /ymdKeTanggal\(|<PemilihTanggal\b/, jalur);
    }
  });

  it('kontrol positif: pemetaan lama (string kosong menjadi value null) menyembunyikan galat', async () => {
    const { default: PemilihTanggal } = await vite.ssrLoadModule('/src/components/forms/pemilih/PemilihTanggal.jsx');
    const lama = ymdKeTanggal(tanggalKeYMD(new Date(NaN)) ?? '');
    const html = renderToString(bungkus(createElement(PemilihTanggal, { value: lama, onChange() {} })));
    assert.equal(lama, null);
    assert.doesNotMatch(html, KELAS_GALAT);
  });
});

describe('Temuan 3 dan 4: referensi Date stabil dan penutupan modal rekap', () => {
  const BERKAS_MEMO = [
    'apps/guru-bk/jadwal/JadwalFormDialog.jsx',
    'apps/guru-bk/jurnal/JurnalForm.jsx',
    'apps/waka-kurikulum/deadline/Add/DeadlinePerangkatAjarForm.jsx',
    'apps/waka-kurikulum/deadline/Edit/DeadlinePerangkatAjarEditForm.jsx',
    'apps/waka-kurikulum/perangkat-ajar/Detail/BukaKunciDialog.jsx',
    'views/apps/guru-bk/jurnal/JurnalHarianPage.jsx',
  ];
  // Panggilan konversi di dalam JSX membuat Date baru di tiap render.
  const POLA_DATE_BARU_DI_JSX = /value=\{(?:hmKeTanggal|ymdKeTanggal|parseTanggalYMD)\(/;

  for (const jalur of BERKAS_MEMO) {
    it(`${jalur}: value pemilih berasal dari useMemo, bukan panggilan konversi di JSX`, () => {
      const isi = baca(jalur);
      assert.doesNotMatch(isi, POLA_DATE_BARU_DI_JSX);
      assert.match(isi, /import \{[^}]*\buseMemo\b[^}]*\} from ['"]react['"]/);
      assert.match(isi, /useMemo\(\(\) => (?:hmKeTanggal|parseTanggalYMD)\(/);
    });
  }

  it('DeadlinePerangkatAjarEditForm memanggil useMemo sebelum return dini (aturan hooks)', () => {
    const isi = baca('apps/waka-kurikulum/deadline/Edit/DeadlinePerangkatAjarEditForm.jsx');
    assert.ok(isi.indexOf('useMemo(') < isi.indexOf('if (isLoading)'));
  });

  it('kontrol positif: pola lama terdeteksi', () => {
    assert.match('<PemilihJam value={hmKeTanggal(form.jam_mulai)} />', POLA_DATE_BARU_DI_JSX);
    assert.match('<PemilihTanggal value={parseTanggalYMD(dari)} />', POLA_DATE_BARU_DI_JSX);
  });

  it('RekapAbsensiGlobalList: closeModal dan handleCloseModal sama-sama mereset ke awal dan akhir bulan', () => {
    const isi = baca('views/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalList.jsx');
    const badan = (nama) => new RegExp(`const ${nama} = \\(\\) => \\{([\\s\\S]*?)\\n  \\};`).exec(isi)?.[1] ?? '';
    for (const nama of ['handleCloseModal', 'closeModal']) {
      const teks = badan(nama);
      assert.match(teks, /setStartDate\(getStartOfMonth\(\)\)/, nama);
      assert.match(teks, /setEndDate\(getEndOfMonth\(\)\)/, nama);
      assert.doesNotMatch(teks, /set(?:Start|End)Date\(''\)/, nama);
    }
    // kontrol positif: pola lama (string kosong) tertangkap
    assert.match("setStartDate('');", /set(?:Start|End)Date\(''\)/);
  });
});

describe('teks tampil JurnalForm tanpa kata Anda', () => {
  it('catatan rahasia tidak memakai kata Anda', () => {
    const isi = baca('apps/guru-bk/jurnal/JurnalForm.jsx');
    assert.doesNotMatch(isi, /\bAnda\b/);
    assert.match(isi, /Isi catatan rahasia hanya dapat dibaca oleh penulisnya\./);
  });
});
