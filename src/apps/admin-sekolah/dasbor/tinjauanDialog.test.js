// Temuan tinjauan dialog. Komponen aslinya yang dijalankan: papan ketik lewat penangan Dropdown (bukan `onPilih`
// langsung), toast lewat penyedianya, dan muat ulang lewat bundel baru dengan penyimpanan yang sama.
import { before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import PropTypes from 'prop-types';
import { buatPenyimpanKunciKirim } from '../pengumuman/aturan.js';
import { simpananKunci } from '../pengumuman/simpananKunci.js';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { sorotAwal, saringOpsi } from './umum/opsiCari.js';
import { tetanggaFokus } from './umum/fokus.js';

const MODUL = {
  buat: 'src/apps/admin-sekolah/pengumuman/DialogBuatPengumuman.jsx',
  kartu: 'src/apps/admin-sekolah/pengumuman/KartuPengumuman.jsx',
  toast: 'src/apps/admin-sekolah/dasbor/umum/Toast.jsx',
};
const TIRUAN = {
  tiruan: {
    '(^|/)axiosInstance(\\.js)?$': 'export default {};',
    // `useContext` tidak tersedia di alat uji dangkal; penyedianya cukup komponen kosong yang menerima `value`.
    'konteksToast\\.js$': 'export const KonteksToast = { Provider: function Provider() { return null; } }; export const useToast = () => () => {};',
    '^@mui/material$': "const m = require('uji:pabrik')('material'); m.useTheme = () => globalThis.__temaTinjauan ?? {}; module.exports = m;",
  },
};

const penyimpanan = (isi = new Map()) => ({
  isi,
  getItem: (k) => (isi.has(k) ? isi.get(k) : null),
  setItem: (k, v) => { isi.set(k, v); },
  removeItem: (k) => { isi.delete(k); },
});

let m;
before(async () => { m = await muatModulUji(MODUL, TIRUAN); });

const KELAS = [{ id: 1, nama_kelas: 'X RPL 1' }, { id: 2, nama_kelas: 'X DKV 1' }, { id: 3, nama_kelas: 'XI RPL 1' }];
const TINGKAT = [{ id: 10, nama_tingkat: 'X' }, { id: 11, nama_tingkat: 'XI' }];
const PETA = { hari: [], kelas: [{ id: 1, tingkatId: 10 }, { id: 2, tingkatId: 10 }, { id: 3, tingkatId: 11 }] };

describe('temuan 1: Enter pada hasil cari tidak memperluas sasaran', () => {
  const kirim = [];
  beforeEach(() => {
    kirim.length = 0;
    globalThis.__uji = {
      state: { user: { timezone_sekolah: 'Asia/Jakarta' } },
      queryClient: { invalidateQueries: () => {} },
      useQuery: ({ queryKey }) => ({ data: { kelasOptions: KELAS, tingkatOptions: TINGKAT, dasbor: PETA }[queryKey[0]] }),
      useMutation: () => ({ isPending: false, mutate: (v) => kirim.push(v) }),
    };
  });

  /** Dialog asli dan Dropdown aslinya; `ketik` lalu Enter persis lewat penangan DOM-nya. */
  const jalankan = (ketik, sebelumEnter = []) => {
    const dialog = renderDangkal(m.buat.default, { open: true, onClose() {}, onBerhasil() {}, penyimpanKunci: { untuk: () => 'k', pernah: () => false, lepas() {} } });
    const satu = (cocok) => cariSemua(dialog.render(), cocok)[0];
    satu((el, n) => n === 'Box' && el.props.id === 'pgm-judul').props.onChange({ target: { value: 'Rapor' } });
    satu((el, n) => n === 'Box' && el.props.id === 'pgm-isi').props.onChange({ target: { value: 'Sabtu.' } });
    const elemen = () => cariNama(dialog.render(), 'Dropdown');
    const menu = renderDangkal(elemen().type, elemen().props);
    const perbarui = () => menu.render(elemen().props);
    cariNama(perbarui(), 'ButtonBase').props.onClick();
    cariSemua(perbarui(), (el, n) => n === 'Box' && el.props.component === 'input')[0].props.onChange({ target: { value: ketik } });
    const tekan = (key) => cariSemua(perbarui(), (el, n) => n === 'Box' && el.props.onKeyDown)[0].props.onKeyDown({ key, preventDefault() {} });
    [...sebelumEnter, 'Enter'].forEach(tekan);
    satu((_el, n) => n === 'DialogDasbor').props.utama.props.onClick();
    return kirim[0]?.badan;
  };

  it('nama satu kelas memilih kelas itu saja, bukan tingkatnya', () => {
    const badan = jalankan('X RPL 1');
    assert.deepEqual([badan.cakupan, badan.kelas_id, badan.tingkat_id], ['kelas', [1], undefined]);
  });

  it('kata yang cocok dengan tingkat dan kelas: Enter memilih kelas, bukan tingkat', () => {
    const badan = jalankan('xi');
    assert.deepEqual([badan.cakupan, badan.kelas_id], ['kelas', [3]]);
  });

  it('tingkat tetap bisa dipilih sengaja dengan mengetik namanya', () => {
    const badan = jalankan('Kelas XI');
    assert.deepEqual([badan.cakupan, badan.tingkat_id], ['tingkat', 11]);
  });

  it('judul yang hanya penanda tidak dapat disorot, juga sesudah panah ke atas', () => {
    const badan = jalankan('X RPL 1', ['ArrowUp']);
    assert.equal(badan.cakupan, 'kelas');
    const opsi = [{ nilai: 't:1', jenis: 'grup', teks: 'Kelas X', luas: true }, { nilai: 'k:1', teks: 'X RPL 1' }];
    assert.equal(saringOpsi(opsi, 'x rpl 1')[0].jenis, 'judul');
    assert.equal(saringOpsi(opsi, 'kelas x')[0].jenis, 'grup');
    assert.equal(sorotAwal([{ luas: true }, {}]), 1);
    assert.equal(sorotAwal([{ luas: true }]), 0);
  });
});

describe('temuan 2: toast tidak berbagi area tekan dengan lapisan modal', () => {
  let adaModal;
  let pengamat;
  beforeEach(() => {
    adaModal = false;
    pengamat = null;
    globalThis.document = { querySelector: () => (adaModal ? {} : null), body: {} };
    globalThis.MutationObserver = class {
      constructor(panggil) { pengamat = panggil; }
      observe() {}
      disconnect() { pengamat = null; }
    };
    globalThis.__uji = {};
  });

  const TEMA = { admin: { warna: {}, merek: {}, status: {} }, zIndex: {} };
  const bersihkan = () => { delete globalThis.document; delete globalThis.MutationObserver; };

  it('selama modal terbuka wadahnya tersembunyi dan toast ditahan; tampil lagi sesudah ditutup', () => {
    try {
      const layar = renderDangkal(m.toast.PenyediaToast, { children: 'x' });
      const kirim = cariSemua(layar.render(), (el) => typeof el.props.value === 'function')[0].props.value;
      const keadaan = () => {
        const pohon = layar.render();
        const wadah = cariSemua(pohon, (el, n) => n === 'Box' && typeof el.props.sx === 'function')[0];
        return [wadah.props.sx(TEMA).visibility, cariNama(pohon, 'Toast').props.tertahan];
      };
      kirim({ judul: 'Izin disetujui' });
      layar.render();
      assert.deepEqual(keadaan(), ['visible', false]);
      adaModal = true;
      pengamat();
      assert.deepEqual(keadaan(), ['hidden', true]);
      adaModal = false;
      pengamat();
      assert.deepEqual(keadaan(), ['visible', false]);
    } finally {
      bersihkan();
    }
  });

  it('waktu toast berhenti selama tersembunyi', () => {
    try {
      const layar = renderDangkal(m.toast.PenyediaToast, { children: 'x' });
      cariSemua(layar.render(), (el) => typeof el.props.value === 'function')[0].props.value({ judul: 'a' });
      const toast = cariNama(layar.render(), 'Toast');
      mock.timers.enable({ apis: ['setTimeout', 'Date'] });
      const ditutup = [];
      const satu = renderDangkal(toast.type, { toast: toast.props.toast, tertahan: true, onTutup: (id) => ditutup.push(id) });
      satu.render();
      mock.timers.tick(60_000);
      assert.equal(ditutup.length, 0);
      satu.render({ toast: toast.props.toast, tertahan: false, onTutup: (id) => ditutup.push(id) });
      mock.timers.tick(60_000);
      assert.equal(ditutup.length, 1);
    } finally {
      mock.timers.reset();
      bersihkan();
    }
  });
});

describe('tinjauan ulang 2: tenggat Urungkan habis selagi toast ditahan', () => {
  it('toast menyebut waktunya sudah lewat, tanpa tombol, dan diberi waktu baca penuh', () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
    try {
      globalThis.__uji = {};
      const jalankan = mock.fn();
      const ditutup = [];
      const prop = { toast: { id: 1, judul: 'Izin disetujui', aksi: { label: 'Urungkan', sampai: 30_000, jalankan } }, onTutup: (id) => ditutup.push(id) };
      const layar = renderDangkal(cariNama(toastBaru(prop.toast), 'Toast').type, { ...prop, tertahan: true });
      const teks = () => teksPohon(layar.render({ ...prop, tertahan: true }));
      assert.match(teks(), /Urungkan/);
      assert.doesNotMatch(teks(), /sudah habis/);
      mock.timers.tick(31_000);
      assert.match(teks(), /Waktu untuk mengurungkan sudah habis\./);
      assert.equal(cariSemua(layar.render({ ...prop, tertahan: true }), (_el, n) => n === 'Button').length, 0);
      // Dialog ditutup: keterangannya terbaca penuh sebelum toast hilang.
      layar.render({ ...prop, tertahan: false });
      mock.timers.tick(5_900);
      assert.equal(ditutup.length, 0);
      mock.timers.tick(200);
      assert.equal(ditutup.length, 1);
      assert.equal(jalankan.mock.callCount(), 0);
    } finally {
      mock.timers.reset();
    }
  });

  function toastBaru(toast) {
    const layar = renderDangkal(m.toast.PenyediaToast, { children: 'x' });
    cariSemua(layar.render(), (el) => typeof el.props.value === 'function')[0].props.value(toast);
    return layar.render();
  }
});

describe('tinjauan akhir 2: keterangan tenggat habis sempat terbaca', () => {
  /**
   * Toast sungguhan dengan waktu tiruan. `maju` menggambar ulang sesudah tiap langkah (efek berjalan seperti di React);
   * `tahan` mengubah `tertahan`.
   */
  const pasang = ({ sampai, mulai }) => {
    globalThis.__uji = {};
    const penyedia = renderDangkal(m.toast.PenyediaToast, { children: 'x' });
    cariSemua(penyedia.render(), (el) => typeof el.props.value === 'function')[0]
      .props.value({ judul: 'Izin disetujui', aksi: { label: 'Urungkan', sampai, ...(mulai && { mulai }), jalankan() {} } });
    const elemen = cariNama(penyedia.render(), 'Toast');
    let tertahan = false;
    let ditutup = null;
    const prop = () => ({ toast: elemen.props.toast, tertahan, onTutup: () => { ditutup ??= Date.now(); } });
    const satu = prop();
    const layar = renderDangkal(elemen.type, satu);
    const gambar = () => layar.render({ ...satu, tertahan });
    gambar();
    return {
      maju(ms) { mock.timers.tick(ms); gambar(); gambar(); },
      tahan(nilai) { tertahan = nilai; gambar(); },
      habisTampil: () => /sudah habis/.test(teksPohon(gambar())),
      ditutup: () => ditutup,
    };
  };
  const dengan = (jalankan) => () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
    try {
      jalankan();
    } finally {
      mock.timers.reset();
    }
  };
  /** Sejak keterangan muncul (atau toast dilepas), ia harus bertahan satu waktu baca penuh: 6 detik. */
  const terbacaPenuh = (t) => {
    assert.equal(t.habisTampil(), true);
    t.maju(5_800);
    assert.equal(t.ditutup(), null);
    t.maju(400);
    assert.notEqual(t.ditutup(), null);
  };

  it('tampil 4 detik lalu ditahan melewati tenggat', dengan(() => {
    const t = pasang({ sampai: 30_000 });
    t.maju(4_000);
    t.tahan(true);
    t.maju(27_000);
    t.tahan(false);
    terbacaPenuh(t);
  }));

  it('dialog ditutup sesaat sebelum tenggat', dengan(() => {
    const t = pasang({ sampai: 30_000 });
    t.maju(5_800);
    t.tahan(true);
    t.maju(24_100);
    t.tahan(false);
    t.maju(100);
    t.maju(150);
    assert.equal(t.ditutup(), null);
    t.maju(5_600);
    assert.equal(t.ditutup(), null);
    t.maju(400);
    assert.notEqual(t.ditutup(), null);
  }));

  it('ulang 429: usia toast habis tepat pada tenggat, keterangannya tetap tampil', dengan(() => {
    const t = pasang({ sampai: 25_000, mulai: 20_000 });
    t.maju(25_000);
    assert.equal(t.ditutup(), null);
    terbacaPenuh(t);
  }));

  it('ulang 429 ditahan melewati tenggat: 6 detik, bukan selama jendelanya', dengan(() => {
    const t = pasang({ sampai: 25_000, mulai: 20_000 });
    t.tahan(true);
    t.maju(26_000);
    t.tahan(false);
    terbacaPenuh(t);
  }));
});

describe('tinjauan ulang 1: kunci lama yang dijawab catatan dihentikan', () => {
  let opsiMutasi;
  const kirim = [];
  const berhasil = [];
  let dilepas;
  let penyimpan;
  beforeEach(() => {
    kirim.length = 0;
    berhasil.length = 0;
    dilepas = 0;
    let n = 0;
    const kunci = new Map();
    penyimpan = {
      untuk: (b) => { const s = JSON.stringify(b); if (!kunci.has(s)) kunci.set(s, `k${(n += 1)}`); return kunci.get(s); },
      pernah: (b) => kunci.has(JSON.stringify(b)),
      lepas: (b) => { if (kunci.delete(JSON.stringify(b))) dilepas += 1; },
    };
    globalThis.__uji = {
      state: { user: { timezone_sekolah: 'Asia/Jakarta' } },
      queryClient: { invalidateQueries: () => {} },
      useQuery: () => ({}),
      useMutation: (opsi) => { opsiMutasi = opsi; return { isPending: false, mutate: (v) => kirim.push(v) }; },
    };
  });

  const buka = () => renderDangkal(m.buat.default, { open: true, onClose() {}, onBerhasil: (_b, d) => berhasil.push(d), penyimpanKunci: penyimpan });
  const dialog = (layar) => cariNama(layar.render(), 'DialogDasbor').props;
  const isian = (layar, id) => cariSemua(layar.render(), (el, n) => n === 'Box' && el.props.id === id)[0].props;
  const jawab = async (status) => {
    const variabel = kirim.at(-1);
    const konteks = await opsiMutasi.onMutate(variabel);
    opsiMutasi.onSuccess({ id: 102, status }, variabel, konteks);
    opsiMutasi.onSettled();
  };
  const isiLaluKirim = (layar) => {
    isian(layar, 'pgm-judul').onChange({ target: { value: 'Rapor' } });
    isian(layar, 'pgm-isi').onChange({ target: { value: 'Sabtu.' } });
    dialog(layar).utama.props.onClick();
  };

  for (const [status, kata] of [['ditarik', 'sudah ditarik'], ['dibatalkan', 'sudah dibatalkan']]) {
    it(`${status}: tidak disebut terkirim, isian tetap, dan "pengumuman baru" memakai kunci baru`, async () => {
      const layar = buka();
      isiLaluKirim(layar);
      await jawab(status);
      assert.equal(berhasil.length, 0);
      assert.equal(dilepas, 0);
      assert.match(dialog(layar).galat.props.pesan, new RegExp(kata));
      assert.equal(isian(layar, 'pgm-judul').value, 'Rapor');
      assert.equal(teksPohon(dialog(layar).utama), 'Kirim sebagai pengumuman baru');
      dialog(layar).utama.props.onClick();
      assert.deepEqual(kirim.map((k) => k.kunci), ['k1', 'k2']);
      await jawab('mengirim');
      assert.equal(berhasil.length, 1);
    });
  }

  it('klik ganda, jaringan gagal, lalu muat ulang: kunci baru tetap satu dan tetap tersimpan', async () => {
    globalThis.sessionStorage = penyimpanan();
    try {
      let n = 0;
      const buatKunci = () => `kunci-${(n += 1)}`;
      penyimpan = buatPenyimpanKunciKirim(buatKunci, simpananKunci('u1', 's1'));
      const layar = buka();
      isiLaluKirim(layar);
      await jawab('ditarik');
      const { onClick } = dialog(layar).utama.props;
      onClick();
      onClick();
      assert.deepEqual(kirim.map((k) => k.kunci), ['kunci-1', 'kunci-2']);
      const variabel = kirim.at(-1);
      const konteks = await opsiMutasi.onMutate(variabel);
      opsiMutasi.onError(new Error('Network Error'), variabel, konteks);
      opsiMutasi.onSettled();
      // Galat jaringan tampil (bukan pesan "sudah ditarik"), dan tombolnya kembali biasa.
      assert.match(dialog(layar).galat.props.pesan, /Belum ada kepastian/);
      assert.equal(teksPohon(dialog(layar).utama), 'Kirim pengumuman');
      dialog(layar).utama.props.onClick();
      assert.equal(kirim.at(-1).kunci, 'kunci-2');
      // Muat ulang: penyimpan baru membaca penyimpanan yang sama.
      assert.equal(buatPenyimpanKunciKirim(buatKunci, simpananKunci('u1', 's1')).untuk(variabel.badan), 'kunci-2');
    } finally {
      delete globalThis.sessionStorage;
    }
  });

  it('kontrak prop penyimpan kunci menyebut `pernah`', () => {
    const galat = mock.method(console, 'error', () => {});
    try {
      PropTypes.checkPropTypes(m.buat.default.propTypes, { open: true, onClose() {}, onBerhasil() {}, penyimpanKunci: { untuk() {}, lepas() {} } }, 'prop', 'DialogBuatPengumuman');
      assert.match(String(galat.mock.calls[0]?.arguments.join(' ')), /penyimpanKunci\.pernah/);
    } finally {
      galat.mock.restore();
    }
  });

  it('mengubah isian mengembalikan tombol biasa', async () => {
    const layar = buka();
    isiLaluKirim(layar);
    await jawab('ditarik');
    isian(layar, 'pgm-isi').onChange({ target: { value: 'Senin.' } });
    assert.equal(teksPohon(dialog(layar).utama), 'Kirim pengumuman');
    assert.equal(dialog(layar).galat, null);
  });
});

describe('temuan 3: percobaan tanpa kepastian bertahan melewati muat ulang', () => {
  const kirim = [];
  let opsiMutasi;
  let kedua;
  before(async () => { kedua = await muatModulUji(MODUL, TIRUAN); });

  const BADAN = { judul: 'Rahasia', isi: 'Dibagikan Sabtu.', tujuan: ['wali'], cakupan: 'semua' };
  const penyimpanKartu = (modul) => {
    globalThis.__temaTinjauan = { admin: { warna: {} } };
    globalThis.__uji = { state: { user: { userId: 'u1', sekolahId: 's1' } }, useQuery: () => ({ data: [], isError: false }) };
    const layar = renderDangkal(modul.kartu.default);
    cariSemua(layar.render(), (el, n) => n === 'Button')[0].props.onClick();
    return cariNama(layar.render(), 'DialogBuatPengumuman').props.penyimpanKunci;
  };

  it('bundel baru (seperti muat ulang) memakai kunci yang sama; yang disimpan hanya sidik dan kunci', () => {
    globalThis.sessionStorage = penyimpanan();
    const lama = penyimpanKartu(m).untuk(BADAN);
    const [[nama, isi]] = [...globalThis.sessionStorage.isi];
    assert.equal(nama, 'abseninaja:kunci-pengumuman:u1:s1');
    assert.doesNotMatch(isi, /Rahasia|Sabtu|wali|judul/);
    const baru = penyimpanKartu(kedua);
    assert.equal(baru.pernah(BADAN), true);
    assert.equal(baru.untuk(BADAN), lama);
    assert.notEqual(baru.untuk({ ...BADAN, isi: 'Lain.' }), lama);
    baru.lepas(BADAN);
    assert.equal(baru.pernah(BADAN), false);
    delete globalThis.sessionStorage;
  });

  const dialog = (penyimpanKunci) => {
    kirim.length = 0;
    globalThis.__uji = {
      state: { user: { timezone_sekolah: 'Asia/Jakarta' } },
      queryClient: { invalidateQueries: () => {} },
      useQuery: () => ({}),
      useMutation: (opsi) => { opsiMutasi = opsi; return { isPending: false, mutate: (v) => kirim.push(v) }; },
    };
    return renderDangkal(m.buat.default, { open: true, onClose() {}, onBerhasil() {}, penyimpanKunci });
  };
  const isian = (layar, id) => cariSemua(layar.render(), (el, n) => n === 'Box' && el.props.id === id)[0].props;
  const tekanKirim = (layar) => cariNama(layar.render(), 'DialogDasbor').props.utama.props.onClick();

  it('isian dibekukan selama POST berjalan, lalu bisa diubah lagi', async () => {
    const layar = dialog({ untuk: () => 'k', pernah: () => false, lepas() {} });
    isian(layar, 'pgm-judul').onChange({ target: { value: 'Rapor' } });
    isian(layar, 'pgm-isi').onChange({ target: { value: 'Sabtu.' } });
    tekanKirim(layar);
    isian(layar, 'pgm-judul').onChange({ target: { value: 'Diubah' } });
    assert.equal(isian(layar, 'pgm-judul').value, 'Rapor');
    opsiMutasi.onSettled();
    isian(layar, 'pgm-judul').onChange({ target: { value: 'Diubah' } });
    assert.equal(isian(layar, 'pgm-judul').value, 'Diubah');
    globalThis.__uji.useMutation = () => ({ isPending: true, mutate() {} });
    assert.equal(cariSemua(layar.render(), (el, n) => n === 'Box' && el.props.inert !== undefined)[0].props.inert, true);
  });

  it('jadwal yang sudah lewat tidak menahan percobaan ulang, tetapi tetap menahan kiriman baru', () => {
    for (const [pernah, jumlah] of [[false, 0], [true, 1]]) {
      const layar = dialog({ untuk: () => 'k', pernah: () => pernah, lepas() {} });
      isian(layar, 'pgm-judul').onChange({ target: { value: 'Rapor' } });
      isian(layar, 'pgm-isi').onChange({ target: { value: 'Sabtu.' } });
      cariSemua(layar.render(), (el, n) => n === 'KartuPilih' && el.props.nilai === 'jadwal')[0].props.onUbah();
      cariNama(layar.render(), 'IsianTanggalString').props.onChange('2020-01-06');
      cariNama(layar.render(), 'IsianJamString').props.onChange('07.00');
      tekanKirim(layar);
      assert.equal(kirim.length, jumlah, `pernah=${pernah}`);
    }
  });
});

describe('temuan 10: Tab meneruskan fokus dari popup', () => {
  const unsur = (nama, lain = {}) => ({ nama, getAttribute: () => null, closest: () => null, getClientRects: () => [1], ...lain });

  it('tetangga menurut urutan dialog, melewati yang nonaktif dan radio tak tercentang', () => {
    const radio = unsur('r1', { type: 'radio', name: 'w', checked: false });
    const tercentang = unsur('r2', { type: 'radio', name: 'w', checked: true });
    const pemicu = unsur('pemicu');
    const semua = [unsur('judul'), pemicu, unsur('mati', { disabled: true }), radio, tercentang];
    const akar = { querySelectorAll: () => semua, querySelector: () => tercentang };
    pemicu.closest = (s) => (s === '[role="dialog"]' ? akar : null);
    assert.equal(tetanggaFokus(pemicu, false).nama, 'r2');
    assert.equal(tetanggaFokus(pemicu, true).nama, 'judul');
    assert.equal(tetanggaFokus(null, false), null);
  });
});
