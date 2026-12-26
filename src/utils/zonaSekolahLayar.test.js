// "Hari ini", tanggal bawaan, jam tampil, dan batas waktu mengikuti zona SEKOLAH (keputusan pemilik 16 Des 2026), bukan zona
// perangkat. Setiap uji memakai zona perangkat yang berbeda dari zona sekolah pada saat yang tanggalnya tidak sama di keduanya.
import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import dayjs from 'dayjs';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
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

// Sepuluh form PPDB: [kunci, berkas, nama prop nilai pada form ubah (null = form tambah, menyimpan sendiri)].
const FORM_PPDB = [
  ['periodeTambah', 'ppdb-period/PpdbPeriodForm', null],
  ['periodeEdit', 'ppdb-period/PpdbPeriodEditForm', 'periodData'],
  ['gelombangTambah', 'ppdb-wave/PpdbWaveForm', null],
  ['gelombangEdit', 'ppdb-wave/PpdbWaveEditForm', 'waveData'],
  ['jalurTambah', 'ppdb-wave-track/PpdbWaveTrackForm', null],
  ['jalurEdit', 'ppdb-wave-track/PpdbWaveTrackEditForm', 'waveTrackData'],
  ['tahapanTambah', 'ppdb-jadwal-tahapan/PpdbJadwalTahapanForm', null],
  ['tahapanEdit', 'ppdb-jadwal-tahapan/PpdbJadwalTahapanEditForm', 'formData'],
  ['sesiTambah', 'ppdb-sesi-jadwal/PpdbSesiJadwalForm', null],
  ['sesiEdit', 'ppdb-sesi-jadwal/PpdbSesiJadwalEditForm', 'formData'],
];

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
    waktuPpdb: 'src/apps/admin-sekolah/ppdb/waktuPpdb.js',
    ubahSiswa: 'src/apps/admin-sekolah/data-siswa/Edit/SiswaEditForm.jsx',
    ubahGuru: 'src/apps/admin-sekolah/data-guru/Edit/PegawaiEditForm.jsx',
    ubahStaf: 'src/apps/admin-sekolah/data-staf/Edit/PegawaiStafEditForm.jsx',
    ubahAbsensi: 'src/apps/admin-sekolah/absensi/Edit/AbsensiEditForm.jsx',
    ...Object.fromEntries(FORM_PPDB.map(([kunci, berkas]) => [kunci, `src/apps/admin-sekolah/ppdb/${berkas}.jsx`])),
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
    const pemilih = semua(h.pohon(), 'PemilihRentangBk');
    assert.equal(pemilih.length, 1);
    // `maks` mematikan hari sesudahnya di kalender; pilihan cepat dihitung dari hari yang sama.
    assert.equal(pemilih[0].props.maks, '2027-01-01');
    assert.equal(pemilih[0].props.hariIni, '2027-01-01');
    assert.equal(pemilih[0].props.sampai, '2027-01-01');
    assert.ok(pemilih[0].props.pintasan.every((p) => p.sampai === null || p.sampai <= '2027-01-01'));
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

describe('PPDB: jam yang dikosongkan atau belum lengkap saat tanggal kosong tidak mengisi apa pun', () => {
  // Form dengan kolom waktu masih kosong. `ubahJam(i, nilai)` menjalankan pemilih jam ke-i dan mengembalikan nilai
  // yang kemudian dipegang form: kiriman ke induk (form ubah) atau isi semua pemilih sesudah render ulang (form tambah).
  const formKosong = (kunci, prop) => {
    const terisi = [];
    const catat = (nilai) => { if (nilai) terisi.push(nilai); };
    const props = {
      setSuccess() {}, setError() {}, handleSubmit() {}, handleCancel() {}, isLoading: false,
      periodOptions: [], waveTrackOptions: [], componentOptions: [],
      handleChange: (e) => catat(e.target.value),
      setFormData: (ubah) => Object.values(typeof ubah === 'function' ? ubah({}) : ubah).forEach(catat),
    };
    if (prop) props[prop] = { status: 'DRAFT' };
    const h = pasang(m[kunci].default, props);
    return {
      jumlahJam: semua(h.pohon(), 'PemilihJamDayjs').length,
      ubahJam(i, nilai) {
        semua(h.pohon(), 'PemilihJamDayjs')[i].props.onChange(nilai);
        if (prop) return [...terisi];
        const pohon = h.pohon();
        return [...semua(pohon, 'PemilihTanggalDayjs'), ...semua(pohon, 'PemilihJamDayjs')]
          .filter((p) => p.props.value).map((p) => p.props.value.format('YYYY-MM-DD HH:mm'));
      },
    };
  };

  it('kesepuluh form memuat 26 pemilih jam', () => {
    assert.equal(FORM_PPDB.reduce((n, [kunci, , prop]) => n + formKosong(kunci, prop).jumlahJam, 0), 26);
  });

  for (const [kunci, berkas, prop] of FORM_PPDB) {
    it(`${berkas}: jam dikosongkan atau belum lengkap tidak mengisi tanggal dan jam`, () => {
      const jumlah = formKosong(kunci, prop).jumlahJam;
      for (let i = 0; i < jumlah; i += 1) {
        for (const nilai of [null, dayjs('tidak sah')]) {
          assert.deepEqual(formKosong(kunci, prop).ubahJam(i, nilai), [], `pemilih jam ke-${i + 1}`);
        }
      }
    });

    it(`${berkas}: jam yang sah lebih dulu tetap memakai hari sekolah`, () => {
      const jumlah = formKosong(kunci, prop).jumlahJam;
      for (let i = 0; i < jumlah; i += 1) {
        const hasil = formKosong(kunci, prop).ubahJam(i, dayjs('2026-12-31T07:00'));
        // Form tambah: tepat satu pasang pemilih (tanggal dan jam) yang terisi.
        const harapan = prop ? ['2026-12-31T22:00:00.000Z'] : ['2027-01-01 00:00', '2027-01-01 07:00'];
        assert.deepEqual(hasil, harapan, `pemilih jam ke-${i + 1}`);
      }
    });
  }
});

describe('zona sekolah kosong atau tidak dikenal jatuh ke Asia/Jakarta, bukan zona perangkat', () => {
  // Jakarta 1 Jan 2027 01.00; perangkat (New York) masih 31 Des 2026.
  const SAAT = '2026-12-31T18:00:00.000Z';
  beforeEach(() => { process.env.TZ = 'America/New_York'; });

  for (const zona of [undefined, '', 'WIB']) {
    it(`zona ${JSON.stringify(zona) ?? 'tidak dikirim'}`, () => {
      assert.match(m.waktuPpdb.formatWaktuPpdb(SAAT, zona), /1 Jan 2027, 01\.00/);
      assert.equal(m.waktuPpdb.keDayjsSekolah(SAAT, zona).format('YYYY-MM-DD HH:mm'), '2027-01-01 01:00');
      assert.equal(m.saran.tanggalSimpan(SAAT, zona), '1 Januari 2027');
      assert.equal(m.pkl.formatTanggal(SAAT, zona), '01 Jan 2027');
    });
  }
});

describe('form ubah: hanya tanggal polos yang dibaca sebagai tanggal kalender', () => {
  const FORM = [
    ['ubahSiswa', 'siswaData', 'tanggal_lahir'],
    ['ubahGuru', 'guruData', 'tanggal_lahir'],
    ['ubahStaf', 'stafData', 'tanggal_lahir'],
    ['ubahAbsensi', 'absensiData', 'tanggal'],
  ];
  const tampil = (kunci, prop, bidang, nilai) => {
    const h = pasang(m[kunci].default, { [prop]: { [bidang]: nilai }, handleChange() {}, handleSubmit() {}, handleCancel() {}, isLoading: false });
    return lokal(semua(h.pohon(), 'PemilihTanggal')[0].props.value);
  };

  for (const [kunci, prop, bidang] of FORM) {
    it(`${kunci}: waktu ISO dibaca sebagai saat, tanggal polos tidak bergeser`, () => {
      // 10 Mei 2000 00.00 WIB.
      assert.equal(tampil(kunci, prop, bidang, '2000-05-09T17:00:00.000Z'), '2000-05-10');
      process.env.TZ = 'America/New_York';
      assert.equal(tampil(kunci, prop, bidang, '2000-05-10'), '2000-05-10');
    });
  }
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


// Yang diterbitkan MUI saat tahun diketik digit demi digit sesudah hari 15 dan bulan 01: adapter Dayjs mengurai ketat,
// sehingga 0002 dan 0020 tidak sah, sedangkan 0202 dan 2027 sah.
const adapter = new AdapterDayjs({ locale: 'id' });
const terbit = (tahun) => adapter.parse(`15/01/${tahun}`, 'DD/MM/YYYY');
const TAHUN_KETIK = ['0002', '0020', '0202', '2027'];

// Form asli yang dirangkai dengan pembungkus pemilih asli: `ketik(nama, i, nilai)` meniru pemilih ke-i menerbitkan nilai.
function rangkai(kunci, prop, awal = {}) {
  let data = { status: 'DRAFT', ...awal };
  const terima = (tambahan) => { data = { ...data, ...tambahan }; };
  const props = () => ({
    setSuccess() {}, setError() {}, handleSubmit() {}, handleCancel() {}, isLoading: false,
    periodOptions: [], waveTrackOptions: [], componentOptions: [],
    handleChange: (e) => terima({ [e.target.name]: e.target.value }),
    setFormData: (ubah) => terima(typeof ubah === 'function' ? ubah(data) : ubah),
    ...(prop ? { [prop]: data } : {}),
  });
  const h = pasang(m[kunci].default, props());
  const isian = new Map();
  const pembungkus = (nama, i) => semua(h.layar.render(props()), nama)[i].props;
  const pemilih = (nama, i) => {
    const kunciIsian = `${nama}:${i}`;
    if (!isian.has(kunciIsian)) {
      const elemen = semua(h.layar.render(props()), nama)[i];
      isian.set(kunciIsian, renderDangkal(elemen.type, elemen.props));
    }
    return isian.get(kunciIsian).render(pembungkus(nama, i)).props;
  };
  return {
    data: () => data,
    diForm: (nama, i) => pembungkus(nama, i).value, // nilai yang dipegang form, bukan draf pembungkus
    jumlah: (nama) => semua(h.layar.render(props()), nama).length,
    pemilih,
    ketik(nama, i, nilai) { pemilih(nama, i).onChange(nilai); return pemilih(nama, i).value; },
  };
}
const cap = (nilai) => (nilai?.isValid() ? nilai.format('YYYY-MM-DD HH:mm') : nilai);

describe('PPDB: mengetik tanggal digit demi digit tidak diubah atau dikosongkan', () => {
  it('pengonversi bolak-balik utuh untuk tahun yang baru terketik sebagian', () => {
    const { gabungKeIso, keDayjsSekolah } = m.waktuPpdb;
    for (const perangkat of ['Asia/Jakarta', 'America/New_York']) {
      process.env.TZ = perangkat;
      for (const zona of ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura']) {
        for (const tahun of TAHUN_KETIK) {
          const tanggal = new Date(2000, 0, 15, 7, 30);
          tanggal.setFullYear(Number(tahun));
          const kembali = keDayjsSekolah(gabungKeIso(dayjs(tanggal), dayjs(tanggal), zona), zona);
          assert.equal(cap(kembali), `${tahun}-01-15 07:30`, `${perangkat} ${zona}`);
        }
      }
    }
  });

  it('zona tidak dikenal dibaca sebagai Asia/Jakarta saat mengirim', () => {
    const jam = dayjs('2027-01-15T07:00');
    for (const zona of [undefined, '', 'WIB']) {
      assert.equal(m.waktuPpdb.gabungKeIso(jam, jam, zona), '2027-01-15T00:00:00.000Z');
    }
  });

  for (const [kunci, berkas, prop] of FORM_PPDB) {
    it(`${berkas}: ketikan 15/01/2027 bertahan di setiap digit tahun`, () => {
      const jumlah = rangkai(kunci, prop).jumlah('PemilihTanggalDayjs');
      assert.ok(jumlah > 0);
      for (let i = 0; i < jumlah; i += 1) {
        const form = rangkai(kunci, prop);
        for (const tahun of TAHUN_KETIK) {
          const nilai = terbit(tahun);
          const tampil = form.ketik('PemilihTanggalDayjs', i, nilai);
          if (nilai.isValid()) assert.equal(cap(tampil), `${tahun}-01-15 00:00`, `tanggal ke-${i + 1}, tahun ${tahun}`);
          else assert.equal(tampil, nilai, `tanggal ke-${i + 1}, tahun ${tahun} harus tetap apa adanya`);
        }
      }
    });
  }

  // Data tersimpan: 15 Jan 2027 08.30 WIT.
  const SIMPAN = '2027-01-14T23:30:00.000Z';
  const BIDANG = ['open_at', 'close_at', 'start_at', 'end_at', 'checkin_open_at', 'checkin_close_at', 'late_after_at'];
  const terisi = Object.fromEntries(BIDANG.map((b) => [b, SIMPAN]));

  for (const [kunci, berkas, prop] of FORM_PPDB.filter(([, , p]) => p)) {
    it(`${berkas}: bagian yang dihapus atau belum sah tidak diubah oleh pengonversi`, () => {
      for (const nama of ['PemilihTanggalDayjs', 'PemilihJamDayjs']) {
        const jumlah = rangkai(kunci, prop, terisi).jumlah(nama);
        for (let i = 0; i < jumlah; i += 1) {
          for (const nilai of [null, dayjs('tidak sah')]) {
            const form = rangkai(kunci, prop, terisi);
            assert.ok(form.pemilih(nama, i).value, 'nilai tersimpan harus terbaca');
            assert.equal(form.ketik(nama, i, nilai), nilai, `${nama} ke-${i + 1}`);
            assert.deepEqual(form.data(), { status: 'DRAFT', ...terisi }, `${nama} ke-${i + 1}: isi form berubah`);
          }
        }
      }
    });
  }

  it('selama isian ditahan form tidak dapat dikirim; isian sah atau perubahan dari form menggugurkannya', () => {
    const form = rangkai('periodeEdit', 'periodData', terisi);
    const pesan = [];
    form.pemilih('PemilihTanggalDayjs', 0).inputRef.current = { setCustomValidity: (teks) => pesan.push(teks) };
    form.ketik('PemilihTanggalDayjs', 0, terbit('0002'));
    assert.match(pesan.at(-1), /belum/);
    form.ketik('PemilihTanggalDayjs', 0, terbit('2027'));
    assert.equal(pesan.at(-1), '');
    form.ketik('PemilihTanggalDayjs', 0, terbit('0002'));
    form.data().open_at = '2027-02-01T00:00:00.000Z';
    assert.equal(cap(form.pemilih('PemilihTanggalDayjs', 0).value), '2027-02-01 00:00');
    assert.equal(pesan.at(-1), '');
  });

  it('mengosongkan isian yang belum pernah tersimpan tidak menahan form', () => {
    const form = rangkai('periodeTambah', null);
    const pesan = [];
    form.pemilih('PemilihTanggalDayjs', 0).inputRef.current = { setCustomValidity: (teks) => pesan.push(teks) };
    form.ketik('PemilihTanggalDayjs', 0, terbit('0002'));
    assert.equal(form.ketik('PemilihTanggalDayjs', 0, null), null);
    assert.equal(pesan.at(-1), '');
  });
});

// Dialog pemilih MUI seperti terlihat di peramban (desktop dan layar sentuh): pilihan di dialog terbit dengan source 'view';
// Batal menerbitkan nilai saat pemilih DIPASANG (`terpasang`, kosong pada form ubah) dengan source 'view', bila berbeda dari
// nilai yang tampil; OK, Escape, dan klik di luar hanya menutup. Papan ketik terbit dengan source 'unknown'.
function tiruDialog(form, nama, i, terpasang = null) {
  const p = () => form.pemilih(nama, i);
  const klik = (teks) => p().slotProps.actionBar?.onClickCapture?.({ target: { closest: () => ({ textContent: teks }) } });
  const tutup = () => p().onClose?.();
  return {
    nilai: () => cap(p().value),
    pilih: (v) => p().onChange(v, { source: 'view' }),
    ketik: (v) => p().onChange(v, { source: 'unknown' }),
    batal() {
      klik('Batal');
      if (p().value !== terpasang) p().onChange(terpasang, { source: 'view' });
      tutup();
    },
    oke() { klik('OK'); tutup(); },
    tutup,
  };
}

describe('PPDB: dialog pemilih, Batal tidak mengubah apa pun', () => {
  // Data tersimpan: 15 Jan 2027 08.30 WIT.
  const SIMPAN = '2027-01-14T23:30:00.000Z';
  const terisi = { open_at: SIMPAN, close_at: SIMPAN };
  const PEMILIH = [['PemilihTanggalDayjs', '2027-01-15 00:00', '2027-01-20 00:00'], ['PemilihJamDayjs', '2027-01-15 08:30', '2027-01-15 10:00']];

  function siapkan(nama) {
    const form = rangkai('periodeEdit', 'periodData', terisi);
    const pesan = [];
    form.pemilih(nama, 0).inputRef.current = { setCustomValidity: (teks) => pesan.push(teks) };
    return { form, pesan, dialog: tiruDialog(form, nama, 0) };
  }
  const bersih = (pesan, dialog) => { dialog.nilai(); assert.equal(pesan.at(-1) ?? '', ''); };

  for (const [nama, tersimpan, lain] of PEMILIH) {
    it(`${nama}: Batal tanpa memilih kembali ke nilai form`, () => {
      const { form, pesan, dialog } = siapkan(nama);
      dialog.batal();
      assert.equal(dialog.nilai(), tersimpan);
      assert.deepEqual(form.data(), { status: 'DRAFT', ...terisi });
      bersih(pesan, dialog);
    });

    it(`${nama}: pilihan di dialog tampil, tetapi Batal membuangnya`, () => {
      const { form, pesan, dialog } = siapkan(nama);
      dialog.pilih(dayjs(lain));
      assert.equal(dialog.nilai(), lain);
      assert.deepEqual(form.data(), { status: 'DRAFT', ...terisi }, 'form berubah sebelum dialog ditutup');
      dialog.batal();
      assert.equal(dialog.nilai(), tersimpan);
      assert.deepEqual(form.data(), { status: 'DRAFT', ...terisi });
      bersih(pesan, dialog);
    });

    for (const cara of ['oke', 'tutup']) {
      it(`${nama}: pilihan diteruskan ke form saat ${cara}`, () => {
        const { form, dialog } = siapkan(nama);
        dialog.pilih(dayjs(lain));
        dialog[cara]();
        assert.equal(dialog.nilai(), lain);
        assert.notEqual(form.data().open_at, SIMPAN);
        // Batal pada pembukaan berikutnya tidak mengingat Batal atau pilihan sebelumnya.
        const sesudah = form.data().open_at;
        dialog.batal();
        assert.equal(form.data().open_at, sesudah);
        assert.equal(dialog.nilai(), lain);
      });
    }

    it(`${nama}: isian dihapus lewat papan ketik tetap ditahan, lalu Batal mengembalikan nilai form`, () => {
      const { form, pesan, dialog } = siapkan(nama);
      dialog.ketik(null);
      assert.equal(dialog.nilai(), null);
      assert.match(pesan.at(-1), /belum/);
      dialog.batal();
      assert.equal(dialog.nilai(), tersimpan);
      assert.deepEqual(form.data(), { status: 'DRAFT', ...terisi });
      bersih(pesan, dialog);
    });

    it(`${nama}: ketikan saat dialog terbuka tidak ditimpa pilihan dialog saat ditutup`, () => {
      const { form, dialog } = siapkan(nama);
      dialog.pilih(dayjs(lain));
      dialog.ketik(dayjs('2027-03-03T11:00'));
      const sesudah = form.data().open_at;
      dialog.tutup();
      assert.equal(form.data().open_at, sesudah);
    });
  }
});

describe('PPDB: tahun sebelum 1900 belum sah', () => {
  for (const [kunci, berkas, prop] of FORM_PPDB) {
    it(`${berkas}: 0202 dan 1899 ditahan, 1900 diteruskan`, () => {
      const jumlah = rangkai(kunci, prop).jumlah('PemilihTanggalDayjs');
      for (let i = 0; i < jumlah; i += 1) {
        const form = rangkai(kunci, prop);
        const pesan = [];
        form.pemilih('PemilihTanggalDayjs', i).inputRef.current = { setCustomValidity: (teks) => pesan.push(teks) };
        const sebelum = cap(form.diForm('PemilihTanggalDayjs', i));
        for (const tahun of ['0202', '1899']) {
          const nilai = terbit(tahun);
          assert.equal(form.ketik('PemilihTanggalDayjs', i, nilai), nilai);
          assert.equal(cap(form.diForm('PemilihTanggalDayjs', i)), sebelum, `tanggal ke-${i + 1}, tahun ${tahun} terkirim ke form`);
          assert.match(pesan.at(-1), /belum/);
        }
        form.ketik('PemilihTanggalDayjs', i, terbit('1900'));
        assert.equal(cap(form.diForm('PemilihTanggalDayjs', i)), '1900-01-15 00:00');
        assert.equal(pesan.at(-1), '');
      }
    });
  }
});
