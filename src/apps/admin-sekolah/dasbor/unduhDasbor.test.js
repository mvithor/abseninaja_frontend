// Unduh laporan: periode, parameter menurut kemampuan server, nama berkas, dan sambungan dialognya.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { DUKUNGAN_UNDUH, formatBawaan, galatRentang, permintaanUnduh, pesanGalatUnduh, rentangUnduh } from './sumber/unduh.js';

const HARI = '2027-01-25';
const BELAJAR = ['2027-01-18', '2027-01-19', '2027-01-20', '2027-01-21', '2027-01-22', '2027-01-23', HARI];
const SEMUA = { kelas: true, xlsx: true };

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
    assert.deepEqual(DUKUNGAN_UNDUH, { kelas: false, xlsx: false });
    const hasil = permintaanUnduh(isi);
    assert.deepEqual(hasil.params, { tanggal_mulai: HARI, tanggal_akhir: HARI });
    assert.equal(hasil.namaBerkas, `Laporan_Kehadiran_Gerbang_${HARI}_${HARI}.pdf`);
    assert.equal(formatBawaan(), 'pdf');
  });

  it('didukung: kelas_id dan format dikirim, nama berkas .xlsx', () => {
    const hasil = permintaanUnduh(isi, SEMUA);
    assert.deepEqual(hasil.params, { tanggal_mulai: HARI, tanggal_akhir: HARI, kelas_id: 'k1', format: 'xlsx' });
    assert.match(hasil.namaBerkas, /\.xlsx$/);
    assert.match(hasil.jenisBerkas, /spreadsheetml/);
    assert.deepEqual(permintaanUnduh({ ...isi, kelasId: null, format: 'pdf' }, SEMUA).params.format, 'pdf');
    assert.equal(formatBawaan(SEMUA), 'xlsx');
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

  const buka = (dukungan) => renderDangkal(m.unduh.default, { hariIni: HARI, onTutup() {}, ...(dukungan && { dukungan }) });
  const kartu = (layar, nilai) => cariSemua(layar.render(), (el, k) => k === 'KartuPilih' && el.props.nilai === nilai)[0].props;
  const dropdown = (layar) => cariNama(layar.render(), 'Dropdown').props;
  const utama = (layar) => cariNama(layar.render(), 'DialogDasbor').props.utama.props;

  it('belum didukung: Excel dan kelas tertentu nonaktif berketerangan, PDF terpilih', () => {
    const layar = buka();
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
    const layar = buka(SEMUA);
    kartu(layar, 'tujuh').onUbah();
    dropdown(layar).onPilih('k:k1');
    const tombol = utama(layar);
    const pertama = tombol.onClick();
    tombol.onClick();
    assert.equal(panggilan.length, 1);
    assert.deepEqual(panggilan[0][1], { tanggal_mulai: '2027-01-18', tanggal_akhir: HARI, kelas_id: 'k1', format: 'xlsx' });
    assert.equal(utama(layar).disabled, true);
    lepas(Object.assign(new Error('x'), { response: { status: 400, data: { msg: 'Ditolak server' } } }));
    await pertama;
    assert.equal(utama(layar).disabled, false);
    assert.equal(cariNama(layar.render(), 'DialogDasbor').props.galat.props.children, 'Ditolak server');
  });
});
