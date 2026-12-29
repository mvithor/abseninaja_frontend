// Ekspor PDF Rekap Absensi: hasil milik dialog atau sesi lama tidak boleh disimpan, dan galat ekspor tampil sebagai alert di
// DALAM dialog (halaman di belakang dialog aria-hidden). Komponen asli dijalankan dengan hook tiruan (renderDangkal); impor
// pustaka PDF ditahan lewat janji yang dikendalikan uji, jadi tidak ada jaringan dan tidak ada berkas yang benar-benar tersimpan.
import { before, beforeEach, afterEach, describe, it } from 'node:test';
import { setImmediate as giliranBerikut } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';
import { LOGO, kanvasTiruan } from '../../../../utils/ujiKop.js';

let m;
let u;
const jendelaAsli = globalThis.window;
const konsolAsli = console.error;

const KELAS = [{ kelas_id: 11, nama_kelas: 'X-1' }];
const SISWA = [{ nama_siswa: 'Ani Lama', hadir: 3 }, { nama_siswa: 'Budi Lama', hadir: 2 }];

before(async () => {
  m = await muatModulUji({
    rekap: 'src/views/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalList.jsx',
    sesi: 'src/utils/cacheSesi.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.ambil(...a) };',
      '(^|/)(Alerts|PageContainer|ParentCard|RekapAbsensiGlobalTable|PemilihTanggal)$': 'export default function Tiruan() { return null; }',
      '^jspdf(-autotable)?$': 'export default function tiruan() {}; export const jsPDF = tiruan;',
      // Pustaka PDF: pemuat dikendalikan uji; pemetaan galat memakai berkas asli.
      '^src/utils/pustakaPdf$': `
        import * as asli from 'src/utils/pustakaPdf.js';
        export const galatMuatPdf = asli.galatMuatPdf;
        export const galatBuatPdf = asli.galatBuatPdf;
        export const muatPustakaPdf = () => globalThis.__uji.muat();
      `,
    },
  });
});

/** Doc jsPDF tiruan: mencatat simpan dan teks yang ditulis; `gagalBuat` membuat autoTable melempar. */
const siapkanPustaka = ({ gagalBuat = false } = {}) => {
  const simpan = [];
  const tabel = [];
  const tulisan = [];
  const posisi = [];
  const gambar = [];
  class JsPdf {
    constructor() { this.internal = { pageSize: { height: 297 } }; }
    setFontSize() {}
    text(teks, x, y) { tulisan.push(teks); posisi.push([teks, y]); }
    addImage(...a) { gambar.push(a); }
    save(nama) { simpan.push(nama); }
  }
  const autoTable = (doc, opsi) => {
    if (gagalBuat) throw new Error('autoTable rusak');
    tabel.push({ doc, opsi });
  };
  return { simpan, tabel, tulisan, posisi, gambar, pustaka: { jsPDF: JsPdf, autoTable } };
};

beforeEach(() => {
  const antre = [];
  u = {
    state: { user: { name: 'Admin Uji' } },
    dispatch: () => {},
    queryClient: new QueryClient(),
    useQuery: () => ({ data: KELAS, isLoading: false, isError: false }),
    ambil: async (url) => (url.includes('/rekap/laporan')
      ? { data: { data: SISWA, namaSekolah: 'SMA Lama' } }
      : { data: { tanggalArray: [], rekap: SISWA } }),
    panggilanMuat: 0,
    antre,
    muat: () => {
      u.panggilanMuat += 1;
      return new Promise((selesai, tolak) => antre.push({ selesai, tolak }));
    },
    muatSegera: null,
  };
  globalThis.__uji = u;
  globalThis.window = { location: { reload: () => { u.muatUlang = (u.muatUlang ?? 0) + 1; } } };
  console.error = () => {};
});

afterEach(() => {
  console.error = konsolAsli;
  if (jendelaAsli === undefined) delete globalThis.window; else globalThis.window = jendelaAsli;
});

const tunggu = async () => { for (let i = 0; i < 6; i += 1) await giliranBerikut(); };
const tombol = (pohon, teks) => cariSemua(pohon, (el, nama) => nama === 'Button' && teksPohon(el.props.children).trim() === teks)[0];
const dialog = (pohon) => cariSemua(pohon, (_el, nama) => nama === 'Dialog')[0];
const alertEkspor = (pohon) => cariSemua(dialog(pohon), (el, nama) => nama === 'Alert' && el.props.role === 'alert')[0] ?? null;

/** Komponen terbuka di dialog laporan kelas 11 dengan data murid termuat. */
async function bukaDialog() {
  const h = renderDangkal(m.rekap.default);
  const tabel = cariSemua(h.render(), (_el, nama) => nama === 'Tiruan' && typeof _el.props.handleLaporan === 'function')[0];
  tabel.props.handleLaporan(11);
  await tunggu();
  assert.equal(dialog(h.render()).props.open, true);
  return h;
}

describe('ekspor PDF: hasil lama tidak disimpan', () => {
  it('dialog ditutup sebelum impor selesai: doc.save TIDAK dipanggil, hasil dibuang diam-diam', async () => {
    const { simpan, pustaka } = siapkanPustaka();
    const h = await bukaDialog();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    assert.equal(u.panggilanMuat, 1);
    assert.equal(tombol(h.render(), 'Menyiapkan PDF...').props.disabled, true);
    dialog(h.render()).props.onClose();
    u.antre[0].selesai(pustaka);
    await tunggu();
    assert.deepEqual(simpan, []);
    assert.equal(alertEkspor(h.render()), null, 'tanpa pesan galat untuk hasil yang dibuang');
  });

  it('tombol Kembali di dalam dialog juga membatalkan', async () => {
    const { simpan, pustaka } = siapkanPustaka();
    const h = await bukaDialog();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    tombol(h.render(), 'Kembali').props.onClick();
    u.antre[0].selesai(pustaka);
    await tunggu();
    assert.deepEqual(simpan, []);
  });

  it('sesi berganti selama impor: doc.save TIDAK dipanggil walau dialog masih terbuka', async () => {
    const { simpan, pustaka } = siapkanPustaka();
    const h = await bukaDialog();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    m.sesi.naikkanGenerasiSesi();
    u.antre[0].selesai(pustaka);
    await tunggu();
    assert.deepEqual(simpan, []);
    assert.equal(alertEkspor(h.render()), null);
  });

  it('halaman dilepas selama impor: doc.save TIDAK dipanggil', async () => {
    const { simpan, pustaka } = siapkanPustaka();
    const h = await bukaDialog();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    h.bongkar();
    u.antre[0].selesai(pustaka);
    await tunggu();
    assert.deepEqual(simpan, []);
  });

  it('sesi sama dan dialog terbuka: menyimpan tepat sekali; dobel klik tidak memuat dua kali', async () => {
    const { simpan, tabel, pustaka } = siapkanPustaka();
    const h = await bukaDialog();
    const handler = tombol(h.render(), 'Unduh Laporan').props.onClick;
    const klik = () => handler();
    klik();
    klik(); // tombol dinonaktifkan di UI, tetapi handler yang dipanggil langsung pun tidak boleh menggandakan ekspor
    assert.equal(u.panggilanMuat, 1);
    u.antre[0].selesai(pustaka);
    await tunggu();
    assert.equal(simpan.length, 1);
    assert.match(simpan[0], /^Laporan_Absensi_.*\.pdf$/);
    // Kontrak ekspor: dokumen dibuat dengan `new jsPDF()`, lalu autoTable(doc, { head, body }) dengan baris murid yang dipotret.
    assert.equal(tabel.length, 1);
    assert.equal(tabel[0].doc.constructor.name, 'JsPdf');
    assert.equal(tabel[0].opsi.head[0][1], 'Nama Murid');
    assert.deepEqual(tabel[0].opsi.body.map((b) => b[1]), ['Ani Lama', 'Budi Lama']);
    assert.equal(tombol(h.render(), 'Unduh Laporan').props.disabled, false, 'tombol aktif lagi');
  });

  it('dialog ditutup lalu dibuka lagi: ekspor lama dibuang, ekspor baru menyimpan sekali', async () => {
    const { simpan, pustaka } = siapkanPustaka();
    const h = await bukaDialog();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    dialog(h.render()).props.onClose();
    cariSemua(h.render(), (_el, nama) => nama === 'Tiruan' && typeof _el.props.handleLaporan === 'function')[0].props.handleLaporan(11);
    await tunggu();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    assert.equal(u.panggilanMuat, 2, 'ekspor baru tidak tertahan oleh ekspor lama yang dibatalkan');
    u.antre[0].selesai(pustaka);
    await tunggu();
    assert.deepEqual(simpan, [], 'ekspor lama dibuang');
    u.antre[1].selesai(pustaka);
    await tunggu();
    assert.equal(simpan.length, 1);
  });
});

describe('ekspor PDF: galat tampil sebagai alert di dalam dialog', () => {
  it('gagal memuat pustaka (jaringan): alert role=alert di dalam Dialog, pesan khusus, Coba lagi, tanpa Muat ulang', async () => {
    const h = await bukaDialog();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    u.antre[0].tolak(new Error('putus'));
    await tunggu();
    const alert = alertEkspor(h.render());
    assert.ok(alert, 'alert ada di dalam Dialog');
    assert.equal(alert.props.severity, 'error');
    assert.equal(teksPohon(alert.props.children), 'Pustaka PDF gagal dimuat. Periksa koneksi lalu coba lagi.');
    const aksi = cariSemua(alert.props.action, (_el, nama) => nama === 'Button').map((b) => teksPohon(b.props.children).trim());
    assert.deepEqual(aksi, ['Coba lagi']);
    assert.equal(tombol(h.render(), 'Unduh Laporan').props.disabled, false);
  });

  it('galat potongan bundel: ada Coba lagi dan Muat ulang halaman; Muat ulang memanggil window.location.reload', async () => {
    const h = await bukaDialog();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    u.antre[0].tolak(new TypeError('Failed to fetch dynamically imported module: https://x.test/a.js'));
    await tunggu();
    const alert = alertEkspor(h.render());
    const aksi = cariSemua(alert.props.action, (_el, nama) => nama === 'Button');
    assert.deepEqual(aksi.map((b) => teksPohon(b.props.children).trim()), ['Coba lagi', 'Muat ulang halaman']);
    aksi[1].props.onClick();
    assert.equal(u.muatUlang, 1);
  });

  it('Coba lagi memuat ulang pustaka dan menyimpan bila kali ini berhasil; alert hilang', async () => {
    const { simpan, pustaka } = siapkanPustaka();
    const h = await bukaDialog();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    u.antre[0].tolak(new Error('putus'));
    await tunggu();
    tombol(alertEkspor(h.render()).props.action, 'Coba lagi').props.onClick();
    assert.equal(u.panggilanMuat, 2);
    assert.equal(alertEkspor(h.render()), null, 'alert lama dibersihkan saat mencoba lagi');
    u.antre[1].selesai(pustaka);
    await tunggu();
    assert.equal(simpan.length, 1);
  });

  it('gagal membuat dokumen: pesan terpisah, tanpa Muat ulang halaman, tidak menyimpan', async () => {
    const { simpan, pustaka } = siapkanPustaka({ gagalBuat: true });
    const h = await bukaDialog();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    u.antre[0].selesai(pustaka);
    await tunggu();
    const alert = alertEkspor(h.render());
    assert.match(teksPohon(alert.props.children), /^Dokumen PDF gagal dibuat/);
    assert.deepEqual(cariSemua(alert.props.action, (_el, nama) => nama === 'Button').map((b) => teksPohon(b.props.children).trim()), ['Coba lagi']);
    assert.deepEqual(simpan, []);
  });

  it('galat milik dialog yang sudah ditutup tidak muncul', async () => {
    const h = await bukaDialog();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    dialog(h.render()).props.onClose();
    u.antre[0].tolak(new Error('putus'));
    await tunggu();
    assert.equal(alertEkspor(h.render()), null);
  });

  it('tidak ada data: pesan juga di dalam dialog, tanpa Coba lagi', async () => {
    u.ambil = async () => ({ data: { data: [], namaSekolah: 'SMA Lama', tanggalArray: [], rekap: [] } });
    const h = await bukaDialog();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    const alert = alertEkspor(h.render());
    assert.equal(teksPohon(alert.props.children), 'Tidak ada data untuk diunduh');
    assert.deepEqual(cariSemua(alert.props.action, (_el, nama) => nama === 'Button'), []);
    assert.equal(u.panggilanMuat, 0);
  });

  it('pesan galat PDF tidak lagi dipasang di halaman belakang dialog', async () => {
    const h = await bukaDialog();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    u.antre[0].tolak(new Error('putus'));
    await tunggu();
    const halaman = cariSemua(h.render(), (_el, nama) => nama === 'Tiruan' && 'error' in _el.props);
    assert.deepEqual(halaman.map((a) => a.props.error), ['']);
    assert.ok(namaElemen(dialog(h.render())));
  });
});

// Temuan tinjauan calon rilis (P2): ganti tanggal dan muat ulang data membatalkan ekspor dan tawaran "Coba lagi".
describe('ekspor PDF: data diganti selama atau sesudah ekspor', () => {
  const tanggal = (h, i, nilai) => cariSemua(h.render(), (el, nama) => nama === 'Tiruan' && 'value' in el.props
    && typeof el.props.onChange === 'function')[i].props.onChange(nilai);

  /** Jawaban data berikutnya sesuai `jenis`: ditahan, gagal, atau kosong. */
  const ubahJawaban = (jenis) => {
    u.ambil = {
      dimuat: () => new Promise(() => {}),
      gagal: async () => { throw new Error('putus'); },
      kosong: async () => ({ data: { data: [], namaSekolah: 'SMA Lama' } }),
    }[jenis];
  };

  for (const [nama, i] of [['Tanggal Mulai', 0], ['Tanggal Akhir', 1]]) {
    it(`${nama} diganti selama impor: PDF periode lama tidak disimpan dan tombol aktif lagi`, async () => {
      const { simpan, pustaka } = siapkanPustaka();
      const h = await bukaDialog();
      tombol(h.render(), 'Unduh Laporan').props.onClick();
      tanggal(h, i, new Date(2026, 10, 5));
      await tunggu();
      assert.equal(tombol(h.render(), 'Unduh Laporan').props.disabled, false, 'tidak tertahan "Menyiapkan PDF..."');
      u.antre[0].selesai(pustaka);
      await tunggu();
      assert.deepEqual(simpan, []);
      assert.equal(alertEkspor(h.render()), null);
    });
  }

  it('sesudah tanggal diganti, ekspor baru menyimpan sekali dan yang lama tetap dibuang', async () => {
    const { simpan, pustaka } = siapkanPustaka();
    const h = await bukaDialog();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    tanggal(h, 0, new Date(2026, 10, 5));
    await tunggu();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    assert.equal(u.panggilanMuat, 2);
    u.antre[0].selesai(pustaka);
    await tunggu();
    assert.deepEqual(simpan, []);
    u.antre[1].selesai(pustaka);
    await tunggu();
    assert.equal(simpan.length, 1);
  });

  for (const jenis of ['dimuat', 'gagal', 'kosong']) {
    it(`impor gagal sesudah tanggal diganti (data baru ${jenis}): tanpa tawaran Coba lagi`, async () => {
      const h = await bukaDialog();
      tombol(h.render(), 'Unduh Laporan').props.onClick();
      ubahJawaban(jenis);
      tanggal(h, 0, new Date(2026, 10, 5));
      await tunggu();
      u.antre[0].tolak(new Error('putus'));
      await tunggu();
      assert.equal(cariSemua(dialog(h.render()), (el, n) => n === 'Alert' && teksPohon(el.props.children) === 'Pustaka PDF gagal dimuat. Periksa koneksi lalu coba lagi.').length, 0);
    });

    it(`tawaran Coba lagi hilang begitu tanggal diganti (data baru ${jenis})`, async () => {
      const h = await bukaDialog();
      tombol(h.render(), 'Unduh Laporan').props.onClick();
      u.antre[0].tolak(new Error('putus'));
      await tunggu();
      assert.ok(tombol(alertEkspor(h.render()).props.action, 'Coba lagi'));
      ubahJawaban(jenis);
      tanggal(h, 0, new Date(2026, 10, 5));
      await tunggu();
      const cobaEkspor = cariSemua(dialog(h.render()), (el, n) => n === 'Alert'
        && teksPohon(el.props.children).startsWith('Pustaka PDF'));
      assert.equal(cobaEkspor.length, 0);
      assert.equal(u.panggilanMuat, 1);
    });
  }
});

describe('ekspor PDF: bulan berbahasa Indonesia', () => {
  it('nama berkas, "Periode Rekap", dan "Diunduh pada" memakai nama bulan Indonesia', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-25T05:00:00Z') });
    const { simpan, tulisan, pustaka } = siapkanPustaka();
    const h = await bukaDialog();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    u.antre[0].selesai(pustaka);
    await tunggu();
    assert.deepEqual(simpan, ['Laporan_Absensi_01_Desember_2026_-_31_Desember_2026.pdf']);
    assert.ok(tulisan.includes('Periode Rekap: 01 Desember 2026 - 31 Desember 2026'), tulisan.join(' | '));
    assert.ok(tulisan.includes('Diunduh pada: 25 Desember 2026 12:00'), tulisan.join(' | '));
  });
});

// `hari_ini_menunggu` di tingkat teratas jawaban rekap: hari ini belum dihitung. Server lama tidak mengirim kuncinya.
describe('rekap: hari ini menunggu jam pulang', () => {
  const KALIMAT = 'Hari ini dihitung sesudah jam pulang.';
  const jawab = (menunggu) => {
    const tanda = menunggu === undefined ? {} : { hari_ini_menunggu: menunggu };
    u.ambil = async (url) => (url.includes('/rekap/laporan')
      ? { data: { data: SISWA, namaSekolah: 'SMA Lama', ...tanda } }
      : { data: { tanggalArray: ['2026-12-24', '2026-12-25'], rekap: [{ nama_siswa: 'Ani Lama', absensi: ['-', ''] }], ...tanda } });
  };
  const keterangan = (h) => cariSemua(dialog(h.render()), (el, n) => n === 'Alert' && teksPohon(el.props.children) === KALIMAT);
  const unduh = async (h, pustaka) => {
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    u.antre[0].selesai(pustaka);
    await tunggu();
  };

  it('dialog laporan dan PDF memberi keterangan; baris tabel PDF tetap dari angka server', async () => {
    jawab(true);
    const { tabel, tulisan, pustaka } = siapkanPustaka();
    const h = await bukaDialog();
    assert.equal(keterangan(h).length, 1);
    assert.equal(keterangan(h)[0].props.severity, 'info');
    await unduh(h, pustaka);
    assert.ok(tulisan.includes(KALIMAT));
    assert.equal(tabel[0].opsi.startY, 59, 'tabel turun supaya tidak menimpa keterangan');
    assert.deepEqual(tabel[0].opsi.body[0], [1, 'Ani Lama', 3, 0, 0, 0, 0]);
  });

  it('tanpa bidang itu atau false: dialog dan PDF tidak berubah', async () => {
    for (const nilai of [undefined, false]) {
      jawab(nilai);
      u.antre.length = 0;
      const { tabel, tulisan, pustaka } = siapkanPustaka();
      const h = await bukaDialog();
      assert.equal(keterangan(h).length, 0);
      await unduh(h, pustaka);
      assert.equal(tulisan.includes(KALIMAT), false);
      assert.equal(tabel[0].opsi.startY, 52);
      h.bongkar();
    }
  });

  it('Print menulis keterangan hanya bila menunggu', async () => {
    for (const nilai of [true, undefined]) {
      jawab(nilai);
      const isi = [];
      globalThis.window = { open: () => ({ document: { write: (t) => isi.push(t), close() {} }, print() {} }) };
      const h = await bukaDialog();
      cariSemua(h.render(), (el) => typeof el.props.onChange === 'function' && el.props.value === 'pdf')[0].props.onChange({ target: { value: 'print' } });
      tombol(h.render(), 'Unduh Laporan').props.onClick();
      await tunggu(); // isi jendela ditulis sesudah kop dijawab
      assert.equal(isi.join('').includes(KALIMAT), nilai === true);
      h.bongkar();
    }
  });

  it('tabel per tanggal: keterangan tampil dan sel hari ini tetap kosong, bukan "-"', async () => {
    jawab(true);
    const h = renderDangkal(m.rekap.default);
    cariSemua(h.render(), (el, n) => n === 'Tiruan' && typeof el.props.handleAbsensi === 'function')[0].props.handleAbsensi(11);
    await tunggu();
    assert.equal(keterangan(h).length, 1);
    const [baris] = cariSemua(h.render(), (_el, n) => n === 'DataGrid')[0].props.rows;
    assert.deepEqual([baris.tanggal_0, baris.tanggal_1], ['-', '']);
  });

  it('tabel per tanggal saat menunggu: sel null atau larik pendek tidak menjadi "-"; muat berikutnya tanpa bidang seperti semula', async () => {
    const isi = (tanda) => async () => ({
      data: {
        tanggalArray: ['2026-12-23', '2026-12-24', '2026-12-25'],
        rekap: [{ nama_siswa: 'Ani Lama', absensi: ['✔', null] }, { nama_siswa: 'Budi Lama' }],
        ...tanda,
      },
    });
    const sel = (h) => cariSemua(h.render(), (_el, n) => n === 'DataGrid')[0].props.rows.map((b) => [b.tanggal_0, b.tanggal_1, b.tanggal_2]);
    u.ambil = isi({ hari_ini_menunggu: true });
    const h = renderDangkal(m.rekap.default);
    cariSemua(h.render(), (el, n) => n === 'Tiruan' && typeof el.props.handleAbsensi === 'function')[0].props.handleAbsensi(11);
    await tunggu();
    assert.deepEqual(sel(h), [['✔', '', ''], ['', '', '']]);
    for (const tanda of [{ hari_ini_menunggu: false }, {}]) {
      u.ambil = isi(tanda);
      tombol(h.render(), 'Terapkan').props.onClick();
      await tunggu();
      assert.deepEqual(sel(h), [['✔', '-', '-'], ['-', '-', '-']]);
      assert.equal(keterangan(h).length, 0);
    }
  });
});

// Kop surat: hanya pelengkap. Tanpa kop (atau gagal diambil) hasilnya sama persis seperti sebelum ada kop.
describe('kop surat pada PDF dan cetak', () => {
  const HTML_LAMA = '<html><head><title>Laporan Absensi</title></head><body><h2>Laporan Absensi</h2>'
    + '<p>Kelas: X-1</p><table border="1" cellspacing="0" cellpadding="5">';
  let jalurKop;
  let jawabKop;
  const dokumenAsli = globalThis.document;
  const gambarAsli = globalThis.Image;

  beforeEach(() => {
    jalurKop = [];
    jawabKop = async () => { throw Object.assign(new Error('tidak ada'), { response: { status: 404 } }); };
    const ambilData = u.ambil;
    u.ambil = (url, opsi) => {
      if (!url.endsWith('/kop-sekolah')) return ambilData(url, opsi);
      jalurKop.push(url);
      return jawabKop();
    };
    globalThis.document = { createElement: () => kanvasTiruan() };
    globalThis.Image = class { width = 100; height = 100; set src(_nilai) { queueMicrotask(() => this.onload()); } };
  });
  afterEach(() => {
    if (dokumenAsli === undefined) delete globalThis.document; else globalThis.document = dokumenAsli;
    if (gambarAsli === undefined) delete globalThis.Image; else globalThis.Image = gambarAsli;
  });

  const denganKop = (data) => { jawabKop = async () => ({ data: { success: true, data } }); };
  const unduh = async () => {
    const hasil = siapkanPustaka();
    const h = await bukaDialog();
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    u.antre[0].selesai(hasil.pustaka);
    await tunggu();
    return hasil;
  };
  const letak = ({ posisi }) => posisi.slice(0, 5).map(([, y]) => y);

  for (const [nama, atur] of [
    ['server belum punya rutenya (404)', () => {}],
    ['sekolah tanpa kop', () => denganKop({ nama_sekolah: 'SMA Lama', baris: [], logo: null })],
  ]) {
    it(`PDF, ${nama}: tetap tersimpan dengan tata letak lama`, async () => {
      atur();
      const hasil = await unduh();
      assert.equal(hasil.simpan.length, 1);
      assert.deepEqual(hasil.gambar, []);
      assert.deepEqual(letak(hasil), [15, 25, 32, 39, 46]);
      assert.equal(hasil.tabel[0].opsi.startY, 52);
      assert.deepEqual(jalurKop, ['/api/v1/admin-sekolah/kop-sekolah']);
    });
  }

  it('PDF dengan kop: satu gambar di atas judul, judul dan tabel turun setinggi kop, satu permintaan', async () => {
    denganKop({ baris: ['مدرسة'], logo: LOGO });
    const hasil = await unduh();
    assert.equal(hasil.simpan.length, 1);
    assert.equal(hasil.gambar.length, 1);
    const [, , x, y, lebar, tinggi] = hasil.gambar[0];
    assert.deepEqual([x, y, lebar], [15, 10, 180]);
    assert.deepEqual(letak(hasil), [15, 25, 32, 39, 46].map((n) => n + tinggi + 4));
    assert.equal(hasil.tabel[0].opsi.startY, 52 + tinggi + 4);
    assert.ok(letak(hasil)[0] > y + tinggi);
    assert.equal(jalurKop.length, 1);
  });

  const BARIS_NAMA = 'Nama Sekolah: SMA Lama';

  it('PDF, kop memuat nama sekolah: barisnya tidak diulang dan baris sesudahnya naik tanpa celah', async () => {
    denganKop({ baris: ['Pemerintah Provinsi', 'sma lama.'], logo: null });
    const hasil = await unduh();
    const geser = hasil.gambar[0][5] + 4;
    assert.equal(hasil.tulisan.includes(BARIS_NAMA), false);
    assert.deepEqual(hasil.posisi.slice(0, 4).map(([teks, y]) => [teks.split(':')[0], y]), [
      ['Laporan Absensi', 15 + geser], ['Kelas', 25 + geser], ['Admin', 32 + geser], ['Periode Rekap', 39 + geser],
    ]);
    assert.equal(hasil.tabel[0].opsi.startY, 45 + geser);
  });

  it('PDF, kop memuat nama dan hari ini menunggu: keterangan dan tabel ikut naik', async () => {
    const ambilLain = u.ambil;
    u.ambil = (url, opsi) => (url.includes('/rekap/laporan')
      ? Promise.resolve({ data: { data: SISWA, namaSekolah: 'SMA Lama', hari_ini_menunggu: true } })
      : ambilLain(url, opsi));
    denganKop({ baris: ['SMA Lama'], logo: null });
    const hasil = await unduh();
    const geser = hasil.gambar[0][5] + 4;
    assert.ok(hasil.posisi.some(([teks, y]) => teks === 'Hari ini dihitung sesudah jam pulang.' && y === 46 + geser));
    assert.equal(hasil.tabel[0].opsi.startY, 52 + geser);
  });

  for (const [nama, atur] of [
    ['kop tanpa nama sekolah', () => denganKop({ baris: ['Yayasan SMA Lama Sejahtera'], logo: null })],
    ['kop gagal digambar', () => {
      denganKop({ baris: ['SMA Lama'], logo: null });
      globalThis.document = { createElement: () => { throw new Error('tanpa canvas'); } };
    }],
  ]) {
    it(`PDF, ${nama}: nama sekolah tetap dicetak`, async () => {
      atur();
      const hasil = await unduh();
      assert.ok(hasil.tulisan.includes(BARIS_NAMA), hasil.tulisan.join(' | '));
    });
  }

  /** Memilih format Print lalu menekan unduh; jendela cetak tiruan mencatat tulisan dan panggilan cetak. */
  const cetak = async () => {
    const jendela = {
      html: '', dicetak: 0, ditutup: 0, closed: false,
      print() { jendela.dicetak += 1; },
      close() { jendela.ditutup += 1; },
    };
    jendela.document = { write: (t) => { jendela.html += t; }, close() {}, querySelector: () => null };
    globalThis.window.open = () => jendela;
    const h = await bukaDialog();
    cariSemua(h.render(), (el) => typeof el.props.onChange === 'function' && el.props.value === 'pdf')[0].props.onChange({ target: { value: 'print' } });
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    return { jendela, h };
  };

  it('cetak tanpa kop (gagal diambil): HTML sama seperti sebelumnya dan tetap dicetak', async () => {
    const { jendela } = await cetak();
    await tunggu();
    assert.equal(jendela.dicetak, 1);
    assert.ok(jendela.html.startsWith(HTML_LAMA), jendela.html.slice(0, 200));
  });

  it('cetak dengan kop: jendela dibuka saat klik, kop di atas judul dan di-escape', async () => {
    let selesaikan;
    jawabKop = () => new Promise((selesai) => { selesaikan = selesai; });
    const { jendela } = await cetak();
    assert.equal(jendela.html, '', 'jendela sudah terbuka, menunggu kop');
    selesaikan({ data: { success: true, data: { baris: ['<b>SMA & "Uji"</b>'], logo: LOGO } } });
    await tunggu();
    assert.equal(jendela.dicetak, 1);
    assert.ok(jendela.html.indexOf('&lt;b&gt;SMA &amp; &quot;Uji&quot;&lt;/b&gt;') > 0);
    assert.ok(jendela.html.indexOf('<img src="data:image/png;base64,') < jendela.html.indexOf('<h2>'));
    assert.doesNotMatch(jendela.html, /<b>SMA/);
  });

  it('cetak: teks dari server di-escape, nama berisi tag tidak menjadi elemen', async () => {
    const ambilLain = u.ambil;
    const jahat = { nama_siswa: '<img src=x onerror="a()"> & \'B\'', hadir: '<i>1</i>', terlambat: '<i>2</i>', sakit: '<i>3</i>', izin: '<i>4</i>', tanpa_keterangan: '<i>5</i>' };
    u.ambil = (url, opsi) => (url.includes('/rekap/laporan')
      ? Promise.resolve({ data: { data: [jahat], namaSekolah: 'SMA Lama' } })
      : ambilLain(url, opsi));
    const { jendela } = await cetak();
    await tunggu();
    assert.equal(jendela.dicetak, 1);
    assert.doesNotMatch(jendela.html, /<img|<i>/);
    assert.ok(jendela.html.includes('<td>&lt;img src=x onerror=&quot;a()&quot;&gt; &amp; &#39;B&#39;</td>'), jendela.html);
    for (const n of [1, 2, 3, 4, 5]) assert.ok(jendela.html.includes(`<td>&lt;i&gt;${n}&lt;/i&gt;</td>`), String(n));
  });

  it('PDF dan cetak menyebut kelas milik data yang termuat, bukan daftar kelas yang berubah sesudahnya, tanpa permintaan tambahan', async () => {
    const diminta = [];
    const ambilLain = u.ambil;
    u.ambil = (url, opsi) => { diminta.push(url); return ambilLain(url, opsi); };
    const hasil = siapkanPustaka();
    const { jendela, h } = await cetak();
    await tunggu();
    u.useQuery = () => ({ data: [{ kelas_id: 11, nama_kelas: 'XII-9' }], isLoading: false, isError: false });
    cariSemua(h.render(), (el) => typeof el.props.onChange === 'function' && el.props.value === 'print')[0].props.onChange({ target: { value: 'pdf' } });
    tombol(h.render(), 'Unduh Laporan').props.onClick();
    u.antre[0].selesai(hasil.pustaka);
    await tunggu();
    assert.ok(hasil.tulisan.includes('Kelas: X-1'), hasil.tulisan.join(' | '));
    assert.ok(jendela.html.includes('<p>Kelas: X-1</p>'));
    assert.deepEqual(diminta.map((url) => url.split('/').at(-1)), ['laporan', 'kop-sekolah', 'kop-sekolah']);
  });

  it('cetak: nama kelas dari server di-escape', async () => {
    u.useQuery = () => ({ data: [{ kelas_id: 11, nama_kelas: '<img src=x>' }], isLoading: false, isError: false });
    const { jendela } = await cetak();
    await tunggu();
    assert.ok(jendela.html.includes('<p>Kelas: &lt;img src=x&gt;</p>'), jendela.html);
    assert.doesNotMatch(jendela.html, /<img/);
  });

  it('cetak: akun berganti selagi menunggu kop, jendela ditutup tanpa data', async () => {
    let selesaikan;
    jawabKop = () => new Promise((selesai) => { selesaikan = selesai; });
    const { jendela } = await cetak();
    m.sesi.naikkanGenerasiSesi();
    selesaikan({ data: { data: { baris: ['A'], logo: null } } });
    await tunggu();
    assert.deepEqual([jendela.html, jendela.dicetak, jendela.ditutup], ['', 0, 1]);
  });
});
