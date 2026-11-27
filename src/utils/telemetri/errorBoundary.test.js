import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cariSemua, muatModulUji, teksPohon } from '../ujiKomponen.js';

let ErrorBoundary;

before(async () => {
  ({ boundary: { default: ErrorBoundary } } = await muatModulUji(
    { boundary: 'src/ErrorBoundary.jsx' },
    // Titik pakai telemetri membaca lingkungan Vite dan peramban; tiap uji menyuntikkan pencatatnya sendiri.
    { tiruan: { 'telemetri/index\\.js$': 'export const telemetri = { tangkap: () => {} };' } },
  ));
});

// Menjalankan satu putaran boundary seperti React: state dari galat, lalu componentDidCatch.
const jatuhkan = (galat) => {
  const catatan = { dikirim: [], muatUlang: 0 };
  const boundary = new ErrorBoundary({
    children: 'isi aplikasi',
    telemetri: { tangkap: (...a) => catatan.dikirim.push(a) },
    peramban: { muatUlang: () => { catatan.muatUlang += 1; } },
  });
  boundary.setState = (baru) => { Object.assign(boundary.state, baru); };
  Object.assign(boundary.state, ErrorBoundary.getDerivedStateFromError(galat));
  boundary.componentDidCatch(galat, { componentStack: '\n    at HalamanRahasia' });
  return { boundary, catatan };
};

const tombol = (pohon) => cariSemua(pohon, (_el, nama) => nama === 'button')[0];

describe('ErrorBoundary', () => {
  it('tanpa galat menampilkan isi aplikasi', () => {
    const boundary = new ErrorBoundary({ children: 'isi aplikasi' });
    assert.equal(boundary.render(), 'isi aplikasi');
  });

  it('melaporkan galat render dan menampilkan pesan ramah tanpa rincian teknis', () => {
    const galat = new TypeError('rincian-rahasia is not a function');
    const { boundary, catatan } = jatuhkan(galat);
    assert.deepEqual(catatan.dikirim, [[galat, { mekanisme: 'react_error_boundary', ditangani: true }]]);
    assert.equal(catatan.muatUlang, 0);
    const pohon = boundary.render();
    const teks = teksPohon(pohon);
    assert.match(teks, /Muat ulang halaman/);
    assert.doesNotMatch(teks, /rincian-rahasia|HalamanRahasia|TypeError|Something went wrong|Anda/);
    tombol(pohon).props.onClick();
    assert.equal(catatan.muatUlang, 1);
  });

  // Muat ulang otomatis akan menghapus isian atau tiket ganti sandi awal tanpa penjelasan.
  it('galat muat potongan tidak memuat ulang sendiri; muat ulang hanya lewat tombol', () => {
    const galat = new TypeError('Failed to fetch dynamically imported module: https://a/assets/x.js');
    const { boundary, catatan } = jatuhkan(galat);
    assert.equal(catatan.muatUlang, 0);
    assert.equal(catatan.dikirim.length, 1);
    const pohon = boundary.render();
    assert.match(teksPohon(pohon), /Halaman gagal dimuat/);
    assert.match(teksPohon(pohon), /koneksi/i);
    assert.match(teksPohon(pohon), /Isian yang belum tersimpan/);
    tombol(pohon).props.onClick();
    assert.equal(catatan.muatUlang, 1);
  });

  it('layar galat menutup viewport tanpa gulir tambahan dan tombolnya setinggi target sentuh', () => {
    const { boundary } = jatuhkan(new Error('x'));
    const pohon = boundary.render();
    assert.equal(pohon.props.style.position, 'fixed');
    assert.equal(pohon.props.style.boxSizing, 'border-box');
    assert.ok(tombol(pohon).props.style.minHeight >= 44);
  });

  it('terpasang paling luar pada akar aplikasi', () => {
    const sumber = readFileSync(new URL('../../index.jsx', import.meta.url), 'utf8');
    assert.match(sumber, /root\.render\(\s*<ErrorBoundary>/);
  });
});
