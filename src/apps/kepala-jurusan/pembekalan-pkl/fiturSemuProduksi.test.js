// FIT-W butir 3: fitur semu tidak ada di produksi. Pembekalan PKL (hanya localStorage, mengaku mengirim pemberitahuan)
// dan aksi Tindak Lanjut guru (hanya console.log). Yang dipakai sungguhan: Router.jsx dan menu kepala jurusan dibundel
// dengan `import.meta.env.DEV` bernilai false (produksi) dan true (pengembangan), lalu diperiksa susunan rute dan menu;
// kartu profil dirender dengan penangan ada dan tidak ada. Bundel Vite sungguhan diperiksa terpisah (lihat laporan).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { matchRoutes } from 'react-router-dom';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { KUNCI_RENCANA_PEMBEKALAN_LAMA, bersihkanSisaPembekalan } from './sisaPembekalan.js';

const TIRUAN_RUTE = {
  '^\\.\\./views/landing/routes$': 'export const landingRoutes = [];',
  '^\\.\\./(views|layouts)/': 'export default function Halaman() { return null; }',
  '(^|/)axiosInstance(\\.js)?$': 'export default { get: () => new Promise(() => {}) };',
  '(^|/)store/Store$': 'export const persistor = { purge: async () => {} };',
  'useStatusWhatsapp$': 'export default () => ({ fiturNonaktif: false });',
};
const JALUR_PEMBEKALAN = '/dashboard/kepala-jurusan/pembekalan-pkl';
const SEMUA_HREF = (menu) => menu.flatMap((i) => [i.href, ...(i.children ? SEMUA_HREF(i.children) : [])]).filter(Boolean);

let produksi;
let pengembangan;
before(async () => {
  const muat = (env) => muatModulUji({
    rute: 'src/routes/Router.jsx',
    menu: 'src/layouts/full/vertical/sidebar/MenuItemsKepalaJurusan.jsx',
    kartu: 'src/components/dashboard-kepala-jurusan/detail/TindakLanjutGuruCard.jsx',
    catatan: 'src/components/dashboard-kepala-jurusan/detail/CatatanRencanaPklCard.jsx',
  }, { tiruan: TIRUAN_RUTE, env });
  produksi = await muat({ DEV: false });
  pengembangan = await muat({ DEV: true });
});

describe('rute dan menu Pembekalan PKL', () => {
  it('produksi: URL pembekalan-pkl jatuh ke wildcard 404 dan tidak ada rute bernama itu', () => {
    const cocok = matchRoutes(produksi.rute.default, JALUR_PEMBEKALAN);
    assert.equal(cocok.at(-1).route.path, '*');
    assert.equal(cocok.at(-1).route.element.props.to, '/404');
  });

  it('pengembangan: rute pembekalan-pkl terdaftar di bawah pagar kepala jurusan', () => {
    const cocok = matchRoutes(pengembangan.rute.default, JALUR_PEMBEKALAN);
    assert.equal(cocok.at(-1).route.path, 'pembekalan-pkl');
  });

  it('produksi: menu kepala jurusan tanpa grup Pembekalan dan tanpa tautan ke rutenya; menu lain utuh', () => {
    const menu = produksi.menu.default;
    const judul = menu.filter((i) => i.title).map((i) => i.title);
    assert.ok(!judul.includes('Pembekalan'));
    assert.ok(!SEMUA_HREF(menu).includes(JALUR_PEMBEKALAN));
    assert.deepEqual(judul, ['Dashboard', 'Profil Murid', 'Penempatan', 'Evaluasi', 'Konfigurasi', 'Pengaturan']);
  });

  it('pengembangan: grup Pembekalan ada, memuat tautan Pembekalan PKL', () => {
    const menu = pengembangan.menu.default;
    assert.ok(SEMUA_HREF(menu).includes(JALUR_PEMBEKALAN));
    assert.deepEqual(menu.filter((i) => i.title).map((i) => i.title).slice(0, 3), ['Dashboard', 'Profil Murid', 'Pembekalan']);
  });
});

describe('Router.jsx dan menu: modul Pembekalan hanya terjangkau lewat cabang DEV (dibuang Rollup di build produksi)', () => {
  const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

  it('impor halaman berada di bawah import.meta.env.DEV dan rute disebar hanya bila DEV', () => {
    const router = baca('../../../routes/Router.jsx');
    assert.match(router, /const PembekalanPKL = import\.meta\.env\.DEV\s*\?\s*Loadable\(lazy\(\(\) => import\('\.\.\/views\/apps\/kepala-jurusan\/pembekalan-pkl\/PembekalanPKL'\)\)\)\s*:\s*null;/);
    assert.match(router, /\.\.\.\(import\.meta\.env\.DEV \? \[\{ path: 'pembekalan-pkl', element: <PembekalanPKL\/> \}\] : \[\]\)/);
    assert.equal((router.match(/pembekalan-pkl\/PembekalanPKL/g) ?? []).length, 1, 'satu-satunya impor halaman');
  });

  it('modul api dan halaman Pembekalan tidak diimpor dari berkas lain di luar folder fiturnya', () => {
    const yangMengimpor = ['../../../routes/Router.jsx', '../../../layouts/full/vertical/sidebar/MenuItemsKepalaJurusan.jsx']
      .filter((rel) => /pembekalanPklApi/.test(baca(rel)));
    assert.deepEqual(yangMengimpor, []);
  });
});

describe('sisa data dummy di peramban produksi', () => {
  it('bersihkanSisaPembekalan menghapus kunci lama saja dan tidak melempar tanpa penyimpanan', () => {
    const isi = new Map([[KUNCI_RENCANA_PEMBEKALAN_LAMA, '{"A":{}}'], ['lain', 'x']]);
    const penyimpan = { removeItem: (k) => isi.delete(k) };
    assert.equal(bersihkanSisaPembekalan(penyimpan), true);
    assert.deepEqual([...isi.keys()], ['lain']);
    assert.equal(bersihkanSisaPembekalan(undefined), true);
    assert.equal(bersihkanSisaPembekalan({ removeItem() { throw new Error('mode privat'); } }), false);
  });
});

describe('Tindak Lanjut guru dan tombol rencana nonaktif', () => {
  const REKOMENDASI = [
    { tipe: 'BEHAVIOR', komponen: 'disiplin', label: 'Disiplin', skor: 40, rekomendasi: 'Bina' },
    { tipe: 'COMPETENCY', kode_unit: 'U1', judul_unit: 'Unit Satu', skor: 30, badge: 'KRITIS', rekomendasi: 'Kuatkan' },
  ];
  const tombolTeks = (pohon) => cariSemua(pohon, (_el, n) => n === 'Button').map((b) => teksPohon(b));

  it('tanpa penangan: tidak ada tombol Tindak Lanjut (tidak ada aksi aktif yang tidak berbuat apa-apa)', () => {
    const hasil = renderDangkal(produksi.kartu.default, { profilStatus: 'PERLU', rekomendasiIntervensi: REKOMENDASI, namaSiswa: 'Murid Uji' }).render();
    assert.deepEqual(tombolTeks(hasil), []);
    assert.ok(teksPohon(hasil).includes('Rekomendasi Intervensi ke Guru'));
  });

  it('dengan penangan: kedua tombol tampil dan memanggil penangan dengan payload', () => {
    const dipanggil = [];
    const hasil = renderDangkal(produksi.kartu.default, {
      profilStatus: 'PERLU', rekomendasiIntervensi: REKOMENDASI, namaSiswa: 'Murid Uji', onTindakLanjut: (p) => dipanggil.push(p),
    }).render();
    const tombol = cariSemua(hasil, (_el, n) => n === 'Button');
    assert.equal(tombol.length, 2);
    tombol.forEach((t) => t.props.onClick());
    assert.deepEqual(dipanggil.map((p) => p.jenis), ['behavior', 'competency']);
  });

  it('teks tampil memakai "murid" pada kartu', () => {
    const hasil = renderDangkal(produksi.kartu.default, { profilStatus: 'SIAP', rekomendasiIntervensi: [], kekuatan: { competency: { available: true, ringkasan: [{ kode_unit: 'U1', judul_unit: 'S', ketercapaian_unit: 90 }] } }, ambangBehavior: 60 }).render();
    const teks = teksPohon(hasil);
    assert.ok(teks.includes('Kekuatan Murid') && teks.includes('bekal utama murid') && teks.includes('Unit dan komponen murid ini'), teks);
    assert.doesNotMatch(teks, /[Ss]iswa/);
  });

  it('tombol Lihat Detail Rencana PKL (nonaktif) hanya ada saat pengembangan; Cetak tetap ada', () => {
    const props = { catatan: 'Catatan', onCetak: () => {} };
    const prod = tombolTeks(renderDangkal(produksi.catatan.default, props).render());
    assert.deepEqual(prod, ['Cetak']);
    const dev = tombolTeks(renderDangkal(pengembangan.catatan.default, props).render());
    assert.deepEqual(dev, ['Lihat Detail Rencana PKL', 'Cetak']);
  });
});
