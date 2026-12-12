// FIT-W putaran 2 (SARAN Jadwal Konseling BK): nilai awal dan batas tanggal memakai hari sekolah, bukan jam peramban; tanggal
// eksplisit dan jadwal lama dipertahankan. Jam ditiru (Date) pada 12 Des 2026 15.30 UTC, zona proses diganti lewat TZ.
import { readFileSync } from 'node:fs';
import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { formatTanggalYMD } from '../../../components/perangkat-ajar/perangkatAjarConfig.js';
import {
  PESAN_TANGGAL_JADWAL_LAMPAU, PESAN_TANGGAL_JADWAL_TIDAK_SAH, batasBawahJadwal, periksaTanggalJadwal, tanggalAwalJadwal,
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
    useMutation: () => ({ mutate: (isi) => kiriman.push(isi), isPending: false }),
  };
  const layar = renderDangkal(m.dialog.default, { jadwal, awal: { siswa, ...awal }, onClose() {}, onSuccess() {} });
  const pemilih = () => cariNama(layar.render(), 'PemilihTanggal');
  return {
    kiriman,
    tanggal: () => formatTanggalYMD(pemilih().props.value),
    minimum: () => formatTanggalYMD(pemilih().props.minDate),
    pilih: (d) => pemilih().props.onChange(d),
    layar,
  };
}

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

  it('batas bawah: hari sekolah, kecuali tanggal awal sudah lebih lampau', () => {
    assert.equal(batasBawahJadwal(new Date(2026, 11, 20), '2026-12-13'), '2026-12-13');
    assert.equal(batasBawahJadwal(new Date(2026, 11, 1), '2026-12-13'), '2026-12-01');
    assert.equal(batasBawahJadwal(new Date('x'), '2026-12-13'), '2026-12-13');
  });

  it('periksa: Invalid Date dan sebelum batas ditolak; sama dengan hari ini lolos; jadwal lama pada tanggalnya lolos', () => {
    const baru = { tanggalAwal: new Date(2026, 11, 13), hariIniYMD: '2026-12-13' };
    assert.deepEqual(periksaTanggalJadwal(new Date(2026, 11, 13), baru), { ymd: '2026-12-13', galat: null });
    assert.equal(periksaTanggalJadwal(new Date(2026, 11, 12), baru).galat, PESAN_TANGGAL_JADWAL_LAMPAU);
    assert.equal(periksaTanggalJadwal(new Date('x'), baru).galat, PESAN_TANGGAL_JADWAL_TIDAK_SAH);
    const lama = { tanggalAwal: new Date(2026, 11, 1), hariIniYMD: '2026-12-13' };
    assert.equal(periksaTanggalJadwal(new Date(2026, 11, 1), lama).galat, null);
    assert.equal(periksaTanggalJadwal(new Date(2026, 10, 30), lama).galat, PESAN_TANGGAL_JADWAL_LAMPAU);
  });
});

describe('JadwalFormDialog: hari sekolah', () => {
  it('peramban Makassar (12 Des), sekolah Jayapura (13 Des): nilai awal dan batas bawah 13 Des', () => {
    tzProses('Asia/Makassar');
    assert.equal(new Date().getDate(), 12);
    const h = pasang({ zonaSekolah: 'Asia/Jayapura' });
    assert.equal(h.tanggal(), '2026-12-13');
    assert.equal(h.minimum(), '2026-12-13');
  });

  it('peramban Jayapura (13 Des), sekolah Jakarta (12 Des): nilai awal dan batas bawah 12 Des', () => {
    tzProses('Asia/Jayapura');
    assert.equal(new Date().getDate(), 13);
    const h = pasang({ zonaSekolah: 'Asia/Jakarta' });
    assert.equal(h.tanggal(), '2026-12-12');
    assert.equal(h.minimum(), '2026-12-12');
  });

  it('tanggal eksplisit dari slot kalender dipertahankan; jadwal lama yang lampau tetap pada tanggalnya dengan batas bawah tanggal itu', () => {
    tzProses('Asia/Makassar');
    const slot = pasang({ zonaSekolah: 'Asia/Jayapura', awal: { tanggal: new Date(2026, 11, 20) } });
    assert.equal(slot.tanggal(), '2026-12-20');
    assert.equal(slot.minimum(), '2026-12-13');
    const lama = pasang({ zonaSekolah: 'Asia/Jayapura', jadwal: { id: 9, tanggal: '2026-12-05', jam_mulai: '09:00', jam_selesai: '09:45', siswa, topik: 'Topik lama', jenis_layanan: { kode: 'konseling_individu' } } });
    assert.equal(lama.tanggal(), '2026-12-05');
    assert.equal(lama.minimum(), '2026-12-05');
  });

  it('jadwal lama: ubah tanpa mengganti tanggal dikirim apa adanya; pilih tanggal sebelum batas ditolak; Invalid Date ditolak', () => {
    tzProses('Asia/Makassar');
    const jadwal = { id: 9, tanggal: '2026-12-05', jam_mulai: '09:00', jam_selesai: '09:45', siswa, topik: 'Topik lama', jenis_layanan: { kode: 'konseling_individu' }, lokasi: 'Ruang BK 1' };
    const h = pasang({ zonaSekolah: 'Asia/Jayapura', jadwal });
    simpanLewat(h);
    assert.equal(h.kiriman.length, 1);
    assert.equal(h.kiriman[0].tanggal, '2026-12-05');
    h.pilih(new Date(2026, 11, 4));
    simpanLewat(h);
    assert.equal(h.kiriman.length, 1, 'sebelum batas bawah ditolak');
    h.pilih(new Date('x'));
    simpanLewat(h);
    assert.equal(h.kiriman.length, 1, 'Invalid Date ditolak');
    h.pilih(new Date(2026, 11, 20));
    simpanLewat(h);
    assert.equal(h.kiriman.at(-1).tanggal, '2026-12-20');
  });
});

describe('halaman Jadwal Konseling', () => {
  it('kalender dibuka di hari sekolah, bukan new Date() peramban', () => {
    const sumber = readFileSync(new URL('../../../views/apps/guru-bk/jadwal/JadwalKonselingPage.jsx', import.meta.url), 'utf8');
    assert.match(sumber, /useState\(\(\) => parseTanggalYMD\(hariIni\)\)/);
    assert.doesNotMatch(sumber, /useState\(\(\) => new Date\(\)\)/);
  });
});
