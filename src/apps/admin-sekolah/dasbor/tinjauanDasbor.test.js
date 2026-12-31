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
    ringkasan: 'src/apps/admin-sekolah/dasbor/blok/Ringkasan.jsx',
    garis: 'src/apps/admin-sekolah/dasbor/blok/Sparkline.jsx',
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
    // Temuan 8: selnya muncul lagi tanpa pilihan baru, popover tetap tertutup.
    assert.equal(popover(prop(tanggal(7))).anchorEl, null);
    assert.equal(cariNama(layar.render(), 'IsiSel'), null);
    // Bergeser satu hari selagi terbuka: tanggal yang sama kini di kolom lain.
    semua(layar.render(), 'ButtonBase')[6].props.onClick({ currentTarget: 'pemicu' });
    assert.equal(cariNama(layar.render(prop(tanggal(8).slice(1))), 'IsiSel').props.sel.tanggal, '2027-01-24');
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

describe('catatan "belum final" tanpa elemen terlihat baru', () => {
  const CATATAN = 'Angka hari ini belum final';
  const sel = (catatan) => ({
    kunci: 'hadir', label: 'Hadir hari ini', nilai: '91,7', satuan: '%', satuanRingkas: '%', catatan,
    selisih: { arah: 'turun', teks: 'turun 0,4 poin dari Senin lalu' }, seri: [{ nilai: 1, teks: 'Sen 25: 91,7%', catatan }],
  });
  const pasang = (isi) => {
    globalThis.__uji = {
      useQuery: () => ({ data: { tanggal: null }, error: null, refetch() {} }),
      state: { user: { timezone_sekolah: 'Asia/Jakarta' } },
    };
    // `Sel` diambil dari pohon Ringkasan lewat anak fungsi IsiKueri.
    const blok = renderDangkal(m.ringkasan.default, { onSesi() {} });
    const gambar = cariNama(blok.render(), 'IsiKueri').props.children;
    // Dibongkar supaya interval jam tidak menahan proses uji.
    blok.bongkar();
    const ringkasan = {
      tanggal: '2027-01-25', hariIni: { tanggal: '2027-01-25', hariSekolah: true, lengkap: false, sesiWajib: null, sesiBelumDiisi: null },
      pembanding: null, seri: [],
    };
    const jenis = semua(gambar(ringkasan), 'Sel')[0].type;
    const layar = renderDangkal(jenis, { sel: isi, indeks: 0, onSesi() {} });
    const pemicu = () => cariSemua(layar.render(), (el) => Boolean(el.props['aria-describedby']))[0].props;
    const tooltip = () => cariNama(layar.render(), 'Tooltip').props;
    return { layar, pemicu, tooltip };
  };
  const elemen = (cocok) => ({ target: { matches: () => cocok } });

  it('tooltip baris selisih: diarahkan atau fokus papan ketik, tidak pada klik; dibacakan lewat deskripsi', () => {
    const { layar, pemicu, tooltip } = pasang(sel(CATATAN));
    assert.equal(tooltip().title, CATATAN);
    assert.equal(tooltip().open, false);
    tooltip().onOpen();
    assert.equal(tooltip().open, true);
    tooltip().onClose();
    pemicu().onFocus(elemen(false));
    assert.equal(tooltip().open, false, 'fokus dari klik tidak membukanya');
    pemicu().onFocus(elemen(true));
    assert.equal(tooltip().open, true);
    pemicu().onBlur();
    assert.equal(tooltip().open, false);
    const deskripsi = cariSemua(layar.render(), (el) => el.type === 'span' && el.props.hidden)[0];
    assert.match(teksPohon(deskripsi), /^Angka hari ini belum final, Sen 25/);
    assert.doesNotMatch(teksPohon(cariNama(layar.render(), 'Tooltip')), /belum final/);
  });

  it('tanpa catatan: tooltip tidak pernah terbuka', () => {
    const { pemicu, tooltip } = pasang(sel(null));
    pemicu().onFocus(elemen(true));
    tooltip().onOpen();
    assert.equal(tooltip().open, false);
  });

  it('tooltip titik hari ini pada sparkline memuat catatan', () => {
    const judul = (catatan) => {
      globalThis.__uji = {};
      const seri = [{ nilai: 1, teks: 'Sab 23: 93%', catatan: null }, { nilai: 2, teks: 'Sen 25: 91,7%', catatan }];
      return cariNama(renderDangkal(m.garis.default, { seri }).render(), 'Tooltip').props.title;
    };
    assert.equal(judul(CATATAN), `Sen 25: 91,7%. ${CATATAN}`);
    assert.equal(judul(null), 'Sen 25: 91,7%');
  });
});
