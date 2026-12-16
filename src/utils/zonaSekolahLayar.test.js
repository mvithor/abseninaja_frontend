// "Hari ini", tanggal bawaan, jam tampil, dan batas waktu mengikuti zona SEKOLAH (keputusan pemilik 16 Des 2026), bukan zona
// perangkat. Setiap uji memakai zona perangkat yang berbeda dari zona sekolah pada saat yang tanggalnya tidak sama di keduanya.
import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import dayjs from 'dayjs';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from './ujiKomponen.js';

const TZ_ASLI = process.env.TZ;
const PERANGKAT = 'Asia/Jakarta';
const SEKOLAH = 'Asia/Jayapura';
// Jayapura 1 Jan 2027 00.30; perangkat (Jakarta) masih 31 Des 2026 22.30.
const TAHUN_BARU = Date.UTC(2026, 11, 31, 15, 30, 0);
// Jayapura 1 Jul 2027 00.30 (tahun ajaran baru); perangkat masih 30 Jun.
const TAHUN_AJARAN_BARU = Date.UTC(2027, 5, 30, 15, 30, 0);

const lokal = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()]
  .map((n, i) => String(n).padStart(i ? 2 : 4, '0')).join('-');
const jamLokal = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const semua = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);

let m;
let kalender;
before(async () => {
  process.env.TZ = PERANGKAT;
  m = await muatModulUji({
    bukaKunci: 'src/apps/waka-kurikulum/perangkat-ajar/Detail/BukaKunciDialog.jsx',
    jurnal: 'src/views/apps/guru-bk/jurnal/JurnalHarianPage.jsx',
    absensi: 'src/views/apps/admin-sekolah/absensi/AbsensiList.jsx',
    rekap: 'src/views/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalList.jsx',
    alumni: 'src/views/apps/admin-sekolah/alumni/AlumniList.jsx',
    periodeForm: 'src/apps/admin-sekolah/ppdb/ppdb-period/PpdbPeriodForm.jsx',
    periodeUbah: 'src/apps/admin-sekolah/ppdb/ppdb-period/PpdbPeriodEditForm.jsx',
    periodeTabel: 'src/apps/admin-sekolah/ppdb/ppdb-period/PpdbPeriodTable.jsx',
    buatKelas: 'src/apps/guru-lad/beranda/BuatKelasDialog.jsx',
    remedial: 'src/apps/guru-lad/remedial/RemedialDialog.jsx',
    saran: 'src/apps/guru-lad/saran/saran.js',
    pkl: 'src/utils/monitoringPklUtils.js',
    kantin: 'src/apps/admin-kantin/kantin.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }), post: async () => ({ data: {} }) };',
      '(^|/)store/Store$': 'export const persistor = { purge: async () => {} }; export const store = {};',
      '^react-router-dom$': `
        export const useNavigate = () => () => {};
        export const useParams = () => ({});
        export const useLocation = () => ({ pathname: '/', search: '' });
        export const useSearchParams = () => [new URLSearchParams(), () => {}];
        export const Link = function Link() { return null; };
      `,
    },
  });
  // Tema tiruan bawaan tidak punya `palette.primary`, jadi kalender dibundel terpisah dengan temanya sendiri.
  kalender = await muatModulUji({ bk: 'src/apps/guru-bk/jadwal/KalenderJadwal.jsx' }, {
    tiruan: {
      '^react-big-calendar$': `
        export const Calendar = function Calendar() { return null; };
        export const dateFnsLocalizer = () => ({});
        export const Views = { MONTH: 'month', WEEK: 'week', DAY: 'day', AGENDA: 'agenda' };
      `,
      'react-big-calendar\\.css$': '',
      '^@mui/material$': `
        export const Box = function Box() { return null; };
        export const useTheme = () => ({ palette: { mode: 'light', primary: {}, success: {}, error: {}, grey: {}, background: {}, text: {}, action: {} } });
      `,
    },
  });
});
after(() => { if (TZ_ASLI === undefined) delete process.env.TZ; else process.env.TZ = TZ_ASLI; });

beforeEach(() => {
  process.env.TZ = PERANGKAT;
  mock.timers.enable({ apis: ['Date'], now: TAHUN_BARU });
});
afterEach(() => mock.timers.reset());

function pasang(komponen, props = {}, uji = {}) {
  const kueri = [];
  globalThis.__uji = {
    state: { user: { userId: 1, timezone_sekolah: SEKOLAH } },
    queryClient: { invalidateQueries() {}, setQueriesData() {}, removeQueries() {} },
    useQuery: (opsi) => { kueri.push(opsi); return { data: undefined, isLoading: false, isError: false, refetch: () => {} }; },
    useMutation: () => ({ mutate: () => {}, isPending: false }),
    ...uji,
  };
  const layar = renderDangkal(komponen, props);
  return { kueri, pohon: () => layar.render(), layar };
}

describe('tanggal dan jam bawaan mengikuti hari sekolah', () => {
  it('buka kunci: tiga hari dari hari sekolah, dan tanggal sebelum hari sekolah dilarang', () => {
    const h = pasang(m.bukaKunci.DialogBatasBukaKunci, {
      judul: 'J', labelTombol: 'Buka Kunci', sibuk: false, onKirim() {}, onGalat() {}, onClose() {},
    });
    const [pemilih] = semua(h.pohon(), 'PemilihTanggal');
    assert.equal(lokal(pemilih.props.value), '2027-01-04');
    assert.equal(lokal(pemilih.props.minDate), '2027-01-01');
    assert.notEqual(pemilih.props.disablePast, true, 'disablePast memakai hari perangkat');
  });

  it('jurnal BK: pemilih rentang dibatasi hari sekolah, bukan hari perangkat', () => {
    const h = pasang(m.jurnal.default);
    const pemilih = semua(h.pohon(), 'PemilihTanggal');
    assert.equal(pemilih.length, 2);
    pemilih.forEach((p) => {
      assert.notEqual(p.props.disableFuture, true, 'disableFuture memakai hari perangkat');
      assert.equal(lokal(p.props.maxDate), '2027-01-01');
    });
  });

  it('absensi murid: saringan dan tandai pulang massal memakai hari dan jam sekolah', () => {
    const h = pasang(m.absensi.default);
    const pohon = h.pohon();
    const kueri = h.kueri.find((o) => o.queryKey[0] === 'absensi');
    assert.equal(kueri.queryKey[1].tanggal_mulai, '2027-01-01');
    assert.equal(kueri.queryKey[1].tanggal_akhir, '2027-01-01');
    const tanggal = semua(pohon, 'PemilihTanggal').map((p) => lokal(p.props.value));
    assert.deepEqual(tanggal, ['2027-01-01', '2027-01-01', '2027-01-01']);
    assert.equal(jamLokal(semua(pohon, 'PemilihJam')[0].props.value), '00:30');
  });

  it('rekap absensi: bulan bawaan adalah bulan berjalan di sekolah', () => {
    const h = pasang(m.rekap.default);
    const [mulai, akhir] = semua(h.pohon(), 'PemilihTanggal').map((p) => lokal(p.props.value));
    assert.deepEqual([mulai, akhir], ['2027-01-01', '2027-01-31']);
  });

  it('alumni: pilihan tahun lulus dimulai dari tahun berjalan di sekolah', () => {
    const h = pasang(m.alumni.default);
    const tahun = semua(h.pohon(), 'MenuItem').map((x) => x.props.value).filter((v) => Number(v) > 2000);
    assert.equal(Number(tahun[0]), 2027);
    assert.equal(tahun.length, 10);
  });

  it('kalender jadwal BK: "hari ini" dan garis jam memakai jam dinding sekolah', () => {
    const h = pasang(kalender.bk.default, {
      jadwalList: [], tanggal: new Date(2027, 0, 1), view: 'week', onNavigate() {}, onView() {}, onPilihSesi() {}, onPilihSlot() {},
    });
    const [elemen] = semua(h.pohon(), 'Calendar');
    const sekarang = elemen.props.getNow();
    assert.equal(`${lokal(sekarang)} ${jamLokal(sekarang)}`, '2027-01-01 00:30');
  });

  it('LAD: tahun ajaran bawaan mengikuti tanggal sekolah', () => {
    mock.timers.setTime(TAHUN_AJARAN_BARU);
    const h = pasang(m.buatKelas.default, { buka: true, kelasAda: [], onTutup() {}, onSukses() {} });
    const nilai = cariSemua(h.pohon(), (el) => /^\d{4}\/\d{4}$/.test(String(el.props?.value ?? ''))).map((el) => el.props.value);
    assert.deepEqual(nilai, ['2027/2028']);
  });

  it('LAD remedial: tanpa hari ini dari server, tanggal bawaan tetap hari sekolah', () => {
    const h = pasang(m.remedial.default, {
      buka: true, awal: { siswaId: 1, tpId: 2 }, kelasId: 1, kelas: { kktp: 70 }, siswa: [{ id: 1, urutan: 1, nama: 'Murid Uji' }],
      lm: [{ urutan: 1, tp: [{ id: 2, urutan: 1 }] }], nilaiTp: [{ siswa_id: 1, tp_id: 2, nilai: 60 }], remedial: [], onBerubah() {}, onTutup() {},
    });
    const nilai = cariSemua(h.pohon(), (el) => el.props?.tipe === 'date').map((el) => el.props.value);
    assert.deepEqual(nilai, ['2027-01-01']);
  });
});

describe('PPDB: batas waktu diisi dan dibaca sebagai jam dinding sekolah', () => {
  const ubah = (periodData) => {
    const kiriman = [];
    const h = pasang(m.periodeUbah.default, {
      periodData, handleChange: (e) => kiriman.push(e.target), handleSubmit() {}, handleCancel() {}, isLoading: false,
    });
    const pohon = h.pohon();
    return { kiriman, tanggal: semua(pohon, 'PemilihTanggalDayjs'), jam: semua(pohon, 'PemilihJamDayjs') };
  };

  it('nilai tersimpan tampil sebagai jam sekolah', () => {
    const f = ubah({ open_at: '2026-12-31T15:30:00.000Z', close_at: '', status: 'DRAFT' });
    assert.equal(f.jam[0].props.value.format('YYYY-MM-DD HH:mm'), '2027-01-01 00:30');
    assert.equal(f.tanggal[0].props.value.format('YYYY-MM-DD'), '2027-01-01');
  });

  it('jam yang dipilih dikirim sebagai jam sekolah', () => {
    const f = ubah({ open_at: '2026-12-31T15:30:00.000Z', close_at: '', status: 'DRAFT' });
    f.jam[0].props.onChange(dayjs('2027-01-01T07:00'));
    f.tanggal[0].props.onChange(dayjs('2027-01-05T00:00'));
    assert.deepEqual(f.kiriman.map((t) => t.value), ['2026-12-31T22:00:00.000Z', '2027-01-04T15:30:00.000Z']);
  });

  it('jam dipilih lebih dulu: tanggalnya hari sekolah, bukan hari perangkat', () => {
    const f = ubah({ open_at: '', close_at: '', status: 'DRAFT' });
    f.jam[0].props.onChange(dayjs('2026-12-31T07:00'));
    assert.equal(f.kiriman[0].value, '2026-12-31T22:00:00.000Z');
  });

  it('tabel periode menampilkan jam sekolah', () => {
    const h = pasang(m.periodeTabel.default, {
      periods: [{ id: 1, nama: 'P', open_at: '2026-12-31T15:30:00.000Z', close_at: '2027-01-31T14:59:00.000Z', status: 'DRAFT' }],
      page: 0, rowsPerPage: 10, total: 1, isLoading: false, handleChangePage() {}, handleChangeRowsPerPage() {},
      onEdit() {}, onDetail() {}, onDelete() {}, onPublish() {}, onArchive() {},
    });
    const teks = teksPohon(h.pohon());
    assert.match(teks, /1 Jan 2027, 00\.30/);
    assert.match(teks, /31 Jan 2027, 23\.59/);
  });
});

describe('waktu tampil dan saringan memakai zona sekolah', () => {
  it('saran LAD dan keputusan PKL: tanggal menurut sekolah', () => {
    assert.equal(m.saran.tanggalSimpan('2026-12-31T15:30:00.000Z', SEKOLAH), '1 Januari 2027');
    assert.equal(m.pkl.formatTanggal('2026-12-31T15:30:00.000Z', SEKOLAH), '01 Jan 2027');
  });

  it('kantin: rentang tanggal adalah awal dan akhir hari di sekolah', () => {
    process.env.TZ = 'America/New_York';
    assert.deepEqual(m.kantin.rentangTanggalQuery('2027-01-01', '2027-01-01', SEKOLAH), {
      dari_tanggal: '2026-12-31T15:00:00.000Z',
      sampai_tanggal: '2027-01-01T14:59:59.999Z',
    });
  });
});

