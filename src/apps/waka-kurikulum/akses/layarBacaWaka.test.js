// Layar baca saja di portal Waka: tidak ada tombol tulis, tidak ada tautan ke portal admin, dan hanya permintaan yang ada
// di kontrak waka-akses-v1. Tiap layar juga dirender sebagai admin supaya terbukti tidak berubah.
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers';
import { afterEach, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal as renderAsli, teksPohon } from '../../../utils/ujiKomponen.js';
import { AKSES_WAKA, LAYAR_WAKA_SIAP } from '../../../portals/aksesLayar.js';

const A = '/api/v1/admin-sekolah';
const WAKA = 'waka-kurikulum';
const TOKEN = `x.${Buffer.from(JSON.stringify({ exp: 4102444800 })).toString('base64url')}.y`;
const AKUN = {
  role: 'pegawai', userId: 7, sekolahId: 's-1', accessToken: TOKEN, daftarPersona: [{ kode: 'waka_kurikulum' }],
};
const V = 'src/views/apps/admin-sekolah';
const S = 'src/apps/admin-sekolah/sesi';

// Halaman sesi memasang jam bersama (setInterval): semua komponen dibongkar sesudah tiap uji supaya proses uji selesai.
const terpasang = [];
const renderDangkal = (komponen, props) => {
  const hasil = renderAsli(komponen, props);
  terpasang.push(hasil);
  return hasil;
};
afterEach(() => { terpasang.splice(0).forEach((hasil) => hasil.bongkar()); });

let m;
before(async () => {
  m = await muatModulUji({
    kelas: `${V}/kelas/KelasList.jsx`,
    tingkat: `${V}/tingkat/TingkatList.jsx`,
    jurusan: `${V}/jurusan/JurusanList.jsx`,
    wali: `${V}/wali-kelas/WaliKelasList.jsx`,
    hari: `${V}/hari/HariList.jsx`,
    kategori: `${V}/kategori-waktu/KategoriWaktuList.jsx`,
    tahun: `${V}/tahun-ajaran/TahunAjaranList.jsx`,
    semester: `${V}/semester-ajaran/SemesterAjaranList.jsx`,
    izin: `${V}/perizinan-pegawai/PerizinanPegawaiList.jsx`,
    halamanSesi: `${S}/HalamanSesi.jsx`,
    keadaanHari: `${S}/daftar/KeadaanHari.jsx`,
    baris: `${S}/daftar/BarisSesi.jsx`,
    lembar: `${S}/rincian/LembarRincian.jsx`,
    bagian: `${S}/rincian/BagianRincian.jsx`,
    ingatkan: `${S}/TombolIngatkan.jsx`,
    portal: 'src/apps/waka-kurikulum/sesi/portalSesiWaka.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': `
        const catat = (metode) => async (url, isi) => {
          const kueri = metode === 'GET' && isi?.params ? '?' + new URLSearchParams(isi.params) : '';
          globalThis.__permintaan.push(metode + ' ' + url + kueri);
          return { data: { data: [] } };
        };
        export default { get: catat('GET'), post: catat('POST'), put: catat('PUT'), patch: catat('PATCH'), delete: catat('DELETE') };
      `,
      // Dialog salin memakai `theme.breakpoints`, yang tidak disediakan tiruan MUI bawaan.
      '^@mui/material/styles$': `
        export const useTheme = () => ({ palette: { mode: 'light', text: {} }, breakpoints: { down: () => '' } });
        export const keyframes = () => '';
        export const alpha = () => '';
        export const styled = () => () => function Styled() { return null; };
      `,
    },
  });
});

/** Memasang lingkungan hook; mengembalikan daftar permintaan dan mutasi yang dijalankan selama render. */
const siapkan = ({ portal, data = {}, konteks = portal } = {}) => {
  const catatan = { permintaan: [], mutasi: [] };
  globalThis.__permintaan = catatan.permintaan;
  globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
  const diminta = new Set();
  globalThis.__uji = {
    konteks,
    state: { user: konteks === 'admin' ? { ...AKUN, role: 'admin sekolah', daftarPersona: [] } : AKUN, customizer: {} },
    queryClient: {
      isMutating: () => 0, invalidateQueries: () => {}, removeQueries: () => {}, setQueriesData: () => {},
      getQueryState: () => undefined, getMutationCache: () => ({ findAll: () => [] }),
    },
    useQuery: (opsi) => {
      const kunci = JSON.stringify(opsi.queryKey);
      if (opsi.enabled !== false && !diminta.has(kunci)) {
        diminta.add(kunci);
        Promise.resolve(opsi.queryFn({})).catch(() => {});
      }
      return {
        data: data[opsi.queryKey[0]], isLoading: false, isFetching: false, isError: false, error: null,
        status: 'success', fetchStatus: 'idle', refetch: () => {},
      };
    },
    useMutation: (opsi) => ({ isPending: false, mutate: (v) => { catatan.mutasi.push(v); return opsi.mutationFn?.(v); } }),
  };
  return catatan;
};

const tenang = () => new Promise((selesai) => { setImmediate(selesai); });
const semuaProp = (pohon) => cariSemua(pohon, () => true).flatMap((el) => Object.values(el.props ?? {}));
const tautanAdmin = (pohon) => semuaProp(pohon).filter((v) => typeof v === 'string' && v.includes('/dashboard/admin-sekolah'));
const tombol = (pohon) => cariSemua(pohon, (_el, n) => [
  'Button', 'AddButton', 'IconButton', 'ButtonBase', 'SubmitButton', 'DeleteButton', 'button', 'TombolTambah', 'TombolIkon',
].includes(n));
/** Tombol di luar dialog konfirmasi (dialog hapus dan kelulusan tertutup, dibuka hanya lewat tombol baris). */
const tombolHalaman = (pohon) => {
  const diDialog = new Set(cariSemua(pohon, (_el, n) => n === 'Dialog').flatMap(tombol));
  return tombol(pohon).filter((el) => !diDialog.has(el));
};
const judulKolom = (pohon) => {
  const kepala = cariNama(pohon, 'TableHead');
  if (kepala) return cariSemua(kepala, (_el, n) => n === 'Typography').map((el) => teksPohon(el).trim());
  return cariSemua(cariNama(pohon, 'thead'), (_el, n) => n === 'th').map((el) => teksPohon(el).trim());
};

const baris = {
  kelas: [{
    id: 1, nama_kelas: 'X RPL 1', jumlah_siswa: 30, jumlah_murid_aktif: 29, Jurusan: { id: 1, nama: 'Rekayasa Perangkat Lunak' },
    tingkat: { id: 1, nama: 'X' },
  }],
  'jurusan-fitur-status': undefined,
  tingkatKelas: [{ id: 1, nama_tingkat: 'X' }],
  'jurusan-list': [{ id: 1, nama: 'RPL', is_aktif: true }],
  waliKelas: [{ id: 1, nama_wali_kelas: 'Sri', nama_kelas: 'X RPL 1', nomor_telepon: null }],
  hari: [
    { id: 1, nama_hari: 'Senin', is_aktif: true },
    { id: 2, nama_hari: 'Jumat', is_aktif: true, tanggal_khusus: '2027-01-01' },
  ],
  kategoriWaktu: [{ id: 1, nama_kategori: 'KBM' }],
  tahun: [{ id: 1, tahun_ajaran: '2026/2027', is_aktif: true }],
  semester: [
    { id: 'a', semester: 'ganjil', is_aktif: true, is_locked: false, tanggal_mulai: null, TahunAjaran: { id: 't', tahun_ajaran: '2026/2027' } },
    { id: 'b', semester: 'genap', is_aktif: false, is_locked: false, tanggal_mulai: null, TahunAjaran: { id: 't', tahun_ajaran: '2026/2027' } },
  ],
  perizinanPegawai: [{ id: 'z', nama_pegawai: 'Reza', alasan: null, lampiran: null, catatan_admin: null, status: 'Disetujui' }],
};

const LAYAR = [
  {
    kunci: 'hari', modul: 'hari', tabel: 'HariTable', jalur: 'hari',
    kolom: ['No', 'Hari', 'Kategori', 'Tipe', 'Deskripsi', 'Status'],
    tautan: ['/dashboard/waka-kurikulum/agenda-akademik'],
  },
  { kunci: 'kategori-waktu', modul: 'kategori', tabel: 'KategoriWaktuTable', jalur: 'kategori-waktu', kolom: ['No', 'Kategori Waktu'] },
  {
    kunci: 'tahun-ajaran', modul: 'tahun', tabel: 'TahunAjaranTable', jalur: 'tahun-ajaran',
    kolom: ['No', 'Tahun Ajaran', 'Status Tahun Ajaran', 'Status Penguncian'],
  },
];

const pasangLayar = async (modul, portal) => {
  const catatan = siapkan({ portal, data: baris, konteks: portal === WAKA ? WAKA : 'admin' });
  const halaman = renderDangkal(m[modul].default, {}).render();
  await tenang();
  return { halaman, catatan };
};
const pasangTabel = (halaman, nama) => cariSemua(halaman, (_el, n) => n === nama)
  .map((el) => renderDangkal(el.type, el.props).render());

describe('layar daftar di portal Waka', () => {
  for (const layar of LAYAR) {
    it(`${layar.kunci}: satu GET, tanpa tombol tulis, tanpa kolom aksi`, async () => {
      const { halaman, catatan } = await pasangLayar(layar.modul, WAKA);
      const tabel = pasangTabel(halaman, layar.tabel);
      assert.ok(tabel.length >= 1);
      assert.deepEqual(catatan.permintaan, [`GET ${A}/${layar.jalur}`]);
      assert.deepEqual(catatan.mutasi, []);
      assert.equal(cariNama(halaman, 'AddButton'), null);
      // Tombol halaman yang boleh ada hanya tautan ke layar Waka yang sudah dibuka, tanpa aksi.
      const tautan = tombolHalaman(halaman);
      assert.deepEqual(tautan.map((el) => el.props.to), layar.tautan ?? []);
      for (const el of tautan) {
        assert.equal(el.props.component?.name, 'Link');
        assert.equal(el.props.onClick, undefined);
        assert.ok(LAYAR_WAKA_SIAP.includes(el.props.to.split('/')[3]), el.props.to);
      }
      for (const t of tabel) {
        assert.deepEqual(tombol(t), []);
        assert.equal(cariNama(t, 'TombolBerkas'), null);
        assert.equal(cariNama(t, 'Chip')?.props.onClick, undefined);
        assert.deepEqual(judulKolom(t).filter((j) => j !== 'Tanggal Khusus'), layar.kolom);
        assert.deepEqual(tautanAdmin(t), []);
      }
      assert.deepEqual(tautanAdmin(halaman), []);
    });

    it(`${layar.kunci}: akun admin tetap punya kolom aksi`, async () => {
      const { halaman } = await pasangLayar(layar.modul, 'admin-sekolah');
      for (const t of pasangTabel(halaman, layar.tabel)) {
        assert.ok(judulKolom(t).includes('Aksi'));
        assert.ok(tombol(t).length >= 1);
      }
      if (layar.kunci !== 'perizinan-pegawai') assert.ok(cariNama(halaman, 'AddButton'));
    });
  }
});

/** Halaman berdesain: kartu atau tabel HTML. `aksi` = tombol Admin pada satu butir; `baca` = tombol Waka (hanya berpindah). */
const BERDESAIN = [
  {
    modul: 'kelas', isi: 'KelasTable', permintaan: ['kelas', 'wali-kelas', 'jurusan/fitur-status'], tambah: 'Tambah kelas',
    aksi: ['Detail X RPL 1', 'Ubah X RPL 1', 'Tandai lulus X RPL 1', 'Hapus X RPL 1'],
    baca: [['Lihat jadwal X RPL 1', '/dashboard/waka-kurikulum/jadwal-mapel?kelas_id=1']],
  },
  {
    modul: 'tingkat', isi: 'TingkatKartu', permintaan: ['tingkat', 'kelas', 'wali-kelas'], tambah: 'Tambah tingkat',
    aksi: ['Ubah Kelas X', 'Hapus Kelas X'], baca: [['Lihat kelas X', '/dashboard/waka-kurikulum/kelas']],
  },
  {
    modul: 'jurusan', isi: 'JurusanKartu', permintaan: ['jurusan', 'kelas'], tambah: 'Tambah jurusan',
    aksi: ['Ubah jurusan Rekayasa Perangkat Lunak', 'Kelola kepala jurusan Rekayasa Perangkat Lunak'],
    baca: [['Lihat kelas jurusan Rekayasa Perangkat Lunak', '/dashboard/waka-kurikulum/kelas']],
  },
  {
    modul: 'wali', isi: 'WaliKelasKartu', permintaan: ['wali-kelas', 'kelas', 'jurusan/fitur-status'], tambah: 'Tambah wali',
    aksi: ['Ubah wali kelas X RPL 1', 'Hapus wali kelas X RPL 1'], baca: [],
  },
];
const DATA_DESAIN = {
  ...baris,
  'jurusan-fitur-status': { enabled: true },
  'jurusan-list': [{ id: 1, nama: 'Rekayasa Perangkat Lunak', kode_lokal: 'RPL', is_aktif: true }],
  waliKelas: [{ id: 1, kelas_id: 1, nama_wali_kelas: 'Sri Wahyuni, S.Pd.', nama_kelas: 'X RPL 1', nomor_telepon: null }],
};

const pasangDesain = async (modul, portal, data = DATA_DESAIN) => {
  const catatan = siapkan({ portal, data, konteks: portal === WAKA ? WAKA : 'admin' });
  const tujuan = [];
  globalThis.__uji.navigate = (ke) => tujuan.push(ke);
  const halaman = renderDangkal(m[modul].default, {}).render();
  await tenang();
  return { halaman, catatan, tujuan };
};
const labelTombol = (el) => el.props['aria-label'] ?? el.props.label ?? teksPohon(el).trim();
/** Tombol satu butir (kartu atau tabel), sampai ke `button` di dalam TombolIkon. */
const tombolButir = (halaman, nama) => pasangTabel(halaman, nama).flatMap(tombol);

describe('halaman berdesain Data Sekolah', () => {
  for (const layar of BERDESAIN) {
    it(`${layar.modul}: Waka hanya melihat; permintaannya tetap dan tidak bertambah per baris`, async () => {
      const { halaman, catatan, tujuan } = await pasangDesain(layar.modul, WAKA);
      assert.deepEqual(catatan.permintaan, layar.permintaan.map((jalur) => `GET ${A}/${jalur}`));
      assert.equal(cariNama(halaman, 'TombolTambah'), null);
      const tbl = tombolButir(halaman, layar.isi);
      assert.deepEqual(tbl.map(labelTombol), layar.baca.map(([label]) => label));
      tbl.forEach((el) => el.props.onClick());
      assert.deepEqual(tujuan, layar.baca.map(([, ke]) => ke));
      assert.deepEqual(catatan.mutasi, []);
      assert.equal(catatan.permintaan.length, layar.permintaan.length);
      assert.deepEqual(tautanAdmin(halaman), []);
      for (const t of pasangTabel(halaman, layar.isi)) assert.deepEqual(tautanAdmin(t), []);
    });

    it(`${layar.modul}: admin tetap punya tombol tambah dan tombol kelola`, async () => {
      const { halaman } = await pasangDesain(layar.modul, 'admin-sekolah');
      assert.equal(cariNama(halaman, 'TombolTambah').props.label, layar.tambah);
      const label = tombolButir(halaman, layar.isi).map(labelTombol);
      for (const aksi of layar.aksi) assert.ok(label.includes(aksi), aksi);
    });
  }

  it('kelas: kolom Jurusan hanya bila fitur jurusan menyala, kolom Aksi hanya untuk admin', async () => {
    const kolom = async (portal, aktif) => {
      const { halaman } = await pasangDesain('kelas', portal, { ...DATA_DESAIN, 'jurusan-fitur-status': { enabled: aktif } });
      return judulKolom(pasangTabel(halaman, 'KelasTable')[0]);
    };
    assert.deepEqual(await kolom(WAKA, true), ['Kelas', 'Jurusan', 'Wali kelas', 'Jumlah murid', 'Jadwal']);
    assert.deepEqual(await kolom(WAKA, false), ['Kelas', 'Wali kelas', 'Jumlah murid', 'Jadwal']);
    assert.deepEqual(await kolom('admin-sekolah', true), ['Kelas', 'Jurusan', 'Wali kelas', 'Jumlah murid', 'Jadwal', 'Aksi']);
  });

  it('jumlah murid dari jumlah_murid_aktif; server lama tanpa kunci itu ditulis "-", bukan jumlah_siswa', async () => {
    const sel = async (kelas) => {
      const { halaman } = await pasangDesain('kelas', WAKA, { ...DATA_DESAIN, kelas });
      return cariSemua(pasangTabel(halaman, 'KelasTable')[0], (_el, n) => n === 'td').map((td) => teksPohon(td));
    };
    assert.ok((await sel(DATA_DESAIN.kelas)).includes('29'));
    const lama = await sel([{ id: 1, nama_kelas: 'X RPL 1', jumlah_siswa: 30 }]);
    assert.ok(lama.includes('-'));
    assert.ok(!lama.includes('30'));
  });

  it('wali kelas: nomor telepon tidak diteruskan ke kartu Waka; kartu admin tetap memuatnya', async () => {
    const waka = await pasangDesain('wali', WAKA);
    assert.equal(cariNama(waka.halaman, 'WaliKelasKartu').props.tanpaKontak, true);
    const admin = await pasangDesain('wali', 'admin-sekolah');
    assert.equal(cariNama(admin.halaman, 'WaliKelasKartu').props.tanpaKontak, false);
    assert.match(teksPohon(pasangTabel(admin.halaman, 'WaliKelasKartu')[0]), /Tidak tersedia/);
    assert.doesNotMatch(teksPohon(pasangTabel(waka.halaman, 'WaliKelasKartu')[0]), /Tidak tersedia/);
  });

  it('izin pegawai: satu GET; Waka tanpa tombol tinjau, admin tetap bisa membuka keputusan', async () => {
    const waka = await pasangDesain('izin', WAKA);
    assert.deepEqual(waka.catatan.permintaan, [`GET ${A}/perizinan-pegawai`]);
    const [tabelWaka] = pasangTabel(waka.halaman, 'PerizinanPegawaiTable');
    assert.deepEqual(judulKolom(tabelWaka), ['Nama', 'Jabatan', 'Jenis izin', 'Tanggal', 'Lama', 'Diajukan', 'Status']);
    // Satu-satunya tombol baris Waka membuka rincian.
    assert.deepEqual(tombol(tabelWaka).map(labelTombol), ['']);
    const rinciWaka = cariNama(waka.halaman, 'RincianIzin').props;
    assert.deepEqual(
      [rinciWaka.bacaSaja, rinciWaka.tanpaAlasan, rinciWaka.tanpaLampiran, rinciWaka.tanpaCatatan], [true, true, true, true],
    );

    const admin = await pasangDesain('izin', 'admin-sekolah');
    const [tabelAdmin] = pasangTabel(admin.halaman, 'PerizinanPegawaiTable');
    assert.ok(judulKolom(tabelAdmin).includes('Aksi'));
    const ubah = tombol(tabelAdmin).find((el) => labelTombol(el) === 'Ubah izin Reza');
    ubah.props.onClick({ stopPropagation: () => {} });
    assert.deepEqual(admin.tujuan, ['/dashboard/admin-sekolah/perizinan-pegawai/edit/z']);
    const rinciAdmin = cariNama(admin.halaman, 'RincianIzin').props;
    assert.deepEqual(
      [rinciAdmin.bacaSaja, rinciAdmin.tanpaAlasan, rinciAdmin.tanpaLampiran, rinciAdmin.tanpaCatatan], [false, false, false, false],
    );
  });
});

describe('saringan satu baris', () => {
  const kelasBerisi = (pohon, kelas) => cariSemua(pohon, (el) => String(el.props?.className ?? '').split(' ').includes(kelas))[0];

  it('izin: status, jenis, jabatan, dan bulan satu deret dengan pencarian, status menyebut jumlah', async () => {
    const { halaman } = await pasangDesain('izin', WAKA);
    const deret = kelasBerisi(halaman, 'ds-saring-izin');
    assert.deepEqual(
      cariSemua(deret, (_el, n) => ['KolomCari', 'PilihSatu', 'PemilihBulan'].includes(n)).map((el) => el.props.label),
      ['Cari nama pegawai', 'Status izin', 'Jenis izin', 'Jabatan', 'Bulan izin'],
    );
    const status = cariSemua(deret, (_el, n) => n === 'PilihSatu')[0].props;
    assert.deepEqual(status.opsi, [
      ['', 'Semua status'], ['Menunggu', 'Menunggu (0)'], ['Disetujui', 'Disetujui (1)'], ['Ditolak', 'Ditolak (0)'],
    ]);
    assert.equal(cariNama(halaman, 'Segmen'), null);
  });

  it('kelas: pencarian, jurusan, lalu tingkat dalam satu bilah; tanpa fitur jurusan tinggal dua', async () => {
    const isi = async (aktif) => {
      const { halaman } = await pasangDesain('kelas', WAKA, { ...DATA_DESAIN, 'jurusan-fitur-status': { enabled: aktif } });
      const bilah = kelasBerisi(halaman, 'ds-saring');
      return cariSemua(bilah, (_el, n) => ['KolomCari', 'PilihSatu', 'Segmen'].includes(n)).map((el) => el.props.label);
    };
    assert.deepEqual(await isi(true), ['Cari kelas atau wali kelas', 'Jurusan', 'Tingkat']);
    assert.deepEqual(await isi(false), ['Cari kelas atau wali kelas', 'Tingkat']);
  });
});

describe('semester dan pratinjau salin di portal Waka', () => {
  it('daftar: hanya tombol pratinjau per baris', async () => {
    const { halaman, catatan } = await pasangLayar('semester', WAKA);
    const [t] = pasangTabel(halaman, 'SemesterAjaranTable');
    assert.deepEqual(catatan.permintaan, [`GET ${A}/semester-ajaran`]);
    assert.equal(cariNama(halaman, 'AddButton'), null);
    const tbl = tombol(t);
    assert.equal(tbl.length, 2);
    for (const el of tbl) assert.equal(el.props['aria-label'], 'Pratinjau salin dari semester lain');
    assert.equal(cariSemua(t, (el, n) => n === 'Chip' && Boolean(el.props.onClick)).length, 0);
  });

  it('dialog: hanya GET pratinjau, tanpa tombol Salin dan tanpa persetujuan lintas tahun', async () => {
    const { catatan } = await pasangLayar('semester', WAKA);
    const elemenDialog = () => {
      const layar = renderDangkal(m.semester.default, {});
      cariNama(layar.render(), 'SemesterAjaranTable').props.handleSalin('b');
      return cariNama(layar.render(), 'DialogSalinSemester');
    };
    const el = elemenDialog();
    assert.equal(el.props.hanyaPratinjau, true);
    catatan.permintaan.length = 0;
    const dialog = renderDangkal(el.type, el.props);
    const cari = (nama) => cariNama(dialog.render(), nama);
    const label = () => cariSemua(dialog.render(), (_e, n) => n === 'Button').map((b) => teksPohon(b).trim());
    cari('LangkahSumber').props.onPilih('a');
    cariSemua(dialog.render(), (b, n) => n === 'Button' && teksPohon(b) === 'Lihat Pratinjau')[0].props.onClick();
    dialog.render();
    await tenang();
    assert.deepEqual(catatan.permintaan, [`GET ${A}/semester-ajaran/b/salin/pratinjau?sumber=a`]);
    assert.deepEqual(label(), ['Kembali', 'Tutup']);
    assert.deepEqual(catatan.mutasi, []);
    assert.deepEqual(tautanAdmin(dialog.render()), []);
  });
});

const sesi = (ubah = {}) => ({
  sesiId: 'a', jamMulai: '07:00', jamSelesai: '08:30', kelas: { id: 1, nama: 'X RPL 1' }, mapel: { id: 3, nama: 'Matematika' },
  guru: { pegawaiId: 9, nama: 'Sri Wahyuni' }, status: 'belum_diisi', hadir: null, total: null, bisaDiingatkan: true,
  bolehLagiPada: null, diingatkanPada: null, pengingat: [], ...ubah,
});
const meta = (ubah = {}) => ({
  tanggal: '2027-01-25', hariIni: '2027-01-25', zona: 'Asia/Jakarta', jamServer: '11:30', keadaan: 'ada', jeda: [], ...ubah,
});

/** Konteks Sesi = pengaturan portal Waka, seperti dipasang views/apps/waka-kurikulum/sesi. */
const dalamSesiWaka = () => siapkan({ konteks: m.portal.PORTAL_SESI_WAKA });

describe('sesi mengajar di portal Waka', () => {
  it('pengaturan portal: hanya melihat, boleh mengingatkan, dua bidang disembunyikan', () => {
    const p = m.portal.PORTAL_SESI_WAKA;
    assert.equal(p.hanyaBaca, true);
    assert.equal(p.bolehIngatkan, true);
    assert.deepEqual(p.sembunyikan, { tidakHadir: true, catatanJurnal: true });
    assert.equal(p.tautanJadwal, '/dashboard/waka-kurikulum/jadwal-mapel');
  });

  it('daftar, rincian, dan kalender memakai rute kontrak; akun pegawai tidak diblokir', async () => {
    const catatan = dalamSesiWaka();
    const p = m.portal.PORTAL_SESI_WAKA;
    renderDangkal(() => p.useDaftar(null));
    renderDangkal(() => p.useRincian('a', '2027-01-25'));
    renderDangkal(() => p.useLibur('2027-01'));
    await tenang();
    assert.equal(catatan.permintaan.length, 3);
    assert.equal(catatan.permintaan[0], `GET ${A}/monitoring/sesi`);
    assert.equal(catatan.permintaan[1], `GET ${A}/monitoring/sesi/a?tanggal=2027-01-25`);
    assert.match(catatan.permintaan[2], new RegExp(`^GET ${A}/kalender-akademik\\?dari=2027-01-01&sampai=2027-01-31$`));
  });

  it('halaman: satu GET daftar saja', async () => {
    const catatan = dalamSesiWaka();
    renderDangkal(m.halamanSesi.default, {});
    await tenang();
    assert.deepEqual(catatan.permintaan, [`GET ${A}/monitoring/sesi`]);
  });

  it('tombol Ingatkan tampil di baris dan hanya POST ingatkan', async () => {
    const catatan = dalamSesiWaka();
    const pohon = renderDangkal(m.baris.default.type ?? m.baris.default, { sesi: sesi(), meta: meta(), onBuka: () => {} }).render();
    const el = cariNama(pohon, 'TombolIngatkan');
    assert.ok(el);
    cariNama(renderDangkal(el.type, el.props).render(), 'ButtonBase').props.onClick({ stopPropagation: () => {} });
    await tenang();
    assert.deepEqual(catatan.permintaan, [`POST ${A}/monitoring/sesi/ingatkan`]);
  });

  it('rincian: daftar tidak hadir dan catatan jurnal ditulis disembunyikan, bukan kosong', () => {
    dalamSesiWaka();
    const rincian = sesi({
      status: 'sudah_diisi', hadir: 36, total: 36, tidakHadir: [], jurnal: { materi: '', catatan: '' },
    });
    const pohon = renderDangkal(m.bagian.default, { rincian, meta: meta(), zona: 'Asia/Jakarta' }).render();
    const isi = (nama) => {
      const el = cariNama(pohon, nama);
      return renderDangkal(el.type, el.props).render();
    };
    const kehadiran = teksPohon(isi('Kehadiran'));
    assert.match(kehadiran, /Daftar murid yang tidak hadir disembunyikan/);
    assert.doesNotMatch(kehadiran, /Semua murid hadir/);
    const jurnal = teksPohon(isi('Jurnal'));
    assert.match(jurnal, /CatatanDisembunyikan/);
    assert.equal(cariNama(isi('Jurnal'), 'Kosong'), null);
  });

  it('rincian sesi belum diisi tidak menjanjikan daftar yang disembunyikan', () => {
    dalamSesiWaka();
    const pohon = renderDangkal(m.bagian.default, { rincian: sesi(), meta: meta(), zona: 'Asia/Jakarta' }).render();
    const el = cariNama(pohon, 'BelumAdaData');
    const kosong = cariNama(renderDangkal(el.type, el.props).render(), 'Kosong');
    assert.doesNotMatch(kosong.props.teks, /tidak hadir|catatan/);
  });

  it('hari tanpa sesi dan tanpa jadwal: tanpa tautan admin, tanpa sumber penyiapan', () => {
    const catatan = dalamSesiWaka();
    const pasang = (keadaan) => renderDangkal(m.keadaanHari.default, {
      meta: meta({ keadaan }), tanggal: '2027-01-25', hariIni: '2027-01-25', onUbahTanggal: () => {},
    }).render();
    const kosong = pasang('tanpa_sesi');
    const { aksi } = cariNama(kosong, 'BlokKosong').props;
    assert.equal(aksi.type.name, 'Link');
    assert.equal(aksi.props.to, '/dashboard/waka-kurikulum/jadwal-mapel');
    assert.deepEqual(tautanAdmin(kosong), []);
    const belum = pasang('belum_ada_jadwal');
    assert.equal(cariNama(belum, 'PanduanJadwalWaka').props.tautanJadwal, '/dashboard/waka-kurikulum/jadwal-mapel');
    assert.equal(cariNama(belum, 'PanduanJadwal'), null);
    assert.deepEqual(catatan.permintaan, []);
  });
});

describe('rute layar baca di portal Waka', () => {
  const router = readFileSync(new URL('../../../routes/Router.jsx', import.meta.url), 'utf8');
  const blok = router.slice(router.indexOf('element: <PortalWaka />'), router.indexOf("requireJurusanFiturAktif />", router.indexOf('element: <PortalWaka />')));
  const jalur = [...blok.matchAll(/path: '([^']+)'/g)].map((cocok) => cocok[1]);
  const BACA = Object.keys(AKSES_WAKA).filter((k) => AKSES_WAKA[k].tingkat === 'baca');

  it('semua layar baca sudah dibuka', () => {
    assert.deepEqual(BACA.filter((k) => !LAYAR_WAKA_SIAP.includes(k)), []);
  });

  it('tidak ada rute formulir (tambah, ubah, rincian) untuk layar baca', () => {
    assert.ok(jalur.includes('kelas'));
    for (const kunci of BACA) {
      assert.deepEqual(jalur.filter((j) => j.startsWith(`${kunci}/`)), [], kunci);
    }
  });
});
