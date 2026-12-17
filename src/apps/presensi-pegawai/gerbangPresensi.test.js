// FIT-W butir 1: gerbang rute presensi. Yang dipakai sungguhan: Router.jsx (susunan rute asli dan matchRoutes), pagar rute,
// userSlice dengan store Redux nyata, pemilih sekolahSesi, dan kedua komponen gerbang. Halaman presensi, MUI, dan klien
// HTTP ditiru; klien HTTP mencatat setiap permintaan sehingga "tanpa GET" dibuktikan, bukan diasumsikan.
import { Buffer } from 'node:buffer';
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { matchRoutes } from 'react-router-dom';
import { cariNama, cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { fiturAktifDiketahui, fiturDinyatakanMati, pilihPresensiDinyatakanMati } from '../../utils/sekolahSesi.js';
import {
  INFO_SANDI_PRESENSI_SAJA, JALUR_PORTAL_PRESENSI, PESAN_STATUS_GAGAL, PESAN_STATUS_MASIH_MATI, PESAN_STATUS_TIDAK_PASTI, tujuanKembaliGerbang,
} from './gerbangPresensi.js';

const jwt = (isi) => `x.${Buffer.from(JSON.stringify(isi)).toString('base64url')}.y`;
const TOKEN = jwt({ userId: 7, exp: 4102444800 });
const TOKEN_SAJA = jwt({ userId: 7, exp: 4102444800, aksesPresensiWeb: 'SAJA' });
const TOKEN_TAMBAHAN = jwt({ userId: 7, exp: 4102444800, aksesPresensiWeb: 'TAMBAHAN' });

const SEKOLAH = { sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs' };
const persona = (...kode) => kode.map((k) => ({ kode: k }));

let m;
let klienKueri;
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
  klienKueri = new QueryClient();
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
  globalThis.__uji = { state: toko.getState(), location: { pathname, search: '' }, dispatch: toko.dispatch, queryClient: klienKueri, useQuery: () => ({ data: undefined, isLoading: false }) };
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

const semuaTombol = (panel) => cariSemua(panel, (_el, n) => n === 'Button');
/** Tombol dengan teks tepat; tautan jalan kembali dikenali dari prop `to`. */
const tombol = (panel, teks) => semuaTombol(panel).find((b) => teksPohon(b).trim() === teks);
const tautan = (panel) => semuaTombol(panel).find((b) => b.props.to !== undefined);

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
  });
});

describe('larik fitur DIKETAHUI vs TIDAK DIKETAHUI (FITUR-W): respons parsial tidak memblokir gerbang', () => {
  const kasus = [
    ['kepala sekolah', KEPALA, { daftarPersona: persona('kepala_sekolah', 'presensi_pegawai') }],
    ['staf dengan portal lain', STAF, { daftarPersona: persona('guru_mapel', 'presensi_pegawai') }],
    ['staf, rute riwayat', STAF_RIWAYAT, { daftarPersona: persona('guru_mapel', 'presensi_pegawai') }],
  ];
  /** Login sekolah tanpa bidang fiturAktif sama sekali (versi backend campuran). */
  const loginParsial = (akun) => buatSesi({ ...akun, sekolah: { ...SEKOLAH } });

  for (const [nama, jalur, akun] of kasus) {
    it(`${nama}: login dengan sekolahNama tetapi TANPA fiturAktif tidak diblokir, dan penandanya tidak diketahui`, () => {
      const toko = loginParsial(akun);
      assert.equal(toko.getState().user.fiturAktifDiketahui, false);
      assert.equal(fiturAktifDiketahui(toko.getState().user), false);
      assert.equal(pilihPresensiDinyatakanMati(toko.getState()), false);
      assert.equal(buka(toko, jalur).panel, null);
    });

    it(`${nama}: login dengan fiturAktif null atau bukan larik tidak diblokir`, () => {
      [null, 'presensi_pegawai', { 0: 'x' }, 5].forEach((nilai) => {
        const toko = buatSesi({ ...akun, sekolah: { ...SEKOLAH, fiturAktif: nilai } });
        assert.equal(toko.getState().user.fiturAktifDiketahui, false, `nilai ${JSON.stringify(nilai)}`);
        assert.equal(buka(toko, jalur).panel, null, `nilai ${JSON.stringify(nilai)}`);
      });
    });

    it(`${nama}: konteks (setDataSekolah dan setKonteks) dengan sekolahNama tanpa fiturAktif tidak memblokir`, () => {
      for (const aksi of [m.usr.setDataSekolah, m.usr.setKonteks]) {
        const toko = buatSesi({ ...akun });
        toko.dispatch(aksi({ ...SEKOLAH }));
        assert.equal(toko.getState().user.sekolahNama, 'MTs Contoh');
        assert.equal(toko.getState().user.fiturAktifDiketahui, false);
        assert.equal(buka(toko, jalur).panel, null);
      }
    });

    it(`${nama}: larik kosong eksplisit memblokir; larik berisi presensi membuka; larik tanpa presensi memblokir`, () => {
      const kosong = buatSesi({ ...akun, sekolah: { ...SEKOLAH, fiturAktif: [] } });
      assert.equal(kosong.getState().user.fiturAktifDiketahui, true);
      assert.ok(buka(kosong, jalur).panel);
      assert.equal(buka(buatSesi({ ...akun, sekolah: { ...SEKOLAH, fiturAktif: ['presensi_pegawai'] } }), jalur).panel, null);
      assert.ok(buka(buatSesi({ ...akun, sekolah: { ...SEKOLAH, fiturAktif: ['lad'] } }), jalur).panel);
    });

    it(`${nama}: konteks berlarik mengubah tidak diketahui menjadi diketahui, dan sebaliknya konteks parsial tidak mencabutnya`, () => {
      const toko = loginParsial(akun);
      assert.equal(buka(toko, jalur).panel, null);
      toko.dispatch(m.usr.setKonteks({ ...SEKOLAH, fiturAktif: [] }));
      assert.equal(toko.getState().user.fiturAktifDiketahui, true);
      assert.ok(buka(toko, jalur).panel, 'larik kosong eksplisit dari konteks memblokir');
      toko.dispatch(m.usr.setKonteks({ ...SEKOLAH }));
      assert.ok(buka(toko, jalur).panel, 'respons parsial berikutnya mengabaikan bidang yang tidak ada, status tetap diketahui');
      toko.dispatch(m.usr.setDataSekolah({ fiturAktif: ['presensi_pegawai'] }));
      assert.equal(buka(toko, jalur).panel, null);
    });

    it(`${nama}: konteks dengan fiturAktif null sesudah diketahui menjadikannya tidak diketahui, gerbang tidak memblokir`, () => {
      const toko = buatSesi({ ...akun, sekolah: { ...SEKOLAH, fiturAktif: [] } });
      assert.ok(buka(toko, jalur).panel);
      toko.dispatch(m.usr.setKonteks({ ...SEKOLAH, fiturAktif: null }));
      assert.equal(toko.getState().user.fiturAktifDiketahui, false);
      assert.deepEqual(toko.getState().user.fiturAktif, []);
      assert.equal(buka(toko, jalur).panel, null);
    });
  }

  it('objek tanpa penanda (snapshot dan fixture lama) memakai semantik sebelumnya: larik berarti diketahui', () => {
    assert.equal(fiturDinyatakanMati({ ...SEKOLAH, fiturAktif: [] }, 'presensi_pegawai'), true);
    assert.equal(fiturDinyatakanMati({ ...SEKOLAH, fiturAktif: [], fiturAktifDiketahui: undefined }, 'presensi_pegawai'), true);
    assert.equal(fiturDinyatakanMati({ ...SEKOLAH, fiturAktif: [], fiturAktifDiketahui: true }, 'presensi_pegawai'), true);
  });

  it('penanda false menahan pernyataan mati walau larik ada dan sekolah diketahui', () => {
    assert.equal(fiturDinyatakanMati({ ...SEKOLAH, fiturAktif: [], fiturAktifDiketahui: false }, 'presensi_pegawai'), false);
    assert.equal(fiturDinyatakanMati({ ...SEKOLAH, fiturAktif: ['lad'], fiturAktifDiketahui: false }, 'presensi_pegawai'), false);
    assert.equal(pilihPresensiDinyatakanMati({ user: { ...SEKOLAH, fiturAktif: [], fiturAktifDiketahui: false } }), false);
  });

  it('pemakai gerbang membaca lewat pemilih sekolahSesi, bukan larik mentah', async () => {
    const { readFileSync } = await import('node:fs');
    for (const berkas of ['GerbangFiturPresensi.jsx', 'gerbangPresensi.js']) {
      const sumber = readFileSync(new URL(`./${berkas}`, import.meta.url), 'utf8');
      assert.doesNotMatch(sumber, /(user|state)\??\.fiturAktif\b|adaFiturAktif\(/, `${berkas} tidak boleh membaca larik langsung`);
    }
    const gerbang = readFileSync(new URL('./GerbangFiturPresensi.jsx', import.meta.url), 'utf8');
    assert.match(gerbang, /useSelector\(pilihPresensiDinyatakanMati\)/);
  });
});

describe('susunan rute: setiap rute presensi dan rute ganti sandi lewat gerbangnya', () => {
  it('rute presensi kepala dan portal pegawai memuat GerbangFiturPresensi, rute pengaturan admin tidak, ganti sandi memuat GerbangGantiSandiAkun', () => {
    const toko = buatSesi({ role: 'admin sekolah', sekolah: { ...SEKOLAH, fiturAktif: ['presensi_pegawai'] } });
    assert.equal(buka(toko, ADMIN).gerbangDitemui, 0, 'pengaturan admin terbuka walau sakelar mati');
    for (const jalur of [KEPALA, STAF, STAF_RIWAYAT]) {
      const { gerbangDitemui, panel } = buka(toko, jalur);
      assert.equal(gerbangDitemui, 1, `${jalur} harus punya tepat satu gerbang fitur`);
      assert.equal(panel, null, `${jalur} fitur menyala harus lolos`);
    }
    assert.equal(buka(toko, SANDI).gerbangDitemui, 1);
  });
});

describe('akses langsung ke rute presensi, tiga persona', () => {
  const kasus = [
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
      assert.equal(tautan(panel).props.to, tujuan);
      assert.ok(tombol(panel, 'Muat ulang status'), 'sesi biasa boleh memuat ulang status lewat konteks');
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

  it('admin sekolah: pengaturan tidak dipagari walau fiturAktif [] pada sekolah diketahui', () => {
    const { panel } = buka(buatSesi({ role: 'admin sekolah', sekolah: { ...SEKOLAH, fiturAktif: [] } }), ADMIN);
    assert.equal(panel, null);
  });

  it('sesi presensi terbatas (SAJA): penjelasan konteks terbatas, tanpa "Muat ulang status", tombol Masuk kembali memanggil logout', () => {
    const toko = buatSesi({ daftarPersona: persona('presensi_pegawai'), accessToken: TOKEN_SAJA, sekolah: { ...SEKOLAH, fiturAktif: [] } });
    const { panel } = buka(toko, STAF);
    assert.ok(teksPohon(panel).includes('Sesi presensi tidak dapat memuat ulang status fitur'));
    assert.equal(tombol(panel, 'Muat ulang status'), undefined);
    assert.equal(tautan(panel), undefined, 'tidak ada portal lain');
    tombol(panel, 'Masuk kembali').props.onClick();
    assert.equal(keluarDipanggil, 1);
  });

  it('sesi biasa tanpa portal lain: tombol Keluar sebagai jalan kembali', () => {
    const toko = buatSesi({ daftarPersona: persona('presensi_pegawai'), accessToken: TOKEN_TAMBAHAN, sekolah: { ...SEKOLAH, fiturAktif: [] } });
    const { panel } = buka(toko, STAF);
    tombol(panel, 'Keluar').props.onClick();
    assert.equal(keluarDipanggil, 1);
  });

  it('sakelar berubah saat sesi berjalan: konteks baru menimpa fiturAktif dan panel muncul atau hilang tanpa muat ulang', () => {
    const toko = buatSesi({ daftarPersona: persona('kepala_sekolah'), sekolah: { ...SEKOLAH, fiturAktif: [] } });
    assert.ok(buka(toko, KEPALA).panel);
    toko.dispatch(m.usr.setDataSekolah({ ...SEKOLAH, fiturAktif: ['presensi_pegawai'] }));
    assert.equal(buka(toko, KEPALA).panel, null);
    toko.dispatch(m.usr.setDataSekolah({ ...SEKOLAH, fiturAktif: [] }));
    assert.ok(buka(toko, KEPALA).panel);
  });

  it('panel memakai teks baku: tanpa "Anda", tanpa "siswa", tanpa em dash', () => {
    const { panel } = buka(buatSesi({ daftarPersona: persona('kepala_sekolah'), sekolah: { ...SEKOLAH, fiturAktif: [] } }), KEPALA);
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
  const jalankan = (toko) => {
    pasang(toko, SANDI);
    const el = matchRoutes(m.rute.default, SANDI).at(-1).route.element;
    assert.equal(namaElemen(el), 'GerbangGantiSandiAkun');
    return { el, hasil: renderDangkal(el.type, el.props).render() };
  };

  it('klaim SAJA: pengalihan otomatis (replace) ke portal presensi dengan penanda penjelasan; formulir tidak dipasang', () => {
    const { el, hasil } = jalankan(buatSesi({ daftarPersona: persona('presensi_pegawai'), accessToken: TOKEN_SAJA }));
    assert.equal(namaElemen(hasil), 'Navigate');
    assert.equal(hasil.props.to, JALUR_PORTAL_PRESENSI);
    assert.equal(hasil.props.replace, true);
    assert.deepEqual(hasil.props.state, { info: INFO_SANDI_PRESENSI_SAJA });
    assert.equal(cariSemua(hasil, (x) => x === el.props.children).length, 0, 'formulir tidak ikut dipasang');
    assert.deepEqual(permintaan, []);
  });

  it('tujuan pengalihan bukan rute yang mengalihkan kembali (tanpa loop): portal presensi tidak melewati gerbang sandi', () => {
    const rantai = matchRoutes(m.rute.default, JALUR_PORTAL_PRESENSI).map((c) => (c.route.element ? namaElemen(c.route.element) : ''));
    assert.ok(!rantai.includes('GerbangGantiSandiAkun'));
  });

  it('klaim TAMBAHAN, tanpa klaim, token tak terbaca, dan state kosong: formulir tetap dipasang', () => {
    for (const accessToken of [TOKEN_TAMBAHAN, TOKEN]) {
      const { el, hasil } = jalankan(buatSesi({ accessToken }));
      assert.ok(lolos(el, hasil), accessToken);
    }
    const { el } = jalankan(buatSesi());
    globalThis.__uji.state = { user: { accessToken: 'bukan-jwt' } };
    assert.ok(lolos(el, renderDangkal(el.type, el.props).render()));
    globalThis.__uji.state = { user: {} };
    assert.ok(lolos(el, renderDangkal(el.type, el.props).render()));
  });
});

describe('InfoPengalihan di tujuan pengalihan', () => {
  let info;
  before(async () => { info = await muatModulUji({ komponen: 'src/apps/presensi-pegawai/InfoPengalihan.jsx' }); });
  const pasangInfo = (state) => {
    const navigasi = [];
    globalThis.__uji = { location: { pathname: JALUR_PORTAL_PRESENSI, search: '', state }, navigate: (...a) => navigasi.push(a) };
    return { layar: renderDangkal(info.komponen.default), navigasi };
  };

  it('state dari pengalihan sandi: penjelasan tampil sekali dan state dibuang dari riwayat (replace)', () => {
    const { layar, navigasi } = pasangInfo({ info: INFO_SANDI_PRESENSI_SAJA });
    const alert = cariNama(layar.render(), 'Alert');
    assert.ok(teksPohon(alert).includes('Ganti password belum tersedia di sesi presensi'));
    assert.deepEqual(navigasi, [[JALUR_PORTAL_PRESENSI, { replace: true, state: null }]]);
    layar.bongkar();
  });

  it('tanpa state atau penanda lain: tidak ada penjelasan dan tidak ada navigasi', () => {
    for (const state of [undefined, null, {}, { info: 'lain' }]) {
      const { layar, navigasi } = pasangInfo(state);
      assert.equal(cariNama(layar.render(), 'Alert'), null, JSON.stringify(state));
      assert.equal(navigasi.length, state?.info ? 1 : 0);
      layar.bongkar();
    }
  });
});

/**
 * Rantai rute lengkap untuk `pathname`: setiap pagar (ProtectedRoute asli, gerbang fitur, gerbang sandi) dievaluasi
 * berurutan seperti React Router. Hasil: `halaman`, `alih` (Navigate, dengan `ke` dan pagar yang mengalihkan), atau `panel`.
 */
function rantai(toko, pathname) {
  pasang(toko, pathname);
  const cocok = matchRoutes(m.rute.default, pathname);
  assert.ok(cocok && cocok.at(-1).route.path !== '*', `rute ${pathname} tidak terdaftar`);
  const urutan = [];
  for (const { route } of cocok) {
    const nama = route.element ? namaElemen(route.element) : '';
    if (!['ProtectedRoute', 'GerbangFiturPresensi'].includes(nama)) continue;
    urutan.push(nama);
    const hasil = renderDangkal(route.element.type, route.element.props).render();
    const nm = namaElemen(hasil);
    if (nm === 'Navigate') return { akhir: 'alih', ke: hasil.props.to, pagar: nama, urutan };
    if (nm === 'Outlet' || hasil === route.element.props.children) continue;
    return { akhir: 'panel', panel: hasil, pagar: nama, urutan };
  }
  return { akhir: 'halaman', urutan };
}

describe('rantai rute portal presensi: autentikasi, peran, gerbang fitur, persona', () => {
  const GURU_GANDA = persona('guru_mapel', 'presensi_pegawai');
  const GURU_SAJA = persona('guru_mapel');
  const mati = { ...SEKOLAH, fiturAktif: [] };
  const hidup = { ...SEKOLAH, fiturAktif: ['presensi_pegawai'] };

  it('urutan pagar pada rute asli: ProtectedRoute (peran), gerbang fitur, ProtectedRoute (persona)', () => {
    const r = rantai(buatSesi({ daftarPersona: GURU_GANDA, sekolah: hidup }), STAF);
    assert.deepEqual(r.urutan, ['ProtectedRoute', 'GerbangFiturPresensi', 'ProtectedRoute']);
    assert.equal(r.akhir, 'halaman');
    assert.equal(rantai(buatSesi({ daftarPersona: GURU_GANDA, sekolah: hidup }), STAF_RIWAYAT).akhir, 'halaman');
  });

  it('fitur mati dengan persona presensi masih ada: panel (bukan halaman data)', () => {
    const r = rantai(buatSesi({ daftarPersona: GURU_GANDA, sekolah: mati }), STAF);
    assert.equal(r.akhir, 'panel');
    assert.equal(r.pagar, 'GerbangFiturPresensi');
    assert.deepEqual(permintaan, []);
  });

  it('fitur mati dan persona presensi ikut hilang (guru berpersona ganda): panel dengan jalan kembali ke portal guru, TIDAK dialihkan diam-diam', () => {
    const r = rantai(buatSesi({ daftarPersona: GURU_SAJA, sekolah: mati }), STAF);
    assert.equal(r.akhir, 'panel', JSON.stringify({ akhir: r.akhir, ke: r.ke }));
    assert.equal(r.pagar, 'GerbangFiturPresensi');
    assert.equal(tautan(r.panel).props.to, '/dashboard/guru-sekolah');
    assert.ok(tombol(r.panel, 'Muat ulang status'));
    assert.equal(rantai(buatSesi({ daftarPersona: GURU_SAJA, sekolah: mati }), STAF_RIWAYAT).akhir, 'panel');
  });

  it('fitur dinyalakan: panel hilang dan halaman terbuka (persona ada); persona tidak ada tetap dialihkan oleh pagar persona', () => {
    const toko = buatSesi({ daftarPersona: GURU_GANDA, sekolah: mati });
    assert.equal(rantai(toko, STAF).akhir, 'panel');
    toko.dispatch(m.usr.setDataSekolah({ ...SEKOLAH, fiturAktif: ['presensi_pegawai'] }));
    assert.equal(rantai(toko, STAF).akhir, 'halaman');
    const tanpaPersona = rantai(buatSesi({ daftarPersona: GURU_SAJA, sekolah: hidup }), STAF);
    assert.equal(tanpaPersona.akhir, 'alih');
    assert.equal(tanpaPersona.ke, '/dashboard/guru-sekolah');
    assert.equal(tanpaPersona.pagar, 'ProtectedRoute');
  });

  it('akun tanpa hak: tanpa token ke login, peran bukan pegawai ke forbidden, keduanya SEBELUM gerbang fitur (panel tidak bocor)', () => {
    const tanpaToken = rantai(buatSesi({ accessToken: TOKEN, daftarPersona: GURU_GANDA, sekolah: mati }), STAF);
    assert.equal(tanpaToken.akhir, 'panel');
    const toko = buatSesi({ daftarPersona: GURU_GANDA, sekolah: mati });
    toko.dispatch(m.usr.clearUser());
    const keluar = rantai(toko, STAF);
    assert.equal(keluar.akhir, 'alih');
    assert.equal(keluar.ke, '/login');
    assert.equal(keluar.urutan.length, 1, 'berhenti di pagar pertama');
    const admin = rantai(buatSesi({ role: 'admin sekolah', sekolah: mati }), STAF);
    assert.equal(admin.akhir, 'alih');
    assert.equal(admin.ke, '/forbidden');
    assert.equal(admin.urutan.length, 1);
  });

  it('konteks kosong (server lama, sekolah null): gerbang tidak memblokir, pagar persona memutuskan', () => {
    assert.equal(rantai(buatSesi({ daftarPersona: GURU_GANDA }), STAF).akhir, 'halaman');
    const tanpaPersona = rantai(buatSesi({ daftarPersona: GURU_SAJA }), STAF);
    assert.equal(tanpaPersona.akhir, 'alih');
    assert.equal(tanpaPersona.ke, '/dashboard/guru-sekolah');
    const kosong = rantai(buatSesi({ daftarPersona: [] }), STAF);
    assert.equal(kosong.akhir, 'alih');
    assert.equal(kosong.ke, '/forbidden');
  });
});

describe('tombol Muat ulang status memakai kueri konteks yang ada', () => {
  // Kunci konteks memuat id sekolah dari token (null untuk token uji tanpa klaim sekolah): ['konteks', userId, jalur, idSekolah].
  const kunci = (userId = 7) => ['konteks', userId, '/api/v1/konteks', null];

  /** Pengamat konteks nyata (seperti useKonteks di FullLayout) dengan pencatat GET; `tunda` menahan jawaban. */
  function pasangPengamat(tunda) {
    let gets = 0;
    const lepasan = [];
    const pengamat = new QueryObserver(klienKueri, {
      queryKey: kunci(),
      queryFn: async () => {
        gets += 1;
        if (tunda) await tunda();
        return { persona: [] };
      },
      staleTime: 60_000,
    });
    const batal = pengamat.subscribe(() => {});
    lepasan.push(batal);
    return { gets: () => gets, lepas: () => lepasan.forEach((fn) => fn()) };
  }

  it('klik ganda saat GET konteks sedang berjalan memakai GET yang sama (dedupe): total satu GET, lalu pesan status', async () => {
    const toko = buatSesi({ daftarPersona: persona('guru_mapel', 'presensi_pegawai'), sekolah: { ...SEKOLAH, fiturAktif: [] } });
    const { panel } = buka(toko, STAF);
    let selesai;
    const pengamat = pasangPengamat(() => new Promise((r) => { selesai = r; }));
    await new Promise((r) => { setTimeout(r, 5); });
    assert.equal(pengamat.gets(), 1, 'GET awal oleh useKonteks masih berjalan');
    const klik = tombol(panel, 'Muat ulang status').props.onClick;
    const a = klik();
    const b = klik();
    await new Promise((r) => { setTimeout(r, 5); });
    assert.equal(pengamat.gets(), 1, 'tidak ada GET tambahan: kueri yang berjalan dipakai bersama');
    selesai();
    await Promise.all([a, b]);
    assert.equal(pengamat.gets(), 1);
    pengamat.lepas();
  });

  it('sesudah jawaban datang, klik memicu tepat satu GET baru', async () => {
    const toko = buatSesi({ daftarPersona: persona('guru_mapel', 'presensi_pegawai'), sekolah: { ...SEKOLAH, fiturAktif: [] } });
    const { panel } = buka(toko, STAF);
    const pengamat = pasangPengamat();
    await new Promise((r) => { setTimeout(r, 5); });
    assert.equal(pengamat.gets(), 1);
    await tombol(panel, 'Muat ulang status').props.onClick();
    assert.equal(pengamat.gets(), 2);
    pengamat.lepas();
  });

  it('refetch dikirim ke kunci konteks akun ini (userId dan jalur biasa), bukan ke kunci lain', async () => {
    const toko = buatSesi({ daftarPersona: persona('guru_mapel', 'presensi_pegawai'), sekolah: { ...SEKOLAH, fiturAktif: [] } });
    const panggilan = [];
    klienKueri = { refetchQueries: async (...a) => { panggilan.push(a); } };
    const { panel } = buka(toko, STAF);
    await tombol(panel, 'Muat ulang status').props.onClick();
    assert.equal(panggilan.length, 1);
    assert.deepEqual(panggilan[0][0], { queryKey: kunci(7), exact: true });
    assert.deepEqual(panggilan[0][1], { cancelRefetch: false });
  });
});

describe('Muat ulang status: sukses dibedakan dari gagal atau dijeda', () => {
  const kunci = ['konteks', 7, '/api/v1/konteks', null];
  // onlineManager yang dipakai komponen adalah instans milik bundel uji (diekspos ujiKomponen.js).
  const inti = { onlineManager: { setOnline: (nilai) => (globalThis.__onlineManagerUji ?? []).forEach((om) => om.setOnline(nilai)) } };
  const jeda = () => new Promise((r) => { setTimeout(r, 5); });
  const putus = () => Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK' });

  const sesiMati = () => buatSesi({ daftarPersona: persona('guru_mapel', 'presensi_pegawai'), sekolah: { ...SEKOLAH, fiturAktif: [] } });
  const teksAlert = (panel) => cariSemua(panel, (el) => el.props?.role === 'alert').map((el) => teksPohon(el));
  const teksStatus = (panel) => cariSemua(panel, (el) => el.props?.role === 'status' && typeof el.props?.children === 'string').map((el) => el.props.children);

  /** Cache berisi status mati (data lama berhasil), pengamat nyata, dan satu respons jaringan yang gagal. */
  function pasangCache(perilakuGet) {
    let gets = 0;
    klienKueri.setQueryData(kunci, { persona: [], fiturAktif: [] });
    const pengamat = new QueryObserver(klienKueri, {
      queryKey: kunci,
      queryFn: async () => { gets += 1; return perilakuGet(gets); },
      staleTime: 60_000,
      retry: false,
    });
    const lepas = pengamat.subscribe(() => {});
    return { gets: () => gets, lepas, pengamat };
  }

  it('GET konteks gagal (jaringan): pesan gagal, BUKAN status sudah diperbarui; tombol coba lagi tersedia; pengamat berstatus error', async () => {
    const toko = sesiMati();
    const c = pasangCache(() => { throw putus(); });
    // Data cache berstatus basi agar pengamat tidak langsung mengambil sendiri.
    klienKueri.invalidateQueries({ queryKey: kunci, refetchType: 'none' });
    pasang(toko, STAF);
    const el = matchRoutes(m.rute.default, STAF).find((x) => namaElemen(x.route.element ?? {}) === 'GerbangFiturPresensi').route.element;
    const layar = renderDangkal(el.type, el.props);
    await tombol(layar.render(), 'Muat ulang status').props.onClick();
    const panel = layar.render();
    assert.equal(klienKueri.getQueryState(kunci).status, 'error', 'pengamat berstatus error');
    assert.equal(c.pengamat.getCurrentResult().status, 'error');
    assert.deepEqual(teksAlert(panel), [PESAN_STATUS_GAGAL]);
    assert.ok(!teksPohon(panel).includes(PESAN_STATUS_MASIH_MATI), 'tidak mengklaim status sudah diperbarui');
    assert.ok(tombol(panel, 'Coba lagi'), 'tombol coba lagi tetap tersedia');
    layar.bongkar();
    c.lepas();
  });

  it('komponen asli menyimpan hasil di state: sesudah gagal, label menjadi Coba lagi; sesudah sukses, pesan status diperbarui', async () => {
    const toko = sesiMati();
    let mode = 'gagal';
    const c = pasangCache(() => { if (mode === 'gagal') throw putus(); return { persona: [], fiturAktif: [] }; });
    klienKueri.invalidateQueries({ queryKey: kunci, refetchType: 'none' });
    pasang(toko, STAF);
    const el = matchRoutes(m.rute.default, STAF).find((x) => namaElemen(x.route.element ?? {}) === 'GerbangFiturPresensi').route.element;
    const layar = renderDangkal(el.type, el.props);
    await tombol(layar.render(), 'Muat ulang status').props.onClick();
    let panel = layar.render();
    assert.deepEqual(teksAlert(panel), [PESAN_STATUS_GAGAL]);
    assert.ok(tombol(panel, 'Coba lagi'), 'label berubah menjadi Coba lagi');
    mode = 'sukses';
    await tombol(panel, 'Coba lagi').props.onClick();
    panel = layar.render();
    assert.deepEqual(teksStatus(panel).filter((t) => t === PESAN_STATUS_MASIH_MATI), [PESAN_STATUS_MASIH_MATI]);
    assert.deepEqual(teksAlert(panel), []);
    assert.equal(c.gets(), 2, 'satu GET per klik (dedupe tetap)');
    layar.bongkar();
    c.lepas();
  });

  it('luring: refetch yang akan dijeda dilaporkan gagal seketika tanpa GET', async () => {
    const toko = sesiMati();
    const c = pasangCache(() => ({ persona: [] }));
    klienKueri.invalidateQueries({ queryKey: kunci, refetchType: 'none' });
    pasang(toko, STAF);
    const el = matchRoutes(m.rute.default, STAF).find((x) => namaElemen(x.route.element ?? {}) === 'GerbangFiturPresensi').route.element;
    const layar = renderDangkal(el.type, el.props);
    inti.onlineManager.setOnline(false);
    try {
      await tombol(layar.render(), 'Muat ulang status').props.onClick();
      assert.deepEqual(teksAlert(layar.render()), [PESAN_STATUS_GAGAL]);
      assert.equal(c.gets(), 0);
    } finally { inti.onlineManager.setOnline(true); }
    layar.bongkar();
    c.lepas();
  });

  it('tanpa pengamat konteks aktif (kueri tidak dimuat ulang): tidak diklaim berhasil', async () => {
    const toko = sesiMati();
    klienKueri.setQueryData(kunci, { persona: [] });
    pasang(toko, STAF);
    const el = matchRoutes(m.rute.default, STAF).find((x) => namaElemen(x.route.element ?? {}) === 'GerbangFiturPresensi').route.element;
    const layar = renderDangkal(el.type, el.props);
    await tombol(layar.render(), 'Muat ulang status').props.onClick();
    assert.deepEqual(teksAlert(layar.render()), [PESAN_STATUS_GAGAL]);
    layar.bongkar();
  });

  it('dedupe dipertahankan: klik ganda saat GET berjalan tetap satu GET, hasil sukses dilaporkan', async () => {
    const toko = sesiMati();
    let selesai;
    const c = pasangCache(() => new Promise((r) => { selesai = () => r({ persona: [], fiturAktif: [] }); }));
    await jeda();
    pasang(toko, STAF);
    const el = matchRoutes(m.rute.default, STAF).find((x) => namaElemen(x.route.element ?? {}) === 'GerbangFiturPresensi').route.element;
    const layar = renderDangkal(el.type, el.props);
    const klik = tombol(layar.render(), 'Muat ulang status').props.onClick;
    const a = klik();
    const b = klik();
    await jeda();
    selesai();
    await Promise.all([a, b]);
    assert.equal(c.gets(), 1);
    assert.deepEqual(teksStatus(layar.render()).filter((t) => t === PESAN_STATUS_MASIH_MATI), [PESAN_STATUS_MASIH_MATI]);
    layar.bongkar();
    c.lepas();
  });

  it('GET sukses TANPA larik fitur (server campuran): tidak mengklaim status diperbarui; pesan belum dapat dipastikan, coba lagi dan Masuk kembali', async () => {
    const toko = sesiMati();
    const c = pasangCache(() => ({ persona: [], sekolahNama: 'MTs Contoh' }));
    klienKueri.invalidateQueries({ queryKey: kunci, refetchType: 'none' });
    pasang(toko, STAF);
    const el = matchRoutes(m.rute.default, STAF).find((x) => namaElemen(x.route.element ?? {}) === 'GerbangFiturPresensi').route.element;
    const layar = renderDangkal(el.type, el.props);
    await tombol(layar.render(), 'Muat ulang status').props.onClick();
    const panel = layar.render();
    assert.equal(c.gets(), 1);
    assert.deepEqual(teksAlert(panel), [PESAN_STATUS_TIDAK_PASTI]);
    assert.equal(PESAN_STATUS_TIDAK_PASTI, 'Status fitur belum dapat dipastikan. Coba lagi nanti atau masuk kembali.');
    assert.ok(!teksPohon(panel).includes(PESAN_STATUS_MASIH_MATI), 'tidak mengklaim status sudah diperbarui');
    assert.ok(tombol(panel, 'Coba lagi'), 'tombol coba lagi');
    const masuk = tombol(panel, 'Masuk kembali');
    assert.ok(masuk, 'tombol Masuk kembali');
    masuk.props.onClick();
    assert.equal(keluarDipanggil, 1);
    layar.bongkar();
    c.lepas();
  });

  it('GET sukses dengan larik (bukti status): pesan sudah diperbarui, tanpa Masuk kembali tambahan', async () => {
    const toko = sesiMati();
    const c = pasangCache(() => ({ persona: [], fiturAktif: ['lad'] }));
    klienKueri.invalidateQueries({ queryKey: kunci, refetchType: 'none' });
    pasang(toko, STAF);
    const el = matchRoutes(m.rute.default, STAF).find((x) => namaElemen(x.route.element ?? {}) === 'GerbangFiturPresensi').route.element;
    const layar = renderDangkal(el.type, el.props);
    await tombol(layar.render(), 'Muat ulang status').props.onClick();
    const panel = layar.render();
    assert.deepEqual(teksStatus(panel).filter((t) => t === PESAN_STATUS_MASIH_MATI), [PESAN_STATUS_MASIH_MATI]);
    assert.deepEqual(teksAlert(panel), []);
    assert.equal(tombol(panel, 'Masuk kembali'), undefined);
    layar.bongkar();
    c.lepas();
  });

  it('sesi SAJA: hanya Masuk kembali, tanpa tombol muat ulang', () => {
    const toko = buatSesi({ daftarPersona: persona('presensi_pegawai'), accessToken: TOKEN_SAJA, sekolah: { ...SEKOLAH, fiturAktif: [] } });
    const { panel } = buka(toko, STAF);
    assert.ok(tombol(panel, 'Masuk kembali'));
    assert.equal(tombol(panel, 'Muat ulang status'), undefined);
  });
});
