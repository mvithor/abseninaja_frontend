// Roving tabindex per kartu bulan di tampilan Tahun: perhentian Tab, gerak papan ketik, dan fokus. Kartu dijalankan
// dengan hook tiruan (renderDangkal); prop `ref` dan `onKeyDown` pada elemennya dibaca dan dipanggil seperti peramban.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';
import { kisiTahun } from './susunTahun.js';

let m;
before(async () => {
  m = await muatModulUji({ kisi: 'src/apps/admin-sekolah/agenda-akademik/Kalender/KisiTahun.jsx' });
});

const BULAN_2027 = kisiTahun(2027);
const BULAN_2028 = kisiTahun(2028);
const namaHari = (ymd) => `nama ${ymd}`;

function pasang(bulan, ubah = {}) {
  const dibuka = [];
  const dipilih = [];
  const props = {
    tahun: Number(bulan.bulan.slice(0, 4)),
    bulan,
    hariIni: '2027-01-14',
    hari: {},
    sel: {},
    jumlah: 0,
    satuan: 'agenda',
    terkunci: false,
    namaHari,
    onBukaBulan: (b) => dibuka.push(b),
    onPilihHari: (y) => dipilih.push(y),
    ...ubah,
  };
  const layar = renderDangkal(m.kisi.KartuBulan, props);
  const kartu = () => layar.render();
  const tombolHari = () => cariSemua(kartu(), (el) => el.props.component === 'button' && el.props['data-ymd']);
  const tombolJudul = () => cariSemua(kartu(), (el) => el.props.component === 'button' && !el.props['data-ymd'])[0];
  const hari = (ymd) => tombolHari().find((el) => el.props['data-ymd'] === ymd);
  const aktif = () => tombolHari().filter((el) => el.props.tabIndex === 0).map((el) => el.props['data-ymd']);
  // Tombol yang dapat difokuskan Tab: tanpa tabIndex berarti bawaan (0).
  const perhentianTab = () => cariSemua(kartu(), (el) => el.props.component === 'button' && (el.props.tabIndex ?? 0) >= 0);
  // Pengganti DOM untuk ref kartu: mencatat tanggal yang difokuskan lewat querySelector.
  const fokus = [];
  const pasangRef = () => {
    const bagian = cariSemua(kartu(), (el) => el.props.component === 'section')[0];
    bagian.props.ref.current = {
      querySelector: (selektor) => ({ focus: () => fokus.push(selektor) }),
    };
  };
  const tekan = (ymd, kunci, ekstra = {}) => {
    const log = { dicegah: 0 };
    hari(ymd).props.onKeyDown({
      key: kunci, ctrlKey: false, altKey: false, metaKey: false, shiftKey: false, ...ekstra, preventDefault: () => { log.dicegah += 1; },
    });
    return log;
  };
  return {
    layar, props, dibuka, dipilih, kartu, tombolHari, tombolJudul, hari, aktif, perhentianTab, fokus, pasangRef, tekan,
  };
}

describe('perhentian Tab per kartu', () => {
  it('satu untuk judul bulan dan satu untuk tanggal aktif; hari ini bila di kartu itu', () => {
    const k = pasang(BULAN_2027[0]);
    assert.equal(k.tombolHari().length, 31);
    assert.deepEqual(k.aktif(), ['2027-01-14']);
    assert.equal(k.perhentianTab().length, 2);
    assert.equal(k.tombolJudul().props.tabIndex, undefined, 'judul bulan tetap perhentian Tab bawaan');
    assert.ok(k.tombolHari().filter((el) => el.props['data-ymd'] !== '2027-01-14').every((el) => el.props.tabIndex === -1));
  });

  it('kartu tanpa hari ini: tanggal 1 yang aktif', () => {
    const k = pasang(BULAN_2027[5]);
    assert.deepEqual(k.aktif(), ['2027-06-01']);
    assert.equal(k.perhentianTab().length, 2);
  });

  it('seluruh tahun: 24 perhentian Tab (12 judul + 12 tanggal), bukan 377 atau 378', () => {
    const total = (daftar) => daftar.reduce((jumlah, b) => jumlah + pasang(b).perhentianTab().length, 0);
    assert.equal(total(BULAN_2027), 24);
    assert.equal(total(BULAN_2028), 24);
    const semuaTombol = (daftar) => daftar.reduce((jumlah, b) => jumlah + b.hari.length + 1, 0);
    assert.equal(semuaTombol(BULAN_2027), 377);
    assert.equal(semuaTombol(BULAN_2028), 378);
  });

  it('nama aksesibel tombol hari tidak berubah; hari ini tetap bertanda aria-current', () => {
    const k = pasang(BULAN_2027[0]);
    for (const ymd of BULAN_2027[0].hari) assert.equal(k.hari(ymd).props['aria-label'], namaHari(ymd));
    assert.equal(k.hari('2027-01-14').props['aria-current'], 'date');
    assert.equal(k.hari('2027-01-15').props['aria-current'], undefined);
    assert.equal(k.tombolJudul().props['aria-label'], 'Januari 2027, buka tampilan Bulan');
  });
});

describe('gerak papan ketik di dalam kartu', () => {
  it('panah kanan dan kiri satu hari; tabindex berpindah dan fokus mengikuti', () => {
    const k = pasang(BULAN_2027[0]);
    k.pasangRef();
    const log = k.tekan('2027-01-14', 'ArrowRight');
    assert.equal(log.dicegah, 1);
    assert.deepEqual(k.aktif(), ['2027-01-15']);
    assert.deepEqual(k.fokus, ['[data-ymd="2027-01-15"]']);
    k.tekan('2027-01-15', 'ArrowLeft');
    k.tekan('2027-01-14', 'ArrowLeft');
    assert.deepEqual(k.aktif(), ['2027-01-13']);
    assert.equal(k.fokus.at(-1), '[data-ymd="2027-01-13"]');
  });

  it('panah atas dan bawah tujuh hari; Home dan End awal dan akhir bulan', () => {
    const k = pasang(BULAN_2027[0]);
    k.pasangRef();
    k.tekan('2027-01-14', 'ArrowDown');
    assert.deepEqual(k.aktif(), ['2027-01-21']);
    k.tekan('2027-01-21', 'ArrowUp');
    assert.deepEqual(k.aktif(), ['2027-01-14']);
    k.tekan('2027-01-14', 'End');
    assert.deepEqual(k.aktif(), ['2027-01-31']);
    k.tekan('2027-01-31', 'Home');
    assert.deepEqual(k.aktif(), ['2027-01-01']);
  });

  it('tepi bulan berhenti: tidak ada perpindahan, tidak ada fokus ke kartu lain, tetapi tombolnya tetap dicegah menggulung halaman', () => {
    const k = pasang(BULAN_2027[0], { hariIni: '2027-01-31' });
    k.pasangRef();
    const log = k.tekan('2027-01-31', 'ArrowRight');
    assert.equal(log.dicegah, 1);
    assert.deepEqual(k.aktif(), ['2027-01-31']);
    assert.deepEqual(k.fokus, []);
    k.tekan('2027-01-31', 'ArrowDown');
    assert.deepEqual(k.aktif(), ['2027-01-31']);
    assert.deepEqual(k.fokus, []);
  });

  it('Februari kabisat 2028: End ke tanggal 29; Februari 2027 berhenti di 28', () => {
    const kabisat = pasang(BULAN_2028[1], { hariIni: '2028-02-10' });
    assert.equal(kabisat.tombolHari().length, 29);
    kabisat.tekan('2028-02-10', 'End');
    assert.deepEqual(kabisat.aktif(), ['2028-02-29']);
    const biasa = pasang(BULAN_2027[1], { hariIni: '2027-02-10' });
    assert.equal(biasa.tombolHari().length, 28);
    biasa.tekan('2027-02-10', 'End');
    assert.deepEqual(biasa.aktif(), ['2027-02-28']);
    biasa.tekan('2027-02-28', 'ArrowRight');
    assert.deepEqual(biasa.aktif(), ['2027-02-28']);
  });

  it('Tab, Enter, Spasi, tombol bermodifikasi, dan tombol lain tidak dicegah dan tidak memindahkan', () => {
    const k = pasang(BULAN_2027[0]);
    for (const kunci of ['Tab', 'Enter', ' ', 'PageDown', 'a']) {
      assert.equal(k.tekan('2027-01-14', kunci).dicegah, 0, kunci);
    }
    for (const ekstra of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }]) {
      assert.equal(k.tekan('2027-01-14', 'ArrowRight', ekstra).dicegah, 0, JSON.stringify(ekstra));
    }
    assert.deepEqual(k.aktif(), ['2027-01-14']);
  });

  it('Enter dan Spasi tetap membuka hari lewat klik bawaan tombol', () => {
    const k = pasang(BULAN_2027[0]);
    k.hari('2027-01-20').props.onClick();
    assert.deepEqual(k.dipilih, ['2027-01-20']);
    k.tombolJudul().props.onClick();
    assert.deepEqual(k.dibuka, ['2027-01']);
  });

  it('fokus langsung (klik atau Tab) menjadikan tanggal itu aktif; Tab kembali ke tanggal terakhir', () => {
    const k = pasang(BULAN_2027[0]);
    k.hari('2027-01-25').props.onFocus();
    assert.deepEqual(k.aktif(), ['2027-01-25']);
    assert.equal(k.perhentianTab().length, 2);
  });
});

describe('keadaan dan render ulang', () => {
  it('terkunci: semua tombol nonaktif tetapi perhentian Tab tetap satu aktif dan satu judul (konsisten)', () => {
    const k = pasang(BULAN_2027[0], { terkunci: true });
    assert.ok(k.tombolHari().every((el) => el.props.disabled === true));
    assert.equal(k.tombolJudul().props.disabled, true);
    assert.deepEqual(k.aktif(), ['2027-01-14']);
    assert.equal(k.perhentianTab().length, 2);
  });

  it('pilihan pemakai bertahan saat data kartu berganti (render ulang), tombol tetap berkunci tanggal yang sama', () => {
    const k = pasang(BULAN_2027[0]);
    k.tekan('2027-01-14', 'ArrowRight');
    assert.deepEqual(k.aktif(), ['2027-01-15']);
    // Render ulang dengan data hari yang berubah (agenda baru tiba): pilihan tetap, kunci elemen tetap tanggalnya.
    const pohon = k.layar.render({ ...k.props, hari: { '2027-01-20': { entri: [{}], sifat: 'LIBUR' } } });
    const tombol = cariSemua(pohon, (el) => el.props.component === 'button' && el.props['data-ymd']);
    assert.deepEqual(tombol.map((el) => el.key), BULAN_2027[0].hari, 'kunci elemen = tanggal, sehingga DOM dan fokus dipertahankan');
    assert.deepEqual(tombol.filter((el) => el.props.tabIndex === 0).map((el) => el.props['data-ymd']), ['2027-01-15']);
  });

  it('pilihan dari tahun lain tidak membuat tanggal aktif menunjuk tombol yang tidak ada', () => {
    const k = pasang(BULAN_2027[0]);
    k.tekan('2027-01-14', 'End');
    assert.deepEqual(k.aktif(), ['2027-01-31']);
    // Instans yang sama (keadaan pilihan dipertahankan) menerima Januari 2028: pilihan lama tidak ada di kartu itu.
    const pohon = k.layar.render({ ...k.props, tahun: 2028, bulan: BULAN_2028[0], hariIni: '2028-06-10' });
    const aktif = cariSemua(pohon, (el) => el.props.component === 'button' && el.props.tabIndex === 0 && el.props['data-ymd']);
    assert.deepEqual(aktif.map((el) => el.props['data-ymd']), ['2028-01-01']);
  });

  it('kartu tetap dibungkus memo agar render ulang halaman tidak merender ulang kartu', () => {
    assert.match(String(m.kisi.KartuBulan.$$typeof), /memo/);
  });
});
