// FIT-W butir 1: gerbang rute presensi. Yang dipakai sungguhan: Router.jsx (susunan rute asli dan matchRoutes), pagar rute,
// userSlice dengan store Redux nyata, pemilih sekolahSesi, dan kedua komponen gerbang. Halaman presensi, MUI, dan klien
// HTTP ditiru; klien HTTP mencatat setiap permintaan sehingga "tanpa GET" dibuktikan, bukan diasumsikan.
import { Buffer } from 'node:buffer';
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { configureStore } from '@reduxjs/toolkit';
import { matchRoutes } from 'react-router-dom';
import { cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { fiturDinyatakanMati, pilihPresensiDinyatakanMati } from '../../utils/sekolahSesi.js';
import {
  JALUR_PORTAL_PRESENSI, judulFiturMati, tujuanKembaliGerbang,
} from './gerbangPresensi.js';

const jwt = (isi) => `x.${Buffer.from(JSON.stringify(isi)).toString('base64url')}.y`;
const TOKEN = jwt({ userId: 7, exp: 4102444800 });
const TOKEN_SAJA = jwt({ userId: 7, exp: 4102444800, aksesPresensiWeb: 'SAJA' });
const TOKEN_TAMBAHAN = jwt({ userId: 7, exp: 4102444800, aksesPresensiWeb: 'TAMBAHAN' });

const SEKOLAH = { sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs' };
const persona = (...kode) => kode.map((k) => ({ kode: k }));

let m;
let permintaan;
let keluarDipanggil;
before(async () => {
  m = await muatModulUji({ rute: 'src/routes/Router.jsx', usr: 'src/store/apps/user/userSlice.js' }, {
    tiruan: {
      '^\\.\\./views/landing/routes$': 'export const landingRoutes = [];',
      '^\\.\\./(views|layouts)/': 'export default function Halaman() { return null; }',
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klienUji.get(...a) };',
      '(^|/)store/Store$': 'export const persistor = { purge: async () => {} };',
      'hooks/useLogout$': 'export default () => () => { globalThis.__keluarUji(); };',
      'useStatusWhatsapp$': 'export default () => ({ fiturNonaktif: false });',
    },
  });
});

beforeEach(() => {
  permintaan = [];
  keluarDipanggil = 0;
  globalThis.__klienUji = { get: async (...a) => { permintaan.push(a); return { data: {} }; } };
  globalThis.__keluarUji = () => { keluarDipanggil += 1; };
});

/** Store nyata dengan reducer pengguna asli. `sekolah` bernilai objek login ({ sekolahNama, bentukPendidikan, fiturAktif }). */
function buatSesi({ role = 'pegawai', daftarPersona, accessToken = TOKEN, sekolah = {} } = {}) {
  const toko = configureStore({ reducer: { user: m.usr.default } });
  toko.dispatch(m.usr.setUser({
    name: 'Uji', role, userId: 7, accessToken, deviceId: 'd1', daftarPersona, ...sekolah,
  }));
  return toko;
}

function pasang(toko, pathname) {
  globalThis.__uji = { state: toko.getState(), location: { pathname, search: '' }, dispatch: toko.dispatch, queryClient: { clear: () => {} } };
}

/**
 * Evaluasi gerbang pada rantai rute `pathname`: panel dari gerbang pertama yang menahan halaman, atau null bila semua
 * gerbang meloloskan. Pagar ProtectedRoute dilewati (sesi uji sah); yang diuji hanya gerbang fitur dan sandi.
 */
function buka(toko, pathname) {
  pasang(toko, pathname);
  const cocok = matchRoutes(m.rute.default, pathname);
  assert.ok(cocok && cocok.at(-1).route.path !== '*', `rute ${pathname} tidak terdaftar`);
  let gerbangDitemui = 0;
  for (const { route } of cocok) {
    const nama = route.element ? namaElemen(route.element) : '';
    if (nama === 'GerbangFiturPresensi' || nama === 'GerbangGantiSandiAkun') {
      gerbangDitemui += 1;
      const hasil = renderDangkal(route.element.type, route.element.props).render();
      if (!lolos(route.element, hasil)) return { panel: hasil, gerbangDitemui };
    }
  }
  return { panel: null, gerbangDitemui };
}

/** Gerbang meloloskan: hasilnya anak yang dibungkus (rujukan sama) atau `Outlet` bagi gerbang tata letak. */
const lolos = (elemenGerbang, hasil) => hasil === elemenGerbang.props.children || namaElemen(hasil) === 'Outlet';

const tombol = (panel) => cariSemua(panel, (_el, n) => n === 'Button')[0];

const ADMIN = '/dashboard/admin-sekolah/presensi-pegawai';
const KEPALA = '/dashboard/kepala-sekolah/kehadiran-pegawai';
const STAF = '/dashboard/presensi-pegawai';
const STAF_RIWAYAT = '/dashboard/presensi-pegawai/riwayat';
const SANDI = '/akun/ganti-password';

describe('fiturDinyatakanMati: hanya menyatakan mati bila sesi benar-benar tahu', () => {
  it('sekolah diketahui dan kunci tidak ada: mati; kunci ada: tidak mati', () => {
    assert.equal(fiturDinyatakanMati({ ...SEKOLAH, fiturAktif: [] }, 'presensi_pegawai'), true);
    assert.equal(fiturDinyatakanMati({ ...SEKOLAH, fiturAktif: ['lad'] }, 'presensi_pegawai'), true);
    assert.equal(fiturDinyatakanMati({ ...SEKOLAH, fiturAktif: ['lad', 'presensi_pegawai'] }, 'presensi_pegawai'), false);
  });

  it('nama saja atau bentuk saja sudah cukup untuk menyatakan sekolah diketahui', () => {
    assert.equal(fiturDinyatakanMati({ sekolahNama: 'MTs Contoh', fiturAktif: [] }, 'presensi_pegawai'), true);
    assert.equal(fiturDinyatakanMati({ bentukPendidikan: 'MTs', fiturAktif: [] }, 'presensi_pegawai'), true);
  });

  it('server lama, sekolah null, konteks kosong, larik hilang atau bukan larik: TIDAK menyatakan mati', () => {
    assert.equal(fiturDinyatakanMati({ sekolahNama: null, bentukPendidikan: null, fiturAktif: [] }, 'presensi_pegawai'), false);
    assert.equal(fiturDinyatakanMati({ fiturAktif: [] }, 'presensi_pegawai'), false);
    assert.equal(fiturDinyatakanMati({ ...SEKOLAH }, 'presensi_pegawai'), false);
    assert.equal(fiturDinyatakanMati({ ...SEKOLAH, fiturAktif: null }, 'presensi_pegawai'), false);
    assert.equal(fiturDinyatakanMati({ ...SEKOLAH, fiturAktif: 'presensi_pegawai' }, 'presensi_pegawai'), false);
    assert.equal(fiturDinyatakanMati({ sekolahNama: '  ', bentukPendidikan: '', fiturAktif: [] }, 'presensi_pegawai'), false);
    assert.equal(fiturDinyatakanMati(null, 'presensi_pegawai'), false);
    assert.equal(fiturDinyatakanMati(undefined, 'presensi_pegawai'), false);
    assert.equal(pilihPresensiDinyatakanMati({}), false);
    assert.equal(pilihPresensiDinyatakanMati(undefined), false);
  });
});

describe('tujuanKembaliGerbang', () => {
  it('admin dan kepala kembali ke dashboard portalnya; label kepala mengikuti bentuk pendidikan', () => {
    const admin = { role: 'admin sekolah', bentukPendidikan: 'SMA' };
    assert.deepEqual(tujuanKembaliGerbang(admin, 'admin-sekolah'), { path: '/dashboard/admin-sekolah', label: 'Kembali ke Admin Sekolah' });
    const kepala = { role: 'pegawai', bentukPendidikan: 'MTs', daftarPersona: persona('kepala_sekolah') };
    assert.deepEqual(tujuanKembaliGerbang(kepala, 'kepala-sekolah'), { path: '/dashboard/kepala-sekolah', label: 'Kembali ke Kepala Madrasah' });
  });

  it('staf kembali ke portal lain bila ada; hanya presensi: null', () => {
    const rangkap = { role: 'pegawai', daftarPersona: persona('guru_mapel', 'presensi_pegawai') };
    assert.equal(tujuanKembaliGerbang(rangkap, 'presensi-pegawai').path, '/dashboard/guru-sekolah');
    assert.equal(tujuanKembaliGerbang({ role: 'pegawai', daftarPersona: persona('presensi_pegawai') }, 'presensi-pegawai'), null);
  });

  it('portal asal yang tidak dipegang akun: null (tidak mengarang tujuan)', () => {
    assert.equal(tujuanKembaliGerbang({ role: 'pegawai', daftarPersona: persona('guru_mapel') }, 'kepala-sekolah'), null);
    assert.equal(judulFiturMati('admin-sekolah'), 'Presensi pegawai belum diaktifkan untuk sekolah ini');
    assert.equal(judulFiturMati('kepala-sekolah'), 'Presensi belum diaktifkan di sekolah ini');
  });
});

describe('susunan rute: setiap rute presensi dan rute ganti sandi lewat gerbangnya', () => {
  it('empat rute presensi memuat GerbangFiturPresensi dan ganti sandi memuat GerbangGantiSandiAkun', () => {
    const toko = buatSesi({ role: 'admin sekolah', sekolah: { ...SEKOLAH, fiturAktif: ['presensi_pegawai'] } });
    for (const jalur of [ADMIN, KEPALA, STAF, STAF_RIWAYAT]) {
      const { gerbangDitemui, panel } = buka(toko, jalur);
      assert.equal(gerbangDitemui, 1, `${jalur} harus punya tepat satu gerbang fitur`);
      assert.equal(panel, null, `${jalur} fitur menyala harus lolos`);
    }
    assert.equal(buka(toko, SANDI).gerbangDitemui, 1);
  });
});

describe('akses langsung ke rute presensi, tiga persona', () => {
  const kasus = [
    ['admin sekolah', ADMIN, { role: 'admin sekolah' }, 'Presensi pegawai belum diaktifkan untuk sekolah ini', '/dashboard/admin-sekolah'],
    ['kepala sekolah', KEPALA, { daftarPersona: persona('kepala_sekolah', 'presensi_pegawai') }, 'Presensi belum diaktifkan di sekolah ini', '/dashboard/kepala-sekolah'],
    ['staf dengan portal lain', STAF, { daftarPersona: persona('guru_mapel', 'presensi_pegawai') }, 'Presensi belum diaktifkan di sekolah ini', '/dashboard/guru-sekolah'],
    ['staf, rute riwayat', STAF_RIWAYAT, { daftarPersona: persona('guru_mapel', 'presensi_pegawai') }, 'Presensi belum diaktifkan di sekolah ini', '/dashboard/guru-sekolah'],
  ];

  for (const [nama, jalur, akun, judul, tujuan] of kasus) {
    it(`${nama}: fiturAktif [] pada sekolah diketahui menampilkan panel dan jalan kembali, tanpa GET`, () => {
      const toko = buatSesi({ ...akun, sekolah: { ...SEKOLAH, fiturAktif: [] } });
      const { panel } = buka(toko, jalur);
      assert.ok(panel, 'panel fitur tidak aktif');
      const teks = teksPohon(panel);
      assert.ok(teks.includes(judul), teks);
      assert.ok(teks.includes('belum dinyalakan'), teks);
      assert.equal(tombol(panel).props.to, tujuan);
      assert.deepEqual(permintaan, [], 'halaman tidak dipasang, jadi tidak ada GET');
    });

    it(`${nama}: fiturAktif tanpa presensi_pegawai tetap diblokir; dengan presensi_pegawai dibuka`, () => {
      const tanpa = buka(buatSesi({ ...akun, sekolah: { ...SEKOLAH, fiturAktif: ['lad', 'sga'] } }), jalur);
      assert.ok(tanpa.panel);
      const dengan = buka(buatSesi({ ...akun, sekolah: { ...SEKOLAH, fiturAktif: ['lad', 'presensi_pegawai'] } }), jalur);
      assert.equal(dengan.panel, null);
    });

    it(`${nama}: konteks kosong dan server lama TIDAK diblokir (server memutuskan lewat 403)`, () => {
      // Konteks kosong: tanpa data sekolah sama sekali.
      assert.equal(buka(buatSesi({ ...akun }), jalur).panel, null);
      // Server lama: login tanpa bidang SS-1 sama sekali.
      assert.equal(buka(buatSesi({ ...akun, sekolah: { fiturAktif: undefined, sekolahNama: undefined } }), jalur).panel, null);
      // Sekolah null (mis. akun tanpa sekolah): nama dan bentuk null.
      assert.equal(buka(buatSesi({ ...akun, sekolah: { sekolahNama: null, bentukPendidikan: null, fiturAktif: [] } }), jalur).panel, null);
    });
  }

  it('staf yang hanya punya presensi: tidak ada tujuan lain, tombol Keluar memanggil logout', () => {
    const toko = buatSesi({ daftarPersona: persona('presensi_pegawai'), accessToken: TOKEN_SAJA, sekolah: { ...SEKOLAH, fiturAktif: [] } });
    const { panel } = buka(toko, STAF);
    const keluar = tombol(panel);
    assert.equal(keluar.props.to, undefined);
    assert.equal(teksPohon(keluar), 'Keluar');
    keluar.props.onClick();
    assert.equal(keluarDipanggil, 1);
  });

  it('sakelar berubah saat sesi berjalan: konteks baru menimpa fiturAktif dan panel muncul atau hilang tanpa muat ulang', () => {
    const toko = buatSesi({ role: 'admin sekolah', sekolah: { ...SEKOLAH, fiturAktif: [] } });
    assert.ok(buka(toko, ADMIN).panel);
    toko.dispatch(m.usr.setDataSekolah({ ...SEKOLAH, fiturAktif: ['presensi_pegawai'] }));
    assert.equal(buka(toko, ADMIN).panel, null);
    toko.dispatch(m.usr.setDataSekolah({ ...SEKOLAH, fiturAktif: [] }));
    assert.ok(buka(toko, ADMIN).panel);
  });

  it('panel memakai teks baku: tanpa "Anda", tanpa "siswa", tanpa em dash', () => {
    const { panel } = buka(buatSesi({ role: 'admin sekolah', sekolah: { ...SEKOLAH, fiturAktif: [] } }), ADMIN);
    assert.doesNotMatch(teksPohon(panel), /\bAnda\b|siswa|—/i);
  });
});

describe('403 FITUR_TIDAK_AKTIF dari server tetap ditangani halaman (sakelar berubah saat sesi berjalan)', () => {
  it('PanelGalat masih menampilkan keadaan fitur mati dari galat server', async () => {
    const panel = await muatModulUji({ p: 'src/apps/presensi-pegawai/PanelKeadaan.jsx' });
    const hasil = renderDangkal(panel.p.PanelGalat, {
      galat: { fiturMati: true, pesanPengguna: 'Fitur Presensi Pegawai belum diaktifkan untuk sekolah ini.' },
      judulFiturMati: 'Presensi belum diaktifkan di sekolah ini',
    }).render();
    const teks = teksPohon(hasil);
    assert.ok(teks.includes('Presensi belum diaktifkan di sekolah ini'));
    assert.ok(teks.includes('Fitur Presensi Pegawai belum diaktifkan untuk sekolah ini.'));
  });
});

describe('ganti sandi untuk sesi presensi terbatas', () => {
  it('klaim SAJA: formulir tidak dipasang, penjelasan dan tautan ke portal presensi', () => {
    const toko = buatSesi({ daftarPersona: persona('presensi_pegawai'), accessToken: TOKEN_SAJA });
    const { panel } = buka(toko, SANDI);
    assert.ok(panel, 'panel pengarah');
    const teks = teksPohon(panel);
    assert.ok(teks.includes('Sesi ini hanya untuk presensi pegawai'), teks);
    assert.equal(tombol(panel).props.to, JALUR_PORTAL_PRESENSI);
    assert.doesNotMatch(teks, /\bAnda\b|siswa|—/i);
    assert.deepEqual(permintaan, []);
  });

  it('klaim TAMBAHAN dan tanpa klaim: formulir tetap dipasang; token tak terbaca tidak melempar dan tidak memblokir', () => {
    for (const accessToken of [TOKEN_TAMBAHAN, TOKEN]) {
      assert.equal(buka(buatSesi({ accessToken }), SANDI).panel, null, accessToken);
    }
    pasang(buatSesi(), SANDI);
    globalThis.__uji.state = { user: { accessToken: 'bukan-jwt' } };
    const el = matchRoutes(m.rute.default, SANDI).at(-1).route.element;
    assert.ok(lolos(el, renderDangkal(el.type, el.props).render()));
    globalThis.__uji.state = { user: {} };
    assert.ok(lolos(el, renderDangkal(el.type, el.props).render()));
  });

  it('SAJA tidak menampilkan anak (formulir); persona lain menampilkannya', () => {
    const el = matchRoutes(m.rute.default, SANDI).at(-1).route.element;
    assert.equal(namaElemen(el), 'GerbangGantiSandiAkun');
    pasang(buatSesi({ accessToken: TOKEN_SAJA, daftarPersona: persona('presensi_pegawai') }), SANDI);
    const hasilSaja = renderDangkal(el.type, el.props).render();
    assert.ok(!lolos(el, hasilSaja));
    assert.equal(cariSemua(hasilSaja, (x) => x === el.props.children).length, 0, 'formulir tidak ikut dipasang');
    pasang(buatSesi({ accessToken: TOKEN, daftarPersona: persona('guru_mapel') }), SANDI);
    assert.ok(lolos(el, renderDangkal(el.type, el.props).render()));
  });
});
