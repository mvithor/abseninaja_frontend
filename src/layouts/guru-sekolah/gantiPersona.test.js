// Persona dapat berubah saat halaman terbuka (useKonteks). Menu akun khusus presensi tidak memakai hook, menu guru
// memakainya, jadi kedua kerangka harus berjenis komponen berbeda. Aturan hook hanya dapat diuji dengan React sungguhan:
// pohon FullLayout dirender dengan react-dom di atas wadah tiruan (semua komponen tampilan tiruan bernilai null, jadi tidak
// ada simpul DOM yang dibuat).
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as React from 'react';
import { muatModulUji } from '../../utils/ujiKomponen.js';

const PRESENSI = '/dashboard/presensi-pegawai';
const token = `x.${btoa(JSON.stringify({ exp: 4_000_000_000 })).replace(/=+$/, '')}.y`;
const akun = (...kode) => ({
  role: 'pegawai', accessToken: token, userId: 7, sekolahId: 's-1', daftarPersona: kode.map((k) => ({ kode: k })),
  fiturAktif: ['presensi_pegawai'], fiturAktifDiketahui: true,
});
const KHUSUS = akun('presensi_pegawai');
const GURU = akun('guru_mapel', 'presensi_pegawai');
const ARSIP = akun('guru_arsip', 'presensi_pegawai');
// Halaman presensi tanpa portal guru dan kepala sekolah: kerangka BK, Waka, dan pegawai.
const BK = akun('guru_bk', 'presensi_pegawai');
const WAKA = akun('waka_kurikulum', 'presensi_pegawai');
const KAJUR = akun('kepala_jurusan', 'presensi_pegawai');
const KEPSEK = akun('kepala_sekolah', 'presensi_pegawai');
const KEPSEK_GURU = akun('kepala_sekolah', 'guru_mapel', 'presensi_pegawai');
const kosong = (nama) => `export default function ${nama}() { return null; }`;

const semula = { window: globalThis.window, document: globalThis.document, act: globalThis.IS_REACT_ACT_ENVIRONMENT };
let FullLayout;
let createRoot;
before(async () => {
  const pendengar = { addEventListener() {}, removeEventListener() {} };
  // `location`: dibaca axios saat bundel dimuat.
  globalThis.window = { ...pendengar, HTMLIFrameElement: class {}, location: { href: 'http://tiruan.test/' } };
  globalThis.document = { ...pendengar, nodeType: 9, activeElement: null };
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.__ujiKait = React;
  ({ createRoot } = await import('react-dom/client'));
  // Hook tiruan menu guru memakai satu slot React sungguhan, seperti aslinya.
  const hookGuru = (hasil) => `import { useState } from 'react';
    export default () => { const [nilai] = useState(() => (${hasil})); globalThis.__uji.hookGuru += 1; return nilai; };`;
  ({ tata: { default: FullLayout } } = await muatModulUji({ tata: 'src/layouts/full/FullLayout.jsx' }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };',
      'hooks/useKonteks$': 'export default () => {};',
      'hooks/usePemantauPortal$': 'export default () => {};',
      'useAksesLad$': hookGuru('{ boleh: false }'),
      'useStatusPiket$': hookGuru('{ data: undefined }'),
      'susunTemaAdmin\\.js$': 'export const susunTemaAdmin = (luar) => ({ ...luar, admin: { warna: { latarHalaman: "kertas" } } });',
      'theme/susunTema\\.js$': 'export const susunTema = () => ({ palette: { background: {} } });',
      '^react-helmet$': 'export function Helmet() { return null; }',
      // Kerangka lama tidak dirender di uji ini.
      'vertical/sidebar/Sidebar$': kosong('SidebarLama'),
      'vertical/header/Header$': kosong('HeaderLama'),
      'horizontal/header/Header$': kosong('HeaderMendatar'),
      'customizer/Customizer$': kosong('Customizer'),
      'navbar/Navbar$': kosong('Navbar'),
      'PenyediaPemilih$': kosong('PenyediaPemilih'),
    },
  }));
});
after(() => {
  Object.assign(globalThis, { window: semula.window, document: semula.document, IS_REACT_ACT_ENVIRONMENT: semula.act });
});

describe('persona berubah selagi halaman presensi terbuka', () => {
  for (const [nama, dari, ke] of [
    ['khusus presensi menjadi guru', KHUSUS, GURU], ['guru menjadi khusus presensi', GURU, KHUSUS],
    ['khusus presensi menjadi Arsip', KHUSUS, ARSIP], ['Arsip menjadi khusus presensi', ARSIP, KHUSUS],
    ['BK menjadi guru', BK, GURU], ['guru menjadi BK', GURU, BK],
    ['kepala sekolah menjadi khusus presensi', KEPSEK, KHUSUS], ['khusus presensi menjadi BK', KHUSUS, BK],
    ['khusus presensi menjadi kepala sekolah', KHUSUS, KEPSEK], ['kepala sekolah mendapat persona guru', KEPSEK, KEPSEK_GURU],
    ['kepala sekolah kehilangan persona guru', KEPSEK_GURU, KEPSEK], ['BK menjadi kepala sekolah', BK, KEPSEK],
    ['kepala sekolah menjadi BK', KEPSEK, BK],
    ['BK mendapat persona Waka', BK, WAKA], ['Waka menjadi BK', WAKA, BK], ['BK menjadi kepala jurusan', BK, KAJUR],
    ['kepala jurusan menjadi khusus presensi', KAJUR, KHUSUS], ['khusus presensi menjadi kepala jurusan', KHUSUS, KAJUR],
    ['kepala jurusan mendapat persona guru', KAJUR, akun('kepala_jurusan', 'guru_mapel', 'presensi_pegawai')],
  ]) {
    it(`${nama}: kerangka dipasang ulang tanpa galat urutan hook`, async (t) => {
      const galat = [];
      t.mock.method(console, 'error', (...isi) => galat.push(isi.join(' ')));
      const uji = {
        state: { user: dari, customizer: {} }, location: { pathname: PRESENSI }, hookGuru: 0,
        // Menu Waka menanyakan dukungan server lewat useQueries.
        useQuery: () => ({ data: undefined }),
      };
      globalThis.__uji = uji;
      const wadah = {
        nodeType: 1, nodeName: 'DIV', tagName: 'DIV', ownerDocument: globalThis.document, textContent: '',
        namespaceURI: 'http://www.w3.org/1999/xhtml', addEventListener() {}, removeEventListener() {},
      };
      const akar = createRoot(wadah, { onUncaughtError: (e) => galat.push(String(e)) });
      await React.act(async () => akar.render(React.createElement(FullLayout)));
      const sebelum = uji.hookGuru;
      // Semua menu kecuali milik akun khusus presensi memakai hook tiruan ini.
      const berhook = (user) => user !== KHUSUS;
      assert.equal(sebelum > 0, berhook(dari), 'kontrol positif: menu awal');
      uji.state = { ...uji.state, user: ke };
      await React.act(async () => akar.render(React.createElement(FullLayout)));
      assert.deepEqual(galat, []);
      assert.equal(uji.hookGuru > sebelum, berhook(ke), 'menu sesudah berubah');
      await React.act(async () => akar.unmount());
    });
  }
});
