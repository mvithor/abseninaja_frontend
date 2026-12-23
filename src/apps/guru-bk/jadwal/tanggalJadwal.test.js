// FIT-W putaran 2 (SARAN Jadwal Konseling BK): nilai awal dan batas tanggal memakai hari sekolah, bukan jam peramban; tanggal
// eksplisit dan jadwal lama dipertahankan. Jam ditiru (Date) pada 12 Des 2026 15.30 UTC, zona proses diganti lewat TZ.
import { readFileSync } from 'node:fs';
import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { formatTanggalYMD } from '../../../components/perangkat-ajar/perangkatAjarConfig.js';
import {
  PESAN_TANGGAL_JADWAL_LAMPAU, PESAN_TANGGAL_JADWAL_TIDAK_SAH, periksaTanggalJadwal, tanggalAsliJadwal, tanggalAwalJadwal, tanggalBolehDipilih,
} from './tanggalJadwal.js';

const TZ_ASLI = process.env.TZ;
const tzProses = (zona) => { process.env.TZ = zona; };
after(() => { if (TZ_ASLI === undefined) delete process.env.TZ; else process.env.TZ = TZ_ASLI; });
// Jakarta 22.30 (12 Des), Makassar 23.30 (12 Des), Jayapura 00.30 (13 Des).
const SAAT = Date.UTC(2026, 11, 12, 15, 30, 0);

let m;
before(async () => {
  m = await muatModulUji({ dialog: 'src/apps/guru-bk/jadwal/JadwalFormDialog.jsx' }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };',
      '(^|/)store/Store$': 'export const persistor = { purge: async () => {} }; export const store = {};',
    },
  });
});
beforeEach(() => { mock.timers.enable({ apis: ['Date'], now: SAAT }); });
afterEach(() => mock.timers.reset());

const siswa = [{ id: 1, nama: 'Murid Uji' }];
function pasang({ zonaSekolah, jadwal = null, awal = {} }) {
  const kiriman = [];
  globalThis.__uji = {
    state: { user: { timezone_sekolah: zonaSekolah } },
    queryClient: { invalidateQueries() {} },
    useQuery: () => ({ data: undefined }), // pemeriksaan bentrok pada tanggal terpilih
    // Tiap kiriman dianggap selesai dengan galat, jadi kunci kirim ganda dibuka sebelum percobaan berikutnya.
    useMutation: (opsi) => ({ mutate: (isi) => { kiriman.push(isi); opsi.onSettled?.(undefined, new Error('selesai')); }, isPending: false }),
  };
  const layar = renderDangkal(m.dialog.default, { jadwal, awal: { siswa, ...awal }, onClose() {}, onSuccess() {} });
  const pemilih = () => cariNama(layar.render(), 'PemilihTanggal');
  return {
    kiriman,
    tanggal: () => formatTanggalYMD(pemilih().props.value),
    minimum: () => (pemilih().props.minDate ? formatTanggalYMD(pemilih().props.minDate) : null),
    boleh: (y, mo, d) => !pemilih().props.shouldDisableDate(new Date(y, mo - 1, d)),
    pilih: (d) => pemilih().props.onChange(d),
    isiTopik: (teks) => cariSemua(layar.render(), (el) => String(el.props?.placeholder ?? '').startsWith('Mis. evaluasi')).forEach((el) => el.props.onChange?.({ target: { value: teks, name: 'topik' } })),
    penanganSimpan: () => ambilSimpan(layar),
    layar,
  };
}

const ambilSimpan = (layar) => {
  const tombolSimpan = [];
  const telusuri = (n) => {
    if (Array.isArray(n)) { n.forEach(telusuri); return; }
    if (!n || typeof n !== 'object') return;
    if (typeof n.props?.onClick === 'function' && /Simpan/.test(JSON.stringify(n.props.children ?? ''))) tombolSimpan.push(n);
    Object.values(n.props ?? {}).forEach(telusuri);
  };
  telusuri(layar.render());
  return tombolSimpan.at(-1).props.onClick;
};

const simpanLewat = (halaman) => {
  const pohon = halaman.layar.render();
  const tombolSimpan = [];
  const telusuri = (n) => {
    if (Array.isArray(n)) { n.forEach(telusuri); return; }
    if (!n || typeof n !== 'object') return;
    if (typeof n.props?.onClick === 'function' && /Simpan/.test(JSON.stringify(n.props.children ?? ''))) tombolSimpan.push(n);
    Object.values(n.props ?? {}).forEach(telusuri);
  };
  telusuri(pohon);
  tombolSimpan.at(-1).props.onClick();
};

describe('fungsi murni tanggal jadwal', () => {
  it('tanggal awal: jadwal lama, tanggal eksplisit, atau hari sekolah', () => {
    assert.equal(formatTanggalYMD(tanggalAwalJadwal({ jadwal: { tanggal: '2026-12-01' }, awal: { tanggal: new Date(2026, 11, 20) }, hariIniYMD: '2026-12-13' })), '2026-12-01');
    assert.equal(formatTanggalYMD(tanggalAwalJadwal({ jadwal: null, awal: { tanggal: new Date(2026, 11, 20) }, hariIniYMD: '2026-12-13' })), '2026-12-20');
    assert.equal(formatTanggalYMD(tanggalAwalJadwal({ jadwal: null, awal: {}, hariIniYMD: '2026-12-13' })), '2026-12-13');
    assert.equal(formatTanggalYMD(tanggalAwalJadwal({ jadwal: null, awal: undefined, hariIniYMD: '2026-12-13' })), '2026-12-13');
  });

  it('tanggal asli: hanya dari jadwal yang diubah, kosong untuk jadwal baru', () => {
    assert.equal(tanggalAsliJadwal({ tanggal: '2026-12-05' }), '2026-12-05');
    assert.equal(tanggalAsliJadwal({ tanggal: '2026-12-05T00:00:00.000Z' }), '2026-12-05');
    assert.equal(tanggalAsliJadwal(null), null);
    assert.equal(tanggalAsliJadwal({}), null);
  });

  it('boleh dipilih: hari sekolah dan sesudahnya, atau tepat tanggal asli; hari lampau lain (termasuk di antara asli dan hari ini) tidak', () => {
    const lama = { tanggalAsli: '2026-12-05', hariIniYMD: '2026-12-13' };
    assert.equal(tanggalBolehDipilih('2026-12-05', lama), true);
    assert.equal(tanggalBolehDipilih('2026-12-07', lama), false, 'skenario peninjau: 5 Des dipindah ke 7 Des');
    assert.equal(tanggalBolehDipilih('2026-12-12', lama), false);
    assert.equal(tanggalBolehDipilih('2026-12-04', lama), false);
    assert.equal(tanggalBolehDipilih('2026-12-13', lama), true);
    assert.equal(tanggalBolehDipilih('2026-12-30', lama), true);
    const baru = { tanggalAsli: null, hariIniYMD: '2026-12-13' };
    assert.equal(tanggalBolehDipilih('2026-12-12', baru), false);
    assert.equal(tanggalBolehDipilih('2026-12-13', baru), true);
    assert.equal(tanggalBolehDipilih(null, baru), false);
  });

  it('periksa: Invalid Date dan hari lampau bukan asli ditolak; asli dan hari sekolah lolos', () => {
    const baru = { tanggalAsli: null, hariIniYMD: '2026-12-13' };
    assert.deepEqual(periksaTanggalJadwal(new Date(2026, 11, 13), baru), { ymd: '2026-12-13', galat: null });
    assert.equal(periksaTanggalJadwal(new Date(2026, 11, 12), baru).galat, PESAN_TANGGAL_JADWAL_LAMPAU);
    assert.equal(periksaTanggalJadwal(new Date('x'), baru).galat, PESAN_TANGGAL_JADWAL_TIDAK_SAH);
    const lama = { tanggalAsli: '2026-12-01', hariIniYMD: '2026-12-13' };
    assert.equal(periksaTanggalJadwal(new Date(2026, 11, 1), lama).galat, null);
    assert.equal(periksaTanggalJadwal(new Date(2026, 11, 7), lama).galat, PESAN_TANGGAL_JADWAL_LAMPAU);
    assert.equal(periksaTanggalJadwal(new Date(2026, 10, 30), lama).galat, PESAN_TANGGAL_JADWAL_LAMPAU);
  });
});

describe('JadwalFormDialog: hari sekolah', () => {
  const lamaJadwal = { id: 9, tanggal: '2026-12-05', jam_mulai: '09:00', jam_selesai: '09:45', siswa, topik: 'Topik lama', jenis_layanan: { kode: 'konseling_individu' }, lokasi: 'Ruang BK 1' };
  const galat = (h) => {
    const semua = [];
    const telusuri = (n) => {
      if (Array.isArray(n)) { n.forEach(telusuri); return; }
      if (!n || typeof n !== 'object') return;
      if (n.props?.severity === 'error' || n.props?.error === true) semua.push(JSON.stringify(n.props.children ?? ''));
      Object.values(n.props ?? {}).forEach(telusuri);
    };
    telusuri(h.layar.render());
    return semua.join('|');
  };

  it('peramban Makassar (12 Des), sekolah Jayapura (13 Des): nilai awal dan batas bawah 13 Des', () => {
    tzProses('Asia/Makassar');
    assert.equal(new Date().getDate(), 12);
    const h = pasang({ zonaSekolah: 'Asia/Jayapura' });
    assert.equal(h.tanggal(), '2026-12-13');
    assert.equal(h.minimum(), '2026-12-13');
    assert.equal(h.boleh(2026, 12, 12), false);
    assert.equal(h.boleh(2026, 12, 13), true);
  });

  it('peramban Jayapura (13 Des), sekolah Jakarta (12 Des): nilai awal dan batas bawah 12 Des', () => {
    tzProses('Asia/Jayapura');
    assert.equal(new Date().getDate(), 13);
    const h = pasang({ zonaSekolah: 'Asia/Jakarta' });
    assert.equal(h.tanggal(), '2026-12-12');
    assert.equal(h.minimum(), '2026-12-12');
  });

  it('tanggal eksplisit dari slot dipertahankan; pemilih jadwal lama: tanggal asli (lampau) dan hari sekolah ke depan boleh, hari lampau lain tidak', () => {
    tzProses('Asia/Makassar');
    const slot = pasang({ zonaSekolah: 'Asia/Jayapura', awal: { tanggal: new Date(2026, 11, 20) } });
    assert.equal(slot.tanggal(), '2026-12-20');
    assert.equal(slot.minimum(), '2026-12-13');
    const lama = pasang({ zonaSekolah: 'Asia/Jayapura', jadwal: lamaJadwal });
    assert.equal(lama.tanggal(), '2026-12-05');
    assert.equal(lama.minimum(), null, 'tanpa batas bawah tunggal: tanggal asli lampau tetap tampil sah');
    assert.equal(lama.boleh(2026, 12, 5), true, 'tanggal asli');
    assert.equal(lama.boleh(2026, 12, 7), false, 'di antara asli dan hari ini');
    assert.equal(lama.boleh(2026, 12, 12), false);
    assert.equal(lama.boleh(2026, 12, 13), true);
    assert.equal(lama.boleh(2026, 12, 20), true);
    const lamaMasaDepan = pasang({ zonaSekolah: 'Asia/Jayapura', jadwal: { ...lamaJadwal, tanggal: '2026-12-20' } });
    assert.equal(lamaMasaDepan.minimum(), '2026-12-13');
    assert.equal(lamaMasaDepan.boleh(2026, 12, 20), true);
  });

  it('SKENARIO PENINJAU 1: jadwal 5 Des dipindah ke 7 Des pada hari sekolah 13 Des ditolak di klien; tetap 5 Des atau ke 13 Des lolos', () => {
    tzProses('Asia/Makassar');
    const h = pasang({ zonaSekolah: 'Asia/Jayapura', jadwal: lamaJadwal });
    h.pilih(new Date(2026, 11, 7));
    simpanLewat(h);
    assert.equal(h.kiriman.length, 0, 'tidak terkirim');
    assert.equal(galat(h), JSON.stringify(PESAN_TANGGAL_JADWAL_LAMPAU));
    h.pilih(new Date(2026, 11, 12));
    simpanLewat(h);
    assert.equal(h.kiriman.length, 0);
    h.pilih(new Date(2026, 11, 5));
    simpanLewat(h);
    assert.deepEqual(h.kiriman.map((p) => p.tanggal), ['2026-12-05'], 'dipertahankan pada tanggal aslinya');
    h.pilih(new Date(2026, 11, 13));
    simpanLewat(h);
    assert.equal(h.kiriman.at(-1).tanggal, '2026-12-13');
    h.pilih(new Date('x'));
    simpanLewat(h);
    assert.equal(h.kiriman.length, 2, 'Invalid Date ditolak');
  });

  it('SKENARIO PENINJAU 2: form baru dibuka 12 Des lalu dikirim 13 Des tanpa ubah ditolak di klien (hari sekolah dihitung ulang saat kirim)', () => {
    tzProses('Asia/Makassar');
    const h = pasang({ zonaSekolah: 'Asia/Jakarta' });
    assert.equal(h.tanggal(), '2026-12-12', 'dibuka pada 12 Des (Jakarta 22.30)');
    h.isiTopik('Konseling karier');
    const penangan = h.penanganSimpan();
    mock.timers.tick(2 * 60 * 60 * 1000); // Jakarta 00.30, 13 Des
    penangan();
    assert.equal(h.kiriman.length, 0, 'tidak terkirim: 12 Des sudah lampau menurut hari sekolah');
    assert.equal(galat(h), JSON.stringify(PESAN_TANGGAL_JADWAL_LAMPAU));
    h.pilih(new Date(2026, 11, 13));
    h.penanganSimpan()();
    assert.deepEqual(h.kiriman.map((p) => p.tanggal), ['2026-12-13']);
  });

  it('jadwal baru pada hari sekolah yang sama lolos tanpa perubahan', () => {
    tzProses('Asia/Jakarta');
    const h = pasang({ zonaSekolah: 'Asia/Jakarta' });
    h.isiTopik('Konseling karier');
    h.penanganSimpan()();
    assert.deepEqual(h.kiriman.map((p) => p.tanggal), ['2026-12-12']);
  });
});

describe('halaman Jadwal Konseling', () => {
  it('kalender dibuka di hari sekolah, bukan new Date() peramban', () => {
    const sumber = readFileSync(new URL('../../../views/apps/guru-bk/jadwal/JadwalKonselingPage.jsx', import.meta.url), 'utf8');
    assert.match(sumber, /useState\(\(\) => periodeDari\("minggu", hariIni\)\)/);
    assert.match(sumber, /const hariIni = hariIniDi\(timezone\)/);
    assert.doesNotMatch(sumber, /useState\(\(\) => new Date\(\)\)/);
  });
});
