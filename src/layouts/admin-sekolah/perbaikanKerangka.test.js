// Perbaikan temuan tinjauan kerangka admin (1 sampai 7). Perilaku komponen dijalankan dengan alat uji dangkal.
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { PESAN_DAFTAR_IZIN, opsiDaftarIzin, sesiAdminAktif } from '../../apps/admin-sekolah/opsiDaftarIzin.js';
import { KODE_SEMESTER_KOSONG } from '../../utils/semesterKosong.js';
import { menuDatar, susunHasil } from './pencarian.js';
import { sedangMengetik } from './pintasan.js';

const token = (exp) => `x.${btoa(JSON.stringify({ exp })).replace(/=+$/, '')}.y`;
const BERLAKU = token(4_000_000_000);
const HABIS = token(1);
const kosong = (nama) => `export default function ${nama}() { return null; }`;
const satu = (pohon, cocok) => cariSemua(pohon, cocok)[0];

describe('1: "/" tidak merampas fokus dari kontrol dan lapisan MUI', () => {
  const di = (leluhur) => ({ tagName: 'DIV', closest: (s) => (s.split(', ').includes(leluhur) ? {} : null) });

  it('Select, pemilih tanggal, drawer sementara, dan popover dikecualikan', () => {
    for (const leluhur of [
      '[role="combobox"]', '[role="spinbutton"]', '[role="textbox"]', '[role="searchbox"]', '[role="alertdialog"]',
      '[aria-modal="true"]', '.MuiModal-root', '.MuiDrawer-modal',
    ]) assert.equal(sedangMengetik(di(leluhur)), true, leluhur);
    assert.equal(sedangMengetik(di('[role="main"]')), false, 'kontrol positif: isi halaman biasa');
  });
});

describe('2: kueri daftar izin bersama', () => {
  const galat = (status, data = {}) => Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, data } });

  it('hanya sesi admin sekolah yang masih berlaku', () => {
    assert.equal(sesiAdminAktif({ role: 'admin sekolah', accessToken: BERLAKU }), true);
    assert.equal(sesiAdminAktif({ role: 'admin sekolah', accessToken: HABIS }), false);
    assert.equal(sesiAdminAktif({ role: 'admin sekolah' }), false);
    assert.equal(sesiAdminAktif({ role: 'pegawai', accessToken: BERLAKU }), false);
    assert.equal(sesiAdminAktif(undefined), false);
  });

  it('galat memakai kalimat halaman perizinan; libur semester tetap dikenali; tanpa ulang', async () => {
    for (const [jenis, halaman] of [['murid', 'perizinan-siswa/PerizinanSiswaList'], ['pegawai', 'perizinan-pegawai/PerizinanPegawaiList']]) {
      const opsi = opsiDaftarIzin({ get: async () => { throw galat(500); } }, jenis, true);
      assert.equal(opsi.retry, false);
      await assert.rejects(opsi.queryFn, { message: PESAN_DAFTAR_IZIN[jenis] });
      const sumber = readFileSync(new URL(`../../views/apps/admin-sekolah/${halaman}.jsx`, import.meta.url), 'utf8');
      assert.ok(sumber.includes(PESAN_DAFTAR_IZIN[jenis]), `${jenis}: kalimat sama dengan halaman`);
    }
    const semester = galat(400, { kode: KODE_SEMESTER_KOSONG });
    await assert.rejects(opsiDaftarIzin({ get: async () => { throw semester; } }, 'murid', true).queryFn, (e) => e === semester);
  });

  it('permintaan yang dimulai sidebar tidak membocorkan galat mentah ke halaman perizinan, dan hanya satu', async () => {
    let jumlah = 0;
    const klien = { get: async () => { jumlah += 1; throw galat(500); } };
    const qc = new QueryClient({ defaultOptions: { queries: { retry: 3, retryDelay: 1 } } });
    const sidebar = new QueryObserver(qc, opsiDaftarIzin(klien, 'murid', true));
    const lepas = sidebar.subscribe(() => {});
    // Halaman menumpang permintaan yang sedang berjalan dengan queryFn miliknya sendiri.
    const halaman = new QueryObserver(qc, { queryKey: ['perizinanSiswa'], queryFn: async () => { throw new Error('tidak dipakai'); } });
    const lepas2 = halaman.subscribe(() => {});
    while (qc.isFetching()) await new Promise((r) => globalThis.setImmediate(r));
    assert.equal(halaman.getCurrentResult().error.message, PESAN_DAFTAR_IZIN.murid);
    assert.equal(jumlah, 1);
    lepas();
    lepas2();
    qc.clear();
  });

  it('hitungan sidebar tidak meminta apa pun untuk token kedaluwarsa', async () => {
    const mod = await muatModulUji({ hook: 'src/layouts/admin-sekolah/useHitunganIzin.js' }, {
      tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };' },
    });
    for (const [accessToken, harap] of [[HABIS, false], [BERLAKU, true]]) {
      const opsi = [];
      globalThis.__uji = { state: { user: { role: 'admin sekolah', accessToken } }, useQuery: (o) => { opsi.push(o); return {}; } };
      renderDangkal(() => { mod.hook.default(); return null; });
      assert.deepEqual(opsi.map((o) => [o.queryKey[0], o.enabled, o.retry]), [['perizinanSiswa', harap, false], ['perizinanPegawai', harap, false]]);
    }
  });
});

describe('3 dan 4: mode cari ponsel', () => {
  let Bilah;
  before(async () => {
    const mod = await muatModulUji({ bilah: 'src/layouts/admin-sekolah/BilahAtasAdmin.jsx' }, {
      tiruan: { 'PencarianAdmin\\.jsx$': kosong('PencarianAdmin'), 'header/ProfileMenu$': kosong('ProfileMenu') },
    });
    Bilah = mod.bilah.default;
  });

  const pasang = () => {
    globalThis.window = { addEventListener() {}, removeEventListener() {} };
    globalThis.__uji = { state: { customizer: {}, user: { name: 'Ratna' } } };
    const props = { desktop: false, ponsel: true, menuItems: [] };
    const layar = renderDangkal(Bilah, props);
    const fokus = { jumlah: 0 };
    const tombol = () => satu(layar.render(), (el) => el.props['aria-label'] === 'Cari');
    const awal = tombol();
    (awal.props.ref ?? awal.ref).current = { focus: () => { fokus.jumlah += 1; } };
    const pencarian = () => satu(layar.render(), (_el, n) => n === 'PencarianAdmin');
    return { layar, props, fokus, tombol, pencarian };
  };

  it('fokus kembali ke "Cari" hanya saat dibatalkan, tidak saat berpindah ke hasil', () => {
    const { layar, fokus, tombol, pencarian } = pasang();
    tombol().props.onClick();
    assert.equal(pencarian().props.penuh, true);
    pencarian().props.onTutup(false);
    layar.render();
    assert.equal(fokus.jumlah, 0);
    tombol().props.onClick();
    pencarian().props.onTutup(true);
    layar.render();
    assert.equal(fokus.jumlah, 1);
  });

  it('melebar ke desktop melepas mode cari; menyempit lagi tidak membukanya', () => {
    const { layar, props, tombol, pencarian } = pasang();
    tombol().props.onClick();
    assert.ok(pencarian().props.penuh);
    layar.render({ ...props, ponsel: false });
    layar.render(props);
    assert.equal(pencarian(), undefined);
  });
});

describe('3, 4, dan 6: komponen pencarian', () => {
  let Pencarian;
  before(async () => {
    const mod = await muatModulUji({ cari: 'src/layouts/admin-sekolah/PencarianAdmin.jsx' }, {
      tiruan: { 'useSumberPencarian\\.js$': 'export default (kata) => ({ kataTertunda: kata, sumber: globalThis.__sumber });' },
    });
    Pencarian = mod.cari.default.render;
    // Memilih hasil menanyakan penjaga pindah lewat peristiwa di `window`.
    globalThis.window = new EventTarget();
  });

  const MENU = [{ id: '1', title: 'Murid', href: '/dashboard/admin-sekolah/siswa' }];
  const semua = (isi) => ({ murid: isi, guru: isi, staf: isi, kelas: isi });
  const pasang = (sumber = semua({ data: [] })) => {
    const tutup = [];
    globalThis.__sumber = sumber;
    globalThis.__uji = { navigate: () => {} };
    const layar = renderDangkal(Pencarian, { menuItems: MENU, penuh: true, onTutup: (v) => tutup.push(v) });
    const ambil = (cocok) => satu(layar.render(), cocok);
    const ketik = (kata) => ambil((_el, n) => n === 'InputBase').props.onChange({ target: { value: kata } });
    const esc = (lebih) => ({ key: 'Escape', defaultPrevented: false, preventDefault() {}, ...lebih });
    return { tutup, ambil, ketik, esc };
  };

  it('"Batal" dan Esc di mana pun meminta fokus kembali; memilih hasil tidak', () => {
    const { tutup, ambil, ketik, esc } = pasang();
    ambil((_el, n) => n === 'Button').props.onClick({ type: 'click' });
    ambil((_el, n) => n === 'InputBase').props.onKeyDown(esc());
    const wadah = () => ambil((el) => el.props.role === 'search');
    wadah().props.onKeyDown(esc());
    // Esc yang sudah ditangani kolom cari tidak ditutup dua kali.
    wadah().props.onKeyDown(esc({ defaultPrevented: true }));
    assert.deepEqual(tutup, [true, true, true]);
    ketik('mu');
    ambil((el) => el.props.role === 'option').props.onClick();
    assert.deepEqual(tutup, [true, true, true, false]);
  });

  it('"Tidak ada hasil." hanya bila tidak ada sumber yang gagal', () => {
    const catatan = (sumber) => {
      const { ambil, ketik } = pasang(sumber);
      ketik('zz');
      return teksPohon(ambil((el) => el.props.role === 'status'));
    };
    assert.equal(catatan(semua({ data: [] })), 'Tidak ada hasil.');
    assert.equal(catatan(semua({ isError: true })), '');
    assert.equal(catatan({ ...semua({ data: [] }), guru: { isError: true } }), '');
  });
});

describe('6: nama induk menu ikut dicari', () => {
  const MENU = menuDatar([
    { id: 'p', title: 'Manajemen Perizinan', children: [
      { id: 'p1', title: 'Pegawai', href: '/a' }, { id: 'p2', title: 'Murid', href: '/b' },
    ] },
    { id: 'z', title: 'Rekap Perizinan', href: '/c' },
  ]);

  it('anak ditemukan lewat induknya, sesudah yang cocok judulnya', () => {
    const [menu] = susunHasil({ kata: 'perizinan', kataTertunda: '', menu: MENU, sumber: { murid: {}, guru: {}, staf: {}, kelas: {} } })
      .grup.filter((g) => g.kunci === 'menu');
    assert.deepEqual(menu.item.map((i) => i.judul), ['Rekap Perizinan', 'Murid', 'Pegawai']);
  });
});

describe('5 dan 7: sidebar', () => {
  it('garis miring penutup tetap menyorot menu; tombol tutup drawer 44 px', async () => {
    const mod = await muatModulUji({ sidebar: 'src/layouts/admin-sekolah/SidebarAdmin.jsx' }, {
      tiruan: { 'useHitunganIzin\\.js$': 'export default () => 0;', 'fokusMenu$': 'export const usePertahankanFokusMenu = () => {};' },
    });
    globalThis.__uji = {
      state: { customizer: {}, user: { name: 'Ratna' } },
      location: { pathname: '/dashboard/admin-sekolah/siswa/' },
      dispatch: () => {},
    };
    const pohon = renderDangkal(mod.sidebar.default, { desktop: false, menuItems: [] }).render();
    assert.equal(satu(pohon, (_el, n) => n === 'DaftarMenuAdmin').props.jalur, '/dashboard/admin-sekolah/siswa');
    const { width, height } = satu(pohon, (el) => el.props['aria-label'] === 'Tutup menu').props.sx({ admin: { warna: {} } });
    assert.deepEqual({ width, height }, { width: 44, height: 44 });
  });
});
