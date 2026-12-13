// Temuan tinjauan dasbor yang berada di komponen (3, 5, 8, 9, 12, 14), dijalankan dengan alat uji dangkal.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    kartu: 'src/apps/admin-sekolah/dasbor/umum/Kartu.jsx',
    rincian: 'src/apps/admin-sekolah/dasbor/blok/DialogRincianIzin.jsx',
    tolak: 'src/apps/admin-sekolah/dasbor/blok/DialogTolak.jsx',
    peta: 'src/apps/admin-sekolah/dasbor/blok/PetaPanas.jsx',
    kepala: 'src/apps/admin-sekolah/dasbor/blok/KepalaHalaman.jsx',
    agenda: 'src/apps/admin-sekolah/dasbor/blok/AgendaBersyarat.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: async (url) => globalThis.__ambil(url) };',
      '^@mui/material$': "const m = require('uji:pabrik')('material'); m.useMediaQuery = () => Boolean(globalThis.__uji.ponsel); m.useTheme = () => ({}); module.exports = m;",
    },
  });
});

const semua = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);
const galat404 = Object.assign(new Error('404'), { response: { status: 404, data: { msg: 'Lampiran tidak tersedia' } } });

describe('temuan 3: agenda dimuat ulang sesudah suntingan kalender', () => {
  it('kuncinya di bawah awalan yang diinvalidasi halaman agenda', () => {
    const kunci = [];
    globalThis.__uji = { state: { user: { userId: 'u1', timezone_sekolah: 'Asia/Jakarta' } }, useQuery: (o) => { kunci.push(o.queryKey); return {}; } };
    renderDangkal(() => { m.agenda.default(); return null; }).bongkar();
    assert.deepEqual(kunci[0].slice(0, 3), ['agenda-akademik', 'u1', 'dasbor']);
  });
});

describe('temuan 5: muat ulang gagal dinyatakan', () => {
  const isi = (kueri, hariIni) => renderDangkal(m.kartu.IsiKueri, { kueri: { refetch() {}, ...kueri }, hariIni, children: () => 'angka' }).render();

  it('data lama ditampilkan bersama penanda usang; tanpa galat tidak ada penanda', () => {
    assert.equal(semua(isi({ data: {}, error: new Error('x') }), 'DataUsang').length, 1);
    assert.equal(semua(isi({ data: {}, error: null }), 'DataUsang').length, 0);
  });

  it('temuan 6: tanggal jawaban yang lain tidak digambar', () => {
    const pohon = isi({ data: { tanggal: '2027-01-24' } }, '2027-01-25');
    assert.equal(pohon.props.children, 'Menunggu data hari ini.');
  });
});

describe('temuan 8: lampiran lama yang hanya punya public ID', () => {
  const lampiran = (detail) => {
    globalThis.__uji = { useQuery: () => ({ data: detail, isLoading: false, isError: false }) };
    const pohon = renderDangkal(m.rincian.default, { butir: { jenis: 'murid', id: 'i1', nama: 'Bunga', jenisIzin: 'Izin', asli: {} }, onTutup() {} }).render();
    return cariNama(pohon, 'Lampiran');
  };
  const jalankan = (elemen) => {
    let opsi;
    globalThis.__uji = { useQuery: (o) => { opsi = o; return { data: undefined }; } };
    renderDangkal(elemen.type, elemen.props).render();
    return opsi;
  };

  it('rute lampiran-url ditanya walau detail tidak menyebut lampiran; "tidak tersedia" berarti kosong', async () => {
    const opsi = jalankan(lampiran({ lampiran: null }));
    assert.equal(opsi.enabled, true);
    globalThis.__ambil = async (url) => { assert.match(url, /perizinan-siswa\/i1\/lampiran-url$/); throw galat404; };
    assert.equal(await opsi.queryFn(), null);
    globalThis.__ambil = async () => { throw Object.assign(new Error('500'), { response: { status: 500 } }); };
    await assert.rejects(opsi.queryFn);
    assert.equal(jalankan(lampiran({ ada_lampiran: false })).enabled, false);
  });
});

describe('temuan 9: popover peta mengikuti tanggal, bukan kolom', () => {
  const tanggal = (n) => Array.from({ length: n }, (_v, i) => `2027-01-${18 + i}`);
  const prop = (hari) => ({
    hariIni: hari.at(-1),
    judul: 'x',
    hari: hari.map((t) => ({ tanggal: t, lengkap: true })),
    kelas: [{ id: 1, nama: 'X 1', jumlahMurid: 30, harian: hari.map((t) => ({ tanggal: t, lengkap: true, kbm: true, tidakHadir: 1 })) }],
  });

  it('jendela bergeser atau menyusut: sel yang sama tetap dirujuk, atau popover tertutup', () => {
    globalThis.__uji = {};
    const layar = renderDangkal(m.peta.default, prop(tanggal(7)));
    const sel = semua(layar.render(), 'ButtonBase');
    sel[6].props.onClick({ currentTarget: 'pemicu' });
    const popover = (p) => cariNama(layar.render(p), 'LapisanPopover').props;
    assert.equal(popover().anchorEl, 'pemicu');
    // Menyusut menjadi enam hari: tanggal yang dibuka hilang.
    assert.equal(popover(prop(tanggal(6))).anchorEl, null);
    // Bergeser satu hari: tanggal yang sama kini di kolom lain.
    const geser = prop(tanggal(8).slice(1));
    assert.equal(cariNama(layar.render(geser), 'IsiSel').props.sel.tanggal, '2027-01-24');
  });
});

describe('temuan 12: dialog tolak selama jeda 429', () => {
  it('"Tolak izin" nonaktif, "Batal" tetap aktif', () => {
    const pohon = renderDangkal(m.tolak.default, { butir: { nama: 'x' }, sibuk: false, jeda: true, onBatal() {}, onKirim() {} }).render();
    const dialog = cariNama(pohon, 'DialogDasbor').props;
    assert.equal(dialog.utama.props.disabled, true);
    assert.equal(dialog.batal.props.disabled, false);
  });
});

describe('temuan 14: urutan tombol kepala sama dengan urutan tampil', () => {
  const tombol = (ponsel) => {
    globalThis.__uji = { ponsel, state: { user: { sekolahNama: 'S', timezone_sekolah: 'Asia/Jakarta' } }, useQuery: () => ({}) };
    const layar = renderDangkal(m.kepala.default);
    const hasil = semua(layar.render(), 'Button').map((b) => teksPohon(b));
    layar.bongkar();
    return hasil;
  };

  it('ponsel: Scan lebih dulu di DOM; desktop: Scan paling kanan', () => {
    assert.deepEqual(tombol(true), ['Scan QR-Code', 'Unduh Laporan', 'Absensi Manual']);
    assert.deepEqual(tombol(false), ['Unduh Laporan Kehadiran', 'Absensi Manual', 'Scan QR-Code']);
  });
});
