// Penjaga statis lokalisasi Indonesia: penyedia global di src/index.jsx, teks pemilih, label
// paginasi di tema, dan tidak ada TablePagination yang menimpanya dengan teks Inggris.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { LOCALE_TEKS_INDONESIA } from './localeTeksIndonesia.js';
import { LABEL_BARIS_PER_HALAMAN, labelBarisTampil } from '../../../theme/labelPaginasi.js';

registerHooks({
  load(url, konteks, lanjut) {
    if (url.startsWith('file:') && url.endsWith('.jsx')) {
      return { format: 'module', source: readFileSync(new URL(url), 'utf8'), shortCircuit: true };
    }
    return lanjut(url, konteks);
  },
});
const { susunTema } = await import('../../../theme/susunTema.js');

const akar = new URL('../../../', import.meta.url);
const baca = (jalur) => readFileSync(new URL(jalur, akar), 'utf8');

describe('src/index.jsx memasang penyedia lokalisasi global', () => {
  const sumber = baca('index.jsx');
  const blok = sumber.slice(sumber.indexOf('<LocalizationProvider'), sumber.indexOf('</LocalizationProvider>'));

  it('adapter date-fns memakai adapterLocale Indonesia', () => {
    assert.match(blok, /dateAdapter=\{AdapterDateFns\}/);
    assert.match(blok, /adapterLocale=\{localeTanggalIndonesia\}/);
    assert.match(sumber, /import \{ id as localeTanggalIndonesia \} from 'date-fns\/locale\/id'/);
  });

  it('localeText memakai teks Indonesia', () => {
    assert.match(blok, /localeText=\{LOCALE_TEKS_INDONESIA\}/);
    assert.match(sumber, /from '\.\/components\/forms\/pemilih\/localeTeksIndonesia'/);
  });
});

describe('teks pemilih Indonesia', () => {
  it('label bagian tanggal dan jam (dibaca pembaca layar)', () => {
    const t = LOCALE_TEKS_INDONESIA;
    assert.equal(t.day, 'Hari');
    assert.equal(t.month, 'Bulan');
    assert.equal(t.year, 'Tahun');
    assert.equal(t.hours, 'Jam');
    assert.equal(t.minutes, 'Menit');
  });

  it('tombol aksi', () => {
    const t = LOCALE_TEKS_INDONESIA;
    assert.equal(t.cancelButtonLabel, 'Batal');
    assert.equal(t.okButtonLabel, 'OK');
    assert.equal(t.todayButtonLabel, 'Hari ini');
    assert.equal(t.clearButtonLabel, 'Bersihkan');
  });

  it('tanpa kata Anda dan tanpa tanda pisah panjang di teks mana pun', () => {
    const teks = (nilai) => (typeof nilai === 'function' ? nilai('year', '08:00') : nilai);
    for (const [kunci, nilai] of Object.entries(LOCALE_TEKS_INDONESIA)) {
      const hasil = String(teks(nilai));
      assert.doesNotMatch(hasil, /\banda\b/i, kunci);
      assert.ok(!hasil.includes('—'), kunci);
    }
  });

  it('placeholder bagian isian memakai huruf Indonesia', () => {
    const t = LOCALE_TEKS_INDONESIA;
    assert.equal(t.fieldDayPlaceholder(), 'hh');
    assert.equal(t.fieldMonthPlaceholder({ contentType: 'digit' }), 'bb');
    assert.equal(t.fieldYearPlaceholder({ digitAmount: 4 }), 'tttt');
    assert.equal(t.fieldHoursPlaceholder(), 'jj');
  });
});

describe('paginasi Indonesia di tema', () => {
  it('label fungsi murni', () => {
    assert.equal(LABEL_BARIS_PER_HALAMAN, 'Baris per halaman:');
    assert.equal(labelBarisTampil({ from: 1, to: 5, count: 25 }), '1–5 dari 25');
    assert.equal(labelBarisTampil({ from: 6, to: 10, count: -1 }), '6–10 dari lebih dari 10');
  });

  it('tema memasang defaultProps MuiTablePagination di mode terang dan gelap', () => {
    for (const mode of ['light', 'dark']) {
      const tema = susunTema({ mode, namaTema: 'BLUE_THEME', borderRadius: 7, direction: 'ltr' });
      const bawaan = tema.components.MuiTablePagination?.defaultProps;
      assert.ok(bawaan, `defaultProps MuiTablePagination ada (${mode})`);
      assert.equal(bawaan.labelRowsPerPage, 'Baris per halaman:');
      assert.equal(bawaan.labelDisplayedRows({ from: 1, to: 5, count: 25 }), '1–5 dari 25');
    }
  });

  it('tidak ada TablePagination yang menimpa label dengan teks Inggris', () => {
    const berkas = readdirSync(akar, { recursive: true }).filter((nama) => /\.jsx?$/.test(nama) && !/\.test\.js$/.test(nama));
    const menimpa = [];
    for (const nama of berkas) {
      const isi = baca(nama);
      if (/Rows per page|\bof \$\{count\}|labelRowsPerPage=\{?["'`]Rows/.test(isi)) menimpa.push(nama);
    }
    assert.deepEqual(menimpa, []);
  });
});

describe('contoh migrasi PrestasiMadrasahForm', () => {
  const isi = baca('apps/admin-sekolah/prestasi-madrasah/Add/PrestasiMadrasahForm.jsx');

  it('memakai PemilihTanggal, bukan DatePicker mentah dan penyedia lokal', () => {
    assert.match(isi, /import PemilihTanggal from "src\/components\/forms\/pemilih\/PemilihTanggal"/);
    assert.match(isi, /<PemilihTanggal[\s\S]*?value=\{formState\.tanggal_pencapaian \|\| null\}[\s\S]*?onChange=\{handleDateChange\}/);
    assert.doesNotMatch(isi, /<DatePicker|LocalizationProvider|AdapterDateFns/);
  });
});
