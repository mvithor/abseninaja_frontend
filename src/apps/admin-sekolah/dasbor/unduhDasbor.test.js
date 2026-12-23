// Unduh laporan: periode, parameter menurut kemampuan server, nama berkas, dan sambungan dialognya.
import { before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import {
  DUKUNGAN_UNDUH, formatBawaan, galatRentang, hasilUnduh, namaDariHeader, permintaanUnduh, pesanGalatUnduh, rentangUnduh,
} from './sumber/unduh.js';

const HARI = '2027-01-25';
const BELAJAR = ['2027-01-18', '2027-01-19', '2027-01-20', '2027-01-21', '2027-01-22', '2027-01-23', HARI];
const TIDAK = { kelas: false, xlsx: false };

describe('periode unduh', () => {
  it('hari ini, 7 hari belajar, bulan ini, dan tanggal pilihan', () => {
    assert.deepEqual(rentangUnduh({ periode: 'hari', hariIni: HARI }), { mulai: HARI, akhir: HARI });
    assert.deepEqual(rentangUnduh({ periode: 'tujuh', hariIni: HARI, hariBelajar: BELAJAR }), { mulai: '2027-01-18', akhir: HARI });
    assert.equal(rentangUnduh({ periode: 'tujuh', hariIni: HARI }), null);
    assert.deepEqual(rentangUnduh({ periode: 'bulan', hariIni: HARI }), { mulai: '2027-01-01', akhir: HARI });
  });

  it('tanggal kosong atau terbalik ditolak', () => {
    assert.match(galatRentang({ mulai: '', akhir: HARI }), /wajib diisi/);
    assert.match(galatRentang({ mulai: HARI, akhir: '2027-01-01' }), /sesudah tanggal akhir/);
    assert.equal(galatRentang({ mulai: HARI, akhir: HARI }), '');
  });
});

describe('parameter menurut kemampuan server', () => {
  const isi = { mulai: HARI, akhir: HARI, kelasId: 'k1', format: 'xlsx' };

  it('belum didukung: kelas_id dan format tidak dikirim, berkas PDF', () => {
    const hasil = permintaanUnduh(isi, TIDAK);
    assert.deepEqual(hasil.params, { tanggal_mulai: HARI, tanggal_akhir: HARI });
    assert.equal(hasil.namaBerkas, `Laporan_Kehadiran_Gerbang_${HARI}_${HARI}.pdf`);
    assert.equal(formatBawaan(TIDAK), 'pdf');
  });

  it('bawaan aplikasi: kelas dan Excel aktif; kelas_id, format, dan nama cadangan berkelas', () => {
    assert.deepEqual(DUKUNGAN_UNDUH, { kelas: true, xlsx: true });
    const hasil = permintaanUnduh({ ...isi, namaKelas: 'X RPL 1' });
    assert.deepEqual(hasil.params, { tanggal_mulai: HARI, tanggal_akhir: HARI, kelas_id: 'k1', format: 'xlsx' });
    assert.equal(hasil.namaBerkas, `Laporan_Kehadiran_Gerbang_X_RPL_1_${HARI}_${HARI}.xlsx`);
    assert.equal(permintaanUnduh({ ...isi, kelasId: null, format: 'pdf' }).params.format, 'pdf');
    assert.equal(formatBawaan(), 'xlsx');
  });

  it('nama lampiran server dipakai dan dibersihkan; jenis mengikuti yang benar-benar diterima', async () => {
    const permintaan = permintaanUnduh({ ...isi, namaKelas: 'X RPL 1' });
    const xlsx = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    assert.equal(
      (await hasilUnduh({ 'content-type': xlsx, 'content-disposition': 'attachment; filename="Laporan_X_RPL_1.xlsx"' }, permintaan)).namaBerkas,
      'Laporan_X_RPL_1.xlsx',
    );
    const jahat = namaDariHeader({ 'content-disposition': 'attachment; filename="../../etc/passwd"' });
    assert.doesNotMatch(jahat, /[\\/]/);
    assert.equal(namaDariHeader({ 'content-disposition': "attachment; filename*=UTF-8''Laporan%20A.pdf" }), 'Laporan A.pdf');
    assert.equal(namaDariHeader({}), '');
    // Selain format yang dipilih bukan berkas laporan: halaman pemeliharaan, JSON, PDF dari server lama.
    const PDF = '%PDF-1.4';
    const XLSX = 'PK\u0003\u0004isi';
    for (const tipe of ['text/html', 'application/json', 'application/pdf; charset=utf-8']) {
      // Byte awal yang cocok pun tidak meloloskan tipe yang jelas lain.
      assert.equal(await hasilUnduh({ 'content-type': tipe }, permintaan, new Blob([XLSX])), null, tipe);
    }
    const pdf = permintaanUnduh({ ...isi, format: 'pdf' });
    assert.equal(await hasilUnduh({ 'content-type': 'text/html; charset=utf-8' }, pdf, new Blob([PDF])), null);
    assert.equal((await hasilUnduh({ 'content-type': 'application/pdf; charset=utf-8' }, pdf)).jenisBerkas, 'application/pdf');
    assert.equal((await hasilUnduh({}, pdf, new Blob([PDF], { type: 'application/pdf' }))).jenisBerkas, 'application/pdf');

    // Tanpa header, tipe blob yang jelas lain tetap menolak walau byte awalnya cocok.
    assert.equal(await hasilUnduh({}, permintaan, new Blob([XLSX], { type: 'text/html' })), null);
    assert.equal(await hasilUnduh({}, pdf, new Blob([PDF], { type: 'application/json' })), null);

    // Tipe kosong atau octet-stream: hanya byte awal yang menentukan.
    for (const headers of [{ 'content-type': 'application/octet-stream' }, {}]) {
      assert.equal((await hasilUnduh(headers, permintaan, new Blob([XLSX]))).jenisBerkas, xlsx);
      assert.equal((await hasilUnduh(headers, pdf, new Blob([PDF]))).jenisBerkas, 'application/pdf');
      for (const badan of [PDF, '<html></html>', '{"msg":"x"}', 'PK', '']) {
        assert.equal(await hasilUnduh(headers, permintaan, new Blob([badan])), null, `xlsx ${badan}`);
      }
      assert.equal(await hasilUnduh(headers, pdf, new Blob([XLSX])), null);
      assert.equal(await hasilUnduh(headers, pdf, undefined), null);
    }
  });

  it('pesan galat dibaca dari blob JSON; kelas bukan milik sekolah dan 429 punya teks sendiri', async () => {
    const blob = (isiBlob, status) => ({ response: { status, data: new Blob([JSON.stringify(isiBlob)]) } });
    assert.equal(await pesanGalatUnduh(blob({ msg: 'Periode terlalu panjang' }, 400)), 'Periode terlalu panjang');
    assert.match(await pesanGalatUnduh(blob({ kode: 'TIDAK_DITEMUKAN' }, 404)), /Kelas itu tidak ditemukan/);
    assert.match(await pesanGalatUnduh(blob({}, 429)), /Terlalu sering/);
    assert.equal(await pesanGalatUnduh(new Error('x')), 'Gagal mengunduh laporan.');
  });
});

describe('dialog unduh', () => {
  let m;
  const panggilan = [];
  before(async () => {
    m = await muatModulUji({ unduh: 'src/apps/admin-sekolah/dasbor/blok/DialogUnduh.jsx' }, {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: (url, opsi) => globalThis.__unduh(url, opsi) };',
        'konteksToast\\.js$': 'export const useToast = () => () => {};',
      },
    });
  });
  beforeEach(() => {
    panggilan.length = 0;
    globalThis.__uji = {
      state: { user: { timezone_sekolah: 'Asia/Jakarta' } },
      useQuery: () => ({ data: { hari: BELAJAR.map((tanggal) => ({ tanggal })), kelas: [{ id: 'k1', nama: 'X RPL 1', tingkatId: 't', tingkat: 'X', jumlahMurid: 36 }] } }),
    };
  });

  const buka = (dukungan, hariIni = HARI) => renderDangkal(m.unduh.default, { hariIni, onTutup() {}, ...(dukungan && { dukungan }) });
  const kartu = (layar, nilai) => cariSemua(layar.render(), (el, k) => k === 'KartuPilih' && el.props.nilai === nilai)[0].props;
  const dropdown = (layar) => cariNama(layar.render(), 'Dropdown').props;
  const utama = (layar) => cariNama(layar.render(), 'DialogDasbor').props.utama.props;

  it('belum didukung: Excel dan kelas tertentu nonaktif berketerangan, PDF terpilih', () => {
    const layar = buka(TIDAK);
    assert.equal(kartu(layar, 'xlsx').nonaktif, true);
    assert.equal(kartu(layar, 'xlsx').keterangan, 'Belum tersedia');
    assert.equal(kartu(layar, 'pdf').dipilih, true);
    const opsi = dropdown(layar).opsi.filter((o) => o.nilai.startsWith('k:'));
    assert.deepEqual(opsi.map((o) => [o.nonaktif, o.kecil]), [[true, 'Belum tersedia']]);
    assert.equal(dropdown(layar).teks, 'Semua kelas (1)');
  });

  it('klik ganda satu permintaan; didukung: kelas_id dan format=xlsx ikut', async () => {
    let lepas;
    globalThis.__unduh = (url, opsi) => { panggilan.push([url, opsi.params]); return new Promise((_ok, gagal) => { lepas = gagal; }); };
    const layar = buka();
    assert.equal(kartu(layar, 'xlsx').dipilih, true);
    kartu(layar, 'tujuh').onUbah();
    dropdown(layar).onPilih('k:k1');
    const tombol = utama(layar);
    mock.timers.enable({ apis: ['Date'], now: Date.parse(`${HARI}T04:00:00Z`) });
    const pertama = tombol.onClick();
    mock.timers.reset();
    tombol.onClick();
    assert.equal(panggilan.length, 1);
    assert.deepEqual(panggilan[0][1], { tanggal_mulai: '2027-01-18', tanggal_akhir: HARI, kelas_id: 'k1', format: 'xlsx' });
    assert.equal(utama(layar).disabled, true);
    lepas(Object.assign(new Error('x'), { response: { status: 400, data: { msg: 'Ditolak server' } } }));
    await pertama;
    assert.equal(utama(layar).disabled, false);
    assert.equal(cariNama(layar.render(), 'DialogDasbor').props.galat.props.children, 'Ditolak server');
  });

  it('200 yang bukan berkas tidak disimpan; pesan JSON tetap terbaca, selain itu pesan galat biasa', async () => {
    const disimpan = [];
    globalThis.document = { createElement: () => ({ setAttribute() {}, click: () => disimpan.push(1), remove() {} }), body: { appendChild() {} } };
    try {
      for (const [format, badan, tipe, pesan] of [
        ['xlsx', '<html>pemeliharaan</html>', 'text/html', 'Gagal mengunduh laporan.'],
        ['pdf', '<html>pemeliharaan</html>', 'text/html', 'Gagal mengunduh laporan.'],
        ['xlsx', JSON.stringify({ msg: 'Server sedang dirawat' }), 'application/json', 'Server sedang dirawat'],
        ['xlsx', '%PDF-1.4', 'application/pdf', 'Gagal mengunduh laporan.'],
      ]) {
        globalThis.__unduh = async () => ({ data: new Blob([badan], { type: tipe }), headers: { 'content-type': tipe } });
        const layar = buka();
        kartu(layar, format).onUbah();
        await utama(layar).onClick();
        assert.equal(cariNama(layar.render(), 'DialogDasbor').props.galat?.props.children, pesan, `${format} ${tipe}`);
      }
      assert.equal(disimpan.length, 0);
    } finally {
      delete globalThis.document;
    }
  });

  it('berkas sah tanpa tipe atau bertipe octet-stream tersimpan dengan tipe yang dipilih', async () => {
    const disimpan = [];
    let blobDibuat;
    const urlAsli = URL.createObjectURL;
    URL.createObjectURL = (b) => { blobDibuat = b; return 'blob:uji'; };
    globalThis.document = {
      createElement: () => { const a = {}; return { setAttribute: (n, v) => { a[n] = v; }, click: () => disimpan.push(a.download), remove() {} }; },
      body: { appendChild() {} },
    };
    try {
      for (const [format, badan, headers, tipeBlob] of [
        ['pdf', '%PDF-1.4', {}, 'application/pdf'],
        ['pdf', '%PDF-1.4', {}, ''],
        ['xlsx', 'PK\u0003\u0004isi', { 'content-type': 'application/octet-stream' }, 'application/octet-stream'],
      ]) {
        globalThis.__unduh = async () => ({ data: new Blob([badan], { type: tipeBlob }), headers });
        const layar = buka();
        kartu(layar, format).onUbah();
        await utama(layar).onClick();
        assert.match(disimpan.at(-1), new RegExp(`\\.${format}$`));
        assert.equal(blobDibuat.type, format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      }
      assert.equal(disimpan.length, 3);
    } finally {
      URL.createObjectURL = urlAsli;
      delete globalThis.document;
    }
  });

  // Temuan 4: detak menit belum jalan, tanggal sekolah sudah berganti.
  const tekanPada = async (waktu, { zona = 'Asia/Jakarta', hariIni, periode } = {}) => {
    mock.timers.enable({ apis: ['Date'], now: Date.parse(waktu) });
    try {
      globalThis.__uji.state = { user: { timezone_sekolah: zona } };
      globalThis.__unduh = async (_url, opsi) => { panggilan.push(opsi.params); throw Object.assign(new Error('x'), { response: { status: 400, data: {} } }); };
      const layar = buka(undefined, hariIni);
      if (periode) kartu(layar, periode).onUbah();
      await utama(layar).onClick();
      return layar;
    } finally {
      mock.timers.reset();
    }
  };

  it('"Hari ini" dan "Bulan ini" memakai tanggal sekolah saat ditekan, juga melewati bulan', async () => {
    // 26 Jan 00.00.10 WIB, sedangkan dialog masih memegang 25 Jan.
    await tekanPada('2027-01-25T17:00:10Z', { hariIni: '2027-01-25' });
    assert.deepEqual([panggilan[0].tanggal_mulai, panggilan[0].tanggal_akhir], ['2027-01-26', '2027-01-26']);
    await tekanPada('2027-01-31T17:00:10Z', { hariIni: '2027-01-31', periode: 'bulan' });
    assert.deepEqual([panggilan[1].tanggal_mulai, panggilan[1].tanggal_akhir], ['2027-02-01', '2027-02-01']);
    // WIT sudah berganti hari saat UTC masih 25 Jan.
    await tekanPada('2027-01-25T15:00:10Z', { zona: 'Asia/Jayapura', hariIni: '2027-01-25' });
    assert.equal(panggilan[2].tanggal_mulai, '2027-01-26');
  });

  it('"7 hari belajar" menunggu peta bertanggal hari ini', async () => {
    globalThis.__uji.useQuery = () => ({ data: { tanggal: '2027-01-25', hari: BELAJAR.map((tanggal) => ({ tanggal })), kelas: [] } });
    const layar = await tekanPada('2027-01-25T17:00:10Z', { hariIni: '2027-01-25', periode: 'tujuh' });
    assert.equal(panggilan.length, 0);
    assert.match(cariNama(layar.render(), 'DialogDasbor').props.galat.props.children, /sudah berganti/);
    assert.equal(kartu(layar, 'tujuh').nonaktif, true);
  });
});
