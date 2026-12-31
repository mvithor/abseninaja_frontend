// Muat data dialog Rekap Absensi: tiap jenis dialog punya datanya sendiri, satu permintaan per pembukaan, dan jawaban basi
// (kelas, rentang, atau dialog lama) tidak boleh menimpa yang baru. Jawaban server ditahan lalu dilepas dalam urutan pilihan uji.
import { before, beforeEach, afterEach, describe, it } from 'node:test';
import { setImmediate as giliranBerikut } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

let m;
let u;
const jendelaAsli = globalThis.window;
const dokumenAsli = globalThis.document;

const LAPORAN = '/api/v1/admin-sekolah/rekap/laporan';
const ABSENSI = '/api/v1/admin-sekolah/rekap/generate-absensi-tanggal';

before(async () => {
  m = await muatModulUji({
    rekap: 'src/views/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalList.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.ambil(...a) };',
      '(^|/)(Alerts|PageContainer|ParentCard|RekapAbsensiGlobalTable|PemilihTanggal)$': 'export default function Tiruan() { return null; }',
      '^jspdf(-autotable)?$': 'export default function tiruan() {}; export const jsPDF = tiruan;',
    },
  });
});

beforeEach(() => {
  const permintaan = [];
  u = {
    state: { user: { name: 'Admin Uji' } },
    dispatch: () => {},
    queryClient: new QueryClient(),
    useQuery: () => ({ data: [], isLoading: false, isError: false }),
    permintaan,
    ambil: (url, { params } = {}) => new Promise((selesai, tolak) => permintaan.push({ url, params, selesai, tolak })),
  };
  globalThis.__uji = u;
});

afterEach(() => {
  if (jendelaAsli === undefined) delete globalThis.window; else globalThis.window = jendelaAsli;
  if (dokumenAsli === undefined) delete globalThis.document; else globalThis.document = dokumenAsli;
});

const tunggu = async () => { for (let i = 0; i < 6; i += 1) await giliranBerikut(); };

const laporan = (nama, hadir) => ({ data: { data: [{ nama_siswa: nama, hadir }], namaSekolah: 'SMP Uji' } });
const absensi = (nama) => ({ data: { tanggalArray: ['2026-12-01'], rekap: [{ nama_siswa: nama, absensi: ['✔'] }] } });
/** Jawab permintaan ke-i sesuai alamatnya, dengan nama murid penanda. */
const jawab = async (i, nama, hadir = 7) => {
  const p = u.permintaan[i];
  p.selesai(p.url === LAPORAN ? laporan(nama, hadir) : absensi(nama));
  await tunggu();
};
const gagalkan = async (i, msg = 'boom') => { u.permintaan[i].tolak({ response: { status: 500, data: { msg } } }); await tunggu(); };

const layar = () => {
  const h = renderDangkal(m.rekap.default);
  const cari = (cocok) => cariSemua(h.render(), cocok);
  const tiruan = (prop) => cari((el, n) => n === 'Tiruan' && prop in el.props);
  const dialog = () => cari((_el, n) => n === 'Dialog')[0];
  const dalamDialog = (cocok) => cariSemua(dialog(), cocok);
  return {
    h,
    dialog,
    dalamDialog,
    buka: async (jenis, id) => {
      tiruan('handleLaporan')[0].props[jenis === 'laporan' ? 'handleLaporan' : 'handleAbsensi'](id);
      h.render();
      await tunggu();
    },
    tutup: () => { dialog().props.onClose(); h.render(); },
    tanggal: async (i, nilai) => {
      tiruan('value').filter((el) => typeof el.props.onChange === 'function')[i].props.onChange(nilai);
      h.render();
      await tunggu();
    },
    barisLaporan: () => dalamDialog((el, n) => n === 'TableRow' && String(el.key).startsWith('laporan-'))
      .map((tr) => cariSemua(tr, (_el, n) => n === 'TableCell').map((td) => teksPohon(td.props.children))),
    barisAbsensi: () => dalamDialog((el) => Array.isArray(el.props.rows) && Array.isArray(el.props.columns))[0]?.props.rows ?? null,
    memuat: () => dalamDialog((_el, n) => n === 'CircularProgress').length > 0,
    galat: () => dalamDialog((el, n) => n === 'Alert' && el.props.role === 'alert')[0] ?? null,
    tombol: (teks) => dalamDialog((el, n) => n === 'Button' && teksPohon(el.props.children).trim() === teks)[0] ?? null,
    format: (nilai) => dalamDialog((el) => typeof el.props.onChange === 'function' && el.props.value === 'pdf')[0].props.onChange({ target: { value: nilai } }),
  };
};

const ke = () => u.permintaan.map((p) => `${p.url === LAPORAN ? 'laporan' : 'absensi'}:${p.params.kelasId}`);

describe('rekap absensi: satu permintaan sesuai jenis dialog', () => {
  it('Laporan hanya meminta laporan', async () => {
    const l = layar();
    await l.buka('laporan', 11);
    l.h.render();
    assert.deepEqual(ke(), ['laporan:11']);
    assert.match(u.permintaan[0].params.startDate, /^\d{4}-\d{2}-01$/);
    assert.match(u.permintaan[0].params.endDate, /^\d{4}-\d{2}-(28|29|30|31)$/);
  });

  it('Absensi hanya meminta absensi per tanggal', async () => {
    const l = layar();
    await l.buka('absensi', 11);
    l.h.render();
    assert.deepEqual(ke(), ['absensi:11']);
    assert.equal(u.permintaan[0].url, ABSENSI);
  });

  it('tutup dialog tidak memicu permintaan baru', async () => {
    const l = layar();
    await l.buka('laporan', 11);
    await jawab(0, 'Ani');
    const sebelum = u.permintaan.length;
    l.tutup();
    l.h.render();
    assert.equal(u.permintaan.length, sebelum);
  });
});

describe('rekap absensi: urutan jawaban tidak menentukan isi', () => {
  it('Laporan tetap berisi total laporan walau semua jawaban lain datang belakangan', async () => {
    const l = layar();
    await l.buka('laporan', 11);
    // Selesaikan semua yang terkirim: laporan dulu, lalu yang lain (urutan yang dulu membuat Total 0).
    const urut = u.permintaan.map((p, i) => i).sort((a, b) => Number(u.permintaan[a].url !== LAPORAN) - Number(u.permintaan[b].url !== LAPORAN));
    for (const i of urut) await jawab(i, 'Ani', 7);
    assert.deepEqual(l.barisLaporan(), [['1', 'Ani', '7', '0', '0', '0', '0']]);
  });

  it('Absensi tetap berisi tanda walau jawaban lain datang belakangan', async () => {
    const l = layar();
    await l.buka('absensi', 11);
    const urut = u.permintaan.map((p, i) => i).sort((a, b) => Number(u.permintaan[a].url !== ABSENSI) - Number(u.permintaan[b].url !== ABSENSI));
    for (const i of urut) await jawab(i, 'Ani');
    assert.deepEqual(l.barisAbsensi(), [{ id: 0, nama_siswa: 'Ani', tanggal_0: '✔' }]);
  });

  it('ganti kelas: jawaban kelas lama yang terlambat dibuang', async () => {
    const l = layar();
    await l.buka('laporan', 11);
    const lama = u.permintaan.length;
    l.tutup();
    await l.buka('laporan', 12);
    for (let i = lama; i < u.permintaan.length; i += 1) await jawab(i, 'Kelas Baru');
    for (let i = 0; i < lama; i += 1) await jawab(i, 'Kelas Lama');
    assert.deepEqual(l.barisLaporan().map((b) => b[1]), ['Kelas Baru']);
  });

  it('ganti rentang: jawaban rentang lama dibuang dan penanda memuat bertahan sampai jawaban terbaru', async () => {
    const l = layar();
    await l.buka('laporan', 11);
    await jawab(0, 'Awal');
    await l.tanggal(0, new Date(2026, 0, 5));
    await l.tanggal(0, new Date(2026, 1, 5));
    const [satu, dua] = [u.permintaan.length - 2, u.permintaan.length - 1];
    assert.equal(u.permintaan[dua].params.startDate, '2026-02-05');
    await jawab(satu, 'Januari');
    assert.equal(l.memuat(), true, 'jawaban basi tidak mengakhiri keadaan memuat');
    await jawab(dua, 'Februari');
    assert.equal(l.memuat(), false);
    assert.deepEqual(l.barisLaporan().map((b) => b[1]), ['Februari']);
  });

  it('tanggal dikosongkan: data rentang lama tidak tinggal dan tidak ada permintaan', async () => {
    const l = layar();
    await l.buka('laporan', 11);
    await jawab(0, 'Awal');
    const sebelum = u.permintaan.length;
    await l.tanggal(1, null);
    assert.equal(u.permintaan.length, sebelum);
    assert.deepEqual(l.barisLaporan(), []);
    assert.equal(l.memuat(), false);
  });

  it('Terapkan pada Absensi memuat ulang satu kali', async () => {
    const l = layar();
    await l.buka('absensi', 11);
    await jawab(0, 'Ani');
    const sebelum = u.permintaan.length;
    l.tombol('Terapkan').props.onClick();
    l.h.render();
    assert.equal(u.permintaan.length, sebelum + 1);
    assert.equal(u.permintaan.at(-1).url, ABSENSI);
  });
});

describe('rekap absensi: galat dan memuat milik permintaannya sendiri', () => {
  it('gagal memuat tampil di dalam dialog dengan Coba lagi, bukan sebagai tabel kosong', async () => {
    const l = layar();
    await l.buka('laporan', 11);
    for (let i = 0; i < u.permintaan.length; i += 1) await gagalkan(i);
    assert.ok(l.galat(), 'alert ada di dalam dialog');
    assert.match(teksPohon(l.galat().props.children), /^Gagal mengambil data laporan\./);
    assert.deepEqual(l.barisLaporan(), []);
    const sebelum = u.permintaan.length;
    cariSemua(l.galat().props.action, (_el, n) => n === 'Button')[0].props.onClick();
    l.h.render();
    assert.equal(u.permintaan.length, sebelum + 1);
    await jawab(sebelum, 'Ani');
    assert.equal(l.galat(), null);
    assert.deepEqual(l.barisLaporan().map((b) => b[1]), ['Ani']);
  });

  it('galat milik dialog yang sudah ditutup tidak muncul di dialog berikutnya', async () => {
    const l = layar();
    await l.buka('absensi', 11);
    const lama = u.permintaan.length;
    l.tutup();
    await l.buka('laporan', 11);
    for (let i = 0; i < lama; i += 1) await gagalkan(i);
    assert.equal(l.galat(), null);
    assert.equal(l.memuat(), true, 'permintaan dialog baru masih berjalan');
  });
});

describe('rekap absensi: unduhan memakai data laporan', () => {
  it('tombol Unduh Laporan nonaktif selama data dimuat', async () => {
    const l = layar();
    await l.buka('laporan', 11);
    assert.equal(l.tombol('Unduh Laporan').props.loading, true, 'Button MUI yang memuat juga nonaktif');
    for (let i = 0; i < u.permintaan.length; i += 1) await jawab(i, 'Ani');
    assert.equal(l.tombol('Unduh Laporan').props.loading, false);
    assert.equal(l.tombol('Unduh Laporan').props.disabled, false);
  });

  /** Buka laporan dengan jawaban absensi (bila ada) datang belakangan, lalu unduh dalam format pilihan. */
  const unduh = async (format) => {
    const l = layar();
    await l.buka('laporan', 11);
    for (let i = 0; i < u.permintaan.length; i += 1) await jawab(i, 'Ani', 7);
    l.format(format);
    l.h.render();
    l.tombol('Unduh Laporan').props.onClick();
  };

  it('CSV', async () => {
    const tautan = {};
    globalThis.document = {
      createElement: () => ({ setAttribute: (k, v) => { tautan[k] = v; }, click: () => {} }),
      body: { appendChild: () => {}, removeChild: () => {} },
    };
    await unduh('csv');
    assert.match(decodeURI(tautan.href), /\n1,Ani,7,0,0,0,0$/);
  });

  it('cetak', async () => {
    const tulis = [];
    globalThis.window = { open: () => ({ document: { write: (s) => tulis.push(s), close: () => {} }, print: () => {} }) };
    await unduh('print');
    // Isi jendela ditulis sesudah kop dijawab; di sini server belum punya rutenya.
    const kop = u.permintaan.at(-1);
    assert.equal(kop.url, '/api/v1/admin-sekolah/kop-sekolah');
    kop.tolak({ response: { status: 404 } });
    await tunggu();
    assert.match(tulis.join(''), /<td>Ani<\/td>\s*<td>7<\/td>/);
  });
});
