// FIT-W butir 5 (C SEDANG 2): tanggal bawaan dan validasi Jurnal BK memakai hari sekolah, bukan jam peramban. Jam ditiru
// (Date), zona proses uji diganti lewat TZ, dan zona sekolah dari sesi; tidak bergantung jam atau zona mesin pengujinya.
import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import {
  PESAN_TANGGAL_SETELAH_HARI_INI, PESAN_TANGGAL_TIDAK_SAH, galatTanggalJurnal, periksaTanggalJurnal, tanggalAwalJurnal,
} from './tanggalJurnal.js';
import { formatTanggalYMD } from '../../../components/perangkat-ajar/perangkatAjarConfig.js';

const TZ_ASLI = process.env.TZ;
const tzProses = (zona) => { process.env.TZ = zona; };
after(() => { if (TZ_ASLI === undefined) delete process.env.TZ; else process.env.TZ = TZ_ASLI; });

// 12 Desember 2026 15.30 UTC: Jakarta 22.30 (12), Makassar 23.30 (12), Jayapura 00.30 (13 Desember).
const SAAT = Date.UTC(2026, 11, 12, 15, 30, 0);

let m;
before(async () => {
  // Jaringan dan store tidak dipakai formulir ini; keduanya diganti agar impor transitif tidak memasang Redux Persist.
  m = await muatModulUji({ form: 'src/apps/guru-bk/jurnal/JurnalForm.jsx' }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };',
      '(^|/)store/Store$': 'export const persistor = { purge: async () => {} }; export const store = {};',
    },
  });
});

beforeEach(() => { mock.timers.enable({ apis: ['Date'], now: SAAT }); });
afterEach(() => mock.timers.reset());

const NILAI_LENGKAP = { siswa: [{ id: 1, nama: 'Murid Uji' }], kategori: 'perilaku', judul: 'Judul uji', jam_mulai: '08:00' };

function pasang({ zonaSekolah, entri, nilaiAwal = NILAI_LENGKAP, kirim }) {
  globalThis.__uji = { state: { user: { timezone_sekolah: zonaSekolah } } };
  const layar = renderDangkal(m.form.default, {
    entri, nilaiAwal, onSubmit: kirim, onCancel: () => {}, isSubmitting: false,
  });
  return {
    layar,
    pohon: () => layar.render(),
    tanggal: () => formatTanggalYMD(cariNama(layar.render(), 'PemilihTanggal').props.value),
    maksimum: () => formatTanggalYMD(cariNama(layar.render(), 'PemilihTanggal').props.maxDate),
    pilihTanggal: (d) => cariNama(layar.render(), 'PemilihTanggal').props.onChange(d),
    // Penangan kirim dari render saat ini; dapat disimpan dan dipanggil kemudian tanpa render ulang (seperti React sungguhan).
    penanganKirim: () => cariSemua(layar.render(), (el) => typeof el.props?.onSubmit === 'function')[0].props.onSubmit,
    kirim: () => cariSemua(layar.render(), (el) => typeof el.props?.onSubmit === 'function')[0].props.onSubmit({ preventDefault() {} }),
    galat: () => cariSemua(layar.render(), (_el, n) => n === 'Alert').map((a) => a.props.children).flat().join(''),
  };
}

describe('fungsi murni tanggal Jurnal BK', () => {
  it('tanggal awal: hari sekolah untuk catatan baru, tanggal entri untuk ubah', () => {
    assert.equal(formatTanggalYMD(tanggalAwalJurnal(null, '2026-12-13')), '2026-12-13');
    assert.equal(formatTanggalYMD(tanggalAwalJurnal({ tanggal: '2026-11-30' }, '2026-12-13')), '2026-11-30');
  });

  it('galat hanya bila tanggal setelah hari sekolah; sama atau sebelum lolos; masukan rusak tidak melempar', () => {
    const tgl = (y, mo, d) => new Date(y, mo - 1, d);
    assert.equal(galatTanggalJurnal(tgl(2026, 12, 13), '2026-12-12'), PESAN_TANGGAL_SETELAH_HARI_INI);
    assert.equal(galatTanggalJurnal(tgl(2026, 12, 12), '2026-12-12'), null);
    assert.equal(galatTanggalJurnal(tgl(2026, 12, 1), '2026-12-12'), null);
    assert.equal(galatTanggalJurnal(tgl(2027, 1, 1), '2026-12-31'), PESAN_TANGGAL_SETELAH_HARI_INI);
    assert.equal(galatTanggalJurnal(null, '2026-12-12'), null);
    assert.equal(galatTanggalJurnal(tgl(2026, 12, 13), undefined), null);
  });
});

describe('JurnalForm: tanggal bawaan mengikuti hari sekolah, bukan zona proses', () => {
  it('peramban Makassar (12 Des), sekolah Jayapura (13 Des): tanggal bawaan 13 Des dan batas pemilih 13 Des', () => {
    tzProses('Asia/Makassar');
    assert.equal(new Date().getDate(), 12, 'kontrol: jam peramban masih 12 Desember');
    const f = pasang({ zonaSekolah: 'Asia/Jayapura' });
    assert.equal(f.tanggal(), '2026-12-13');
    assert.equal(f.maksimum(), '2026-12-13');
  });

  it('peramban Jayapura (13 Des), sekolah Jakarta (12 Des): tanggal bawaan 12 Des, tidak melewati batas pemilih', () => {
    tzProses('Asia/Jayapura');
    assert.equal(new Date().getDate(), 13, 'kontrol: jam peramban sudah 13 Desember');
    const f = pasang({ zonaSekolah: 'Asia/Jakarta' });
    assert.equal(f.tanggal(), '2026-12-12');
    assert.equal(f.maksimum(), '2026-12-12');
  });

  it('zona proses sama dengan zona sekolah: tidak berubah; zona New York (tanggal 12) dengan sekolah Jayapura memberi 13', () => {
    tzProses('Asia/Jakarta');
    assert.equal(pasang({ zonaSekolah: 'Asia/Jakarta' }).tanggal(), '2026-12-12');
    tzProses('America/New_York');
    assert.equal(pasang({ zonaSekolah: 'Asia/Jayapura' }).tanggal(), '2026-12-13');
  });

  it('tanggal eksplisit dari jadwal dipertahankan; entri yang diubah memakai tanggal entri', () => {
    tzProses('Asia/Makassar');
    const dariJadwal = pasang({ zonaSekolah: 'Asia/Jayapura', nilaiAwal: { ...NILAI_LENGKAP, tanggal: new Date(2026, 11, 10) } });
    assert.equal(dariJadwal.tanggal(), '2026-12-10');
    const ubah = pasang({ zonaSekolah: 'Asia/Jayapura', entri: { tanggal: '2026-12-01', jam_mulai: '08:00', siswa: NILAI_LENGKAP.siswa, kategori: { kode: 'perilaku' }, judul: 'Judul uji' }, nilaiAwal: {} });
    assert.equal(ubah.tanggal(), '2026-12-01');
  });
});

describe('JurnalForm: validasi ulang saat kirim terhadap hari sekolah', () => {
  it('kirim tanpa mengubah tanggal memakai hari sekolah (13 Des) walau peramban 12 Des', () => {
    tzProses('Asia/Makassar');
    const dikirim = [];
    const f = pasang({ zonaSekolah: 'Asia/Jayapura', kirim: (payload) => dikirim.push(payload) });
    f.kirim();
    assert.equal(dikirim.length, 1);
    assert.equal(dikirim[0].tanggal, '2026-12-13');
  });

  it('tanggal setelah hari sekolah ditolak dengan pesan dan tidak dikirim', () => {
    tzProses('Asia/Makassar');
    const dikirim = [];
    const f = pasang({ zonaSekolah: 'Asia/Jakarta', kirim: (payload) => dikirim.push(payload) });
    f.pilihTanggal(new Date(2026, 11, 13)); // hari sekolah Jakarta masih 12 Desember
    f.kirim();
    assert.equal(dikirim.length, 0);
    assert.equal(f.galat(), PESAN_TANGGAL_SETELAH_HARI_INI);
  });

  it('dievaluasi saat kirim, bukan hasil render lama: lewat tengah malam sekolah, tanggal baru diterima', () => {
    tzProses('Asia/Makassar');
    const dikirim = [];
    const f = pasang({ zonaSekolah: 'Asia/Jakarta', kirim: (payload) => dikirim.push(payload) });
    assert.equal(f.maksimum(), '2026-12-12');
    f.pilihTanggal(new Date(2026, 11, 13));
    f.kirim();
    assert.equal(dikirim.length, 0, 'sebelum tengah malam sekolah: ditolak');
    // Penangan dari render sebelum tengah malam dipanggil sesudahnya, tanpa render ulang: hari sekolah dibaca saat kirim.
    const penangan = f.penanganKirim();
    mock.timers.tick(2 * 60 * 60 * 1000); // Jakarta 00.30, 13 Desember
    penangan({ preventDefault() {} });
    assert.equal(dikirim.length, 1, 'sesudah tengah malam sekolah: diterima tanpa render ulang');
    assert.equal(dikirim[0].tanggal, '2026-12-13');
  });

  it('tanggal lampau dan tanggal hari ini lolos', () => {
    tzProses('Asia/Jakarta');
    const dikirim = [];
    const f = pasang({ zonaSekolah: 'Asia/Jakarta', kirim: (payload) => dikirim.push(payload) });
    f.pilihTanggal(new Date(2026, 11, 1));
    f.kirim();
    f.pilihTanggal(new Date(2026, 11, 12));
    f.kirim();
    assert.deepEqual(dikirim.map((p) => p.tanggal), ['2026-12-01', '2026-12-12']);
  });
});

describe('tanggal tidak sah dari pemilih (Invalid Date)', () => {
  it('periksaTanggalJurnal: YMD dibentuk sekali; Invalid Date ditolak; kosong bukan galat tanggal', () => {
    assert.deepEqual(periksaTanggalJurnal(new Date(2026, 11, 10), '2026-12-12'), { ymd: '2026-12-10', galat: null });
    assert.deepEqual(periksaTanggalJurnal(new Date('bukan tanggal'), '2026-12-12'), { ymd: null, galat: PESAN_TANGGAL_TIDAK_SAH });
    assert.deepEqual(periksaTanggalJurnal(new Date(2026, 11, 13), '2026-12-12'), { ymd: '2026-12-13', galat: PESAN_TANGGAL_SETELAH_HARI_INI });
    assert.deepEqual(periksaTanggalJurnal(null, '2026-12-12'), { ymd: null, galat: null });
    assert.equal(galatTanggalJurnal(new Date(NaN), '2026-12-12'), PESAN_TANGGAL_TIDAK_SAH);
  });

  it('submit dengan Invalid Date pada tanggal ditolak: tidak ada payload dengan tanggal null, ada pesan', () => {
    tzProses('Asia/Jakarta');
    const dikirim = [];
    const f = pasang({ zonaSekolah: 'Asia/Jakarta', kirim: (payload) => dikirim.push(payload) });
    f.pilihTanggal(new Date('bukan tanggal'));
    f.kirim();
    assert.equal(dikirim.length, 0);
    assert.equal(f.galat(), PESAN_TANGGAL_TIDAK_SAH);
    f.pilihTanggal(new Date(2026, 11, 11));
    f.kirim();
    assert.deepEqual(dikirim.map((p) => p.tanggal), ['2026-12-11'], 'sesudah dikoreksi terkirim, memakai YMD yang divalidasi');
  });

  it('tanggal tindak lanjut tidak sah ditolak; yang sah dikirim apa adanya; tanpa tindak lanjut tetap null', () => {
    tzProses('Asia/Jakarta');
    const dikirim = [];
    const awal = { ...NILAI_LENGKAP, status: 'tindak_lanjut', rencana: 'Pantau', tanggal_tl: new Date('bukan tanggal') };
    const f = pasang({ zonaSekolah: 'Asia/Jakarta', nilaiAwal: awal, kirim: (payload) => dikirim.push(payload) });
    f.kirim();
    assert.equal(dikirim.length, 0);
    assert.equal(f.galat(), PESAN_TANGGAL_TIDAK_SAH);
    const g = pasang({ zonaSekolah: 'Asia/Jakarta', nilaiAwal: { ...awal, tanggal_tl: new Date(2026, 11, 20) }, kirim: (payload) => dikirim.push(payload) });
    g.kirim();
    assert.equal(dikirim[0].tindak_lanjut.tanggal, '2026-12-20');
  });
});
