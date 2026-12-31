// Papan ketik daftar pilihan tanpa kolom cari: Spasi memilih, huruf memindahkan sorotan, seperti `select`.
import { afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal, cariSemua } from '../../../utils/ujiKomponen.js';
import { sorotAwalan } from './umum/opsiCari.js';

const butir = (...teks) => teks.map((t) => ({ nilai: t, teks: t }));

describe('sorotan menurut ketikan', () => {
  const daftar = butir('Belum diisi', 'Buruh harian', 'Karyawan negeri', 'Karyawan swasta', 'Pedagang', 'Petani', 'Éksportir');

  it('satu huruf pindah ke pilihan berawalan itu sesudah sorotan, lalu berputar', () => {
    assert.equal(sorotAwalan(daftar, 0, 'p'), 4);
    assert.equal(sorotAwalan(daftar, 4, 'p'), 5);
    assert.equal(sorotAwalan(daftar, 5, 'p'), 4);
    assert.equal(sorotAwalan(daftar, 1, 'B'), 0);
  });
  it('huruf sama yang diulang berpindah ke yang berikutnya', () => {
    assert.equal(sorotAwalan(daftar, 4, 'pp'), 5);
    assert.equal(sorotAwalan(daftar, 5, 'ppp'), 4);
  });
  it('ketikan cepat digabung, termasuk spasi, dan sorotan yang masih cocok dipertahankan', () => {
    assert.equal(sorotAwalan(daftar, 4, 'pet'), 5);
    assert.equal(sorotAwalan(daftar, 2, 'ka'), 2);
    assert.equal(sorotAwalan(daftar, 2, 'karyawan s'), 3);
  });
  it('mengabaikan aksen; tanpa yang cocok menghasilkan -1', () => {
    assert.equal(sorotAwalan(daftar, 0, 'ek'), 6);
    assert.equal(sorotAwalan(daftar, 0, 'z'), -1);
    assert.equal(sorotAwalan(daftar, -1, ''), -1);
    assert.equal(sorotAwalan([], -1, 'a'), -1);
  });
});

describe('Dropdown: Spasi dan ketik huruf', () => {
  let M;
  before(async () => { M = await muatModulUji({ d: 'src/apps/admin-sekolah/dasbor/umum/Dropdown.jsx' }); });
  beforeEach(() => {
    mock.timers.enable({ apis: ['Date'], now: 1000 });
    globalThis.CSS = { escape: (teks) => teks };
  });
  afterEach(() => { mock.timers.reset(); delete globalThis.CSS; });

  const OPSI = [
    { nilai: 'j', teks: 'Golongan P', jenis: 'judul' },
    { nilai: 'a', teks: 'Belum diisi', dipilih: true },
    { nilai: 'b', teks: 'Pedagang', nonaktif: true },
    { nilai: 'c', teks: 'Petani' },
    { nilai: 'd', teks: 'Karyawan negeri' },
    { nilai: 'e', teks: 'Karyawan swasta' },
  ];

  const buka = (props = {}) => {
    const dipilih = [];
    const digulir = [];
    const r = renderDangkal(M.d.default, { id: 'u', label: 'Pekerjaan', teks: 'Belum diisi', opsi: OPSI, onPilih: (v) => dipilih.push(v), ...props });
    const cari = (cocok) => cariSemua(r.render(), cocok)[0];
    const pemicu = () => cari((el) => el.props.role === 'combobox' && el.props.onClick);
    const daftar = () => cari((el) => el.props.role === 'listbox');
    pemicu().props.onClick();
    daftar().props.ref.current = { querySelector: (pemilih) => ({ scrollIntoView: () => digulir.push(pemilih) }) };
    const tekan = (key, tambahan = {}) => {
      let dicegah = false;
      cari((el, n) => n === 'Box' && el.props.onKeyDown && el.props.role !== 'combobox').props.onKeyDown({ key, preventDefault: () => { dicegah = true; }, ...tambahan });
      return dicegah;
    };
    return { tekan, dipilih, digulir, pemicu, sorot: () => daftar().props['aria-activedescendant'] };
  };

  it('Spasi memilih butir yang disorot dan tidak menggulir halaman', () => {
    const d = buka();
    d.tekan('ArrowDown');
    assert.equal(d.tekan(' '), true);
    assert.deepEqual(d.dipilih, ['c']);
  });

  it('huruf memindahkan sorotan, melewati judul dan pilihan nonaktif, dan menggulirkannya ke pandangan', () => {
    const d = buka();
    assert.equal(d.tekan('p'), true);
    assert.equal(d.sorot(), 'u-o-c');
    assert.deepEqual(d.digulir, ['#u-o-c']);
    assert.deepEqual(d.dipilih, []);
  });

  it('spasi di tengah ketikan cepat ikut dicari; sesudah jeda, Spasi memilih', () => {
    const d = buka();
    for (const h of 'karyawan s') { d.tekan(h); mock.timers.tick(100); }
    assert.equal(d.sorot(), 'u-o-e');
    assert.deepEqual(d.dipilih, []);
    mock.timers.tick(500);
    d.tekan(' ');
    assert.deepEqual(d.dipilih, ['e']);
  });

  it('huruf sama berulang berpindah ke yang berikutnya; sesudah jeda ketikan mulai dari awal', () => {
    const d = buka();
    d.tekan('k');
    assert.equal(d.sorot(), 'u-o-d');
    d.tekan('k');
    assert.equal(d.sorot(), 'u-o-e');
    mock.timers.tick(600);
    d.tekan('b');
    assert.equal(d.sorot(), 'u-o-a');
  });

  it('tombol arah mengakhiri ketikan, sehingga Spasi sesudahnya memilih', () => {
    const d = buka();
    d.tekan('k');
    d.tekan('ArrowDown');
    d.tekan(' ');
    assert.deepEqual(d.dipilih, ['e']);
  });

  it('pintasan peramban dan kolom cari tidak diambil', () => {
    const d = buka();
    assert.equal(d.tekan('p', { ctrlKey: true }), false);
    assert.equal(d.tekan('p', { metaKey: true }), false);
    assert.equal(d.sorot(), 'u-o-a');
    const c = buka({ cari: true });
    assert.equal(c.tekan(' '), false);
    assert.equal(c.tekan('p'), false);
    assert.deepEqual(c.dipilih, []);
  });

  it('pelepasan Spasi yang tidak ditekan di pemicu dibatalkan, yang ditekan di pemicu tetap membuka', () => {
    const d = buka();
    const lepas = () => {
      let dicegah = false;
      d.pemicu().props.onKeyUp({ key: ' ', preventDefault: () => { dicegah = true; } });
      return dicegah;
    };
    assert.equal(lepas(), true);
    d.pemicu().props.onKeyDown({ key: ' ', preventDefault: () => {} });
    assert.equal(lepas(), false);
  });
});
