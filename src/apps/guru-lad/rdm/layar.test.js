// Sambungan layar tab "Rapor (RDM)": urutan baca, tab per kelas, pengaturan, dan nilai SAS.
import {
  afterEach, before, describe, it,
} from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/dashboard/guru-lad/kelas/30', origin: 'http://web.tiruan', pathname: '/dashboard/guru-lad/kelas/30' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  // EventTarget Node tidak melepas pendengar capture bila opsinya ditulis `true` (peramban melepasnya).
  const lepas = document.removeEventListener.bind(document);
  document.removeEventListener = (jenis, f, opsi) => lepas(jenis, f, typeof opsi === 'boolean' ? { capture: opsi } : opsi);
  const server = 'export default { get: (u) => globalThis.__server("get", u), put: (u, b) => globalThis.__server("put", u, b), post: (u, b) => globalThis.__server("post", u, b) };';
  m = await muatModulUji(
    {
      kunci: 'src/utils/hasilTidakPasti.js',
      panel: 'src/apps/guru-lad/rdm/RdmPanel.jsx',
      sas: 'src/apps/guru-lad/rdm/NilaiSas.jsx',
      pengaturan: 'src/apps/guru-lad/rdm/PengaturanRdm.jsx',
      nilaiAplikasi: 'src/apps/guru-lad/nilai-aplikasi/useNilaiAplikasi.js',
      panelAplikasi: 'src/apps/guru-lad/nilai-aplikasi/PanelNilaiAplikasi.jsx',
      halaman: 'src/views/apps/guru-lad/LadKelas.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': server,
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = () => {};',
        useSchoolTimezone: 'export const useSchoolTimezone = () => "Asia/Jakarta";',
        '(^|/)useAksesLad$': 'export default () => globalThis.__akses;',
        '^react-router$': `export const Link = () => null; export const useNavigate = () => (ke) => { globalThis.__navigasi?.push(ke); }; export const useParams = () => ({ kelasId: '30' });
          export const useLocation = () => ({ pathname: '/', state: null });`,
        '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
          export const useTheme = () => ({ palette: { mode: 'light', text: { primary: '#000', secondary: '#444' },
            background: { paper: '#fff', default: '#fff' }, primary: warna, secondary: warna, error: warna, warning: warna,
            info: warna, success: warna, grey: {}, divider: '#ccc', action: {} } }); export const alpha = (w) => w;
          export const styled = () => () => () => null; export const ThemeProvider = () => null; export const createTheme = (t) => t;`,
      },
    },
  );
});

const tunggu = () => new Promise((r) => { setTimeout(r, 0); });
const klienTiruan = () => ({
  catatan: [],
  cache: new Map(),
  cancelQueries: async () => {},
  invalidateQueries(o) { this.catatan.push(o.queryKey.join('/')); },
  setQueryData(k, v) { const kunci = k.join('/'); this.cache.set(kunci, typeof v === 'function' ? v(this.cache.get(kunci)) : v); },
});

describe('RdmPanel', () => {
  const kueri = (sudahSegar, userId = 7, klien = klienTiruan()) => {
    const opsi = {};
    globalThis.__uji = {
      state: { user: { userId } },
      queryClient: klien,
      useQuery: (o) => {
        let nama = String(o.queryKey.at(-1) === '30' ? o.queryKey[0] : o.queryKey.at(-1));
        if (o.queryKey.includes('nilai-aplikasi')) nama = 'nilai-aplikasi';
        opsi[nama] = o;
        return { data: undefined, isFetched: sudahSegar, isFetchedAfterMount: false, refetch: () => {} };
      },
    };
    renderDangkal(m.panel.default, {
      kelasId: '30', kelas: { sumber: 'ABSENIN' }, kemampuan: ['nilai_aplikasi'], onAksesBerubah: () => {},
    });
    return opsi;
  };

  it('keadaan rapor dan nilai SAS baru dibaca sesudah penyegaran selesai', () => {
    const belum = kueri(false);
    assert.equal(belum.rdm.enabled, false);
    assert.equal(belum['nilai-sas'].enabled, false);
    const sudah = kueri(true);
    assert.equal(sudah.rdm.enabled, true);
    assert.equal(sudah['nilai-sas'].enabled, true);
  });

  it('penyegaran memanggil rute yang sudah ada dan kegagalannya tidak melempar', async () => {
    const kiriman = [];
    globalThis.__server = async (metode, url) => {
      kiriman.push(`${metode} ${url}`);
      throw Object.assign(new Error('409'), { response: { status: 409, data: { kode: 'SINKRON_BERJALAN' } } });
    };
    const hasil = await kueri(false)['lad-rdm-segar'].queryFn();
    assert.deepEqual(kiriman, ['post /api/v1/lad/kelas/30/nilai-aplikasi/segarkan']);
    assert.equal(hasil.catatan.severity, 'info');
  });

  it('penyegaran yang hanya mengubah nilai SAS tetap memuat ulang data kelas', async () => {
    globalThis.__server = async () => ({ data: { dilewati: false, salin: { sas_disimpan: 2, sas_tidak_berubah: 30 } } });
    const klien = klienTiruan();
    const hasil = await kueri(false, 8, klien)['lad-rdm-segar'].queryFn();
    assert.equal(hasil.berubah, true);
    assert.ok(klien.catatan.includes('lad/kelas/30'));
  });
});

describe('unduhan menunggu nilai dari aplikasi', () => {
  const RDM = { kelas: {}, murid: [], masalah: [], lembar: [] };
  const TERTAUT = { penilaian: [{ tautan: { peran: 'SUMATIF_TP' } }], tautan_hilang: [], sel_terkunci: { tp: [] } };
  const KOSONG = { penilaian: [{ tautan: null }], tautan_hilang: [], sel_terkunci: { tp: [] } };

  const pasang = ({ status, sedang = false, aplikasi = TERTAUT, galatAplikasi = null }) => {
    const ulang = [];
    const opsi = {};
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      queryClient: klienTiruan(),
      useQuery: (o) => {
        let nama = String(o.queryKey.at(-1) === '30' ? o.queryKey[0] : o.queryKey.at(-1));
        if (o.queryKey.includes('nilai-aplikasi')) nama = 'nilai-aplikasi';
        opsi[nama] = o;
        const dasar = { isFetched: true, isFetchedAfterMount: true, isFetching: false, refetch: async () => { ulang.push(nama); } };
        if (nama === 'lad-rdm-segar') return { ...dasar, data: { status, catatan: null }, isFetching: sedang };
        if (nama === 'rdm') return { ...dasar, data: RDM };
        if (nama === 'nilai-sas') return { ...dasar, data: { nilai_sas: [], penilaian_tertaut: 0 } };
        return { ...dasar, data: galatAplikasi ? undefined : aplikasi, error: galatAplikasi };
      },
    };
    const r = renderDangkal(m.panel.default, {
      kelasId: '30', kelas: { sumber: 'ABSENIN' }, kemampuan: ['nilai_aplikasi'], onAksesBerubah: () => {},
    });
    return {
      pohon: () => r.render(),
      alur: () => cariNama(r.render(), 'AlurBerkas').props,
      perbarui: () => cariSemua(r.render(), (e) => e.props.action)
        .map((e) => e.props.action).find((a) => a?.props?.children === 'Perbarui nilai'),
      opsi,
      ulang,
    };
  };

  it('tersinkron tidak menahan, dan tautan tidak perlu dibaca', () => {
    const p = pasang({ status: 'tersinkron' });
    assert.equal(p.alur().tahan, '');
    assert.equal(p.alur().menyegarkan, false);
    assert.equal(p.opsi['nilai-aplikasi'].enabled, false);
    assert.equal(p.perbarui(), undefined);
  });

  it('gagal atau berjalan pada kelas bernilai tertaut menahan unduhan', () => {
    for (const status of ['gagal', 'berjalan']) {
      const p = pasang({ status });
      assert.match(p.alur().tahan, /belum dipastikan terbaru/, status);
      assert.equal(p.opsi['nilai-aplikasi'].enabled, true);
    }
    assert.match(pasang({ status: 'gagal', galatAplikasi: new Error('x') }).alur().tahan, /belum dipastikan/);
  });

  it('kelas tanpa nilai tertaut tidak ikut tertahan', () => {
    assert.equal(pasang({ status: 'gagal', aplikasi: KOSONG }).alur().tahan, '');
  });

  // Cache TanStack asli: yang diuji adalah kapan jawaban lama masih dianggap berlaku.
  it('bacaan tautan dari percobaan penyegaran sebelumnya tidak membuka gerbang', async () => {
    const klien = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const tautanBaru = Promise.withResolvers();
    let kali = 0;
    globalThis.__server = () => {
      kali += 1;
      return kali === 1 ? Promise.resolve({ data: KOSONG }) : tautanBaru.promise;
    };
    let percobaan = 1;
    let sedang = false;
    let pengamat = null;
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      queryClient: klienTiruan(),
      useQuery: (o) => {
        const dasar = { isFetched: true, isFetchedAfterMount: true, isFetching: false, refetch: async () => {} };
        if (o.queryKey.includes('nilai-aplikasi')) {
          if (!pengamat) {
            pengamat = new QueryObserver(klien, o);
            pengamat.subscribe(() => {});
          } else pengamat.setOptions(o);
          return pengamat.getCurrentResult();
        }
        if (o.queryKey.includes('lad-rdm-segar')) {
          return { ...dasar, data: { status: 'gagal' }, isFetching: sedang, dataUpdatedAt: percobaan };
        }
        return { ...dasar, data: o.queryKey.at(-1) === 'nilai-sas' ? { nilai_sas: [], penilaian_tertaut: 0 } : RDM };
      },
    };
    const r = renderDangkal(m.panel.default, {
      kelasId: '30', kelas: { sumber: 'ABSENIN' }, kemampuan: ['nilai_aplikasi'], onAksesBerubah: () => {},
    });
    const tahan = () => cariNama(r.render(), 'AlurBerkas').props.tahan;
    tahan();
    await tunggu();
    assert.equal(tahan(), '');
    // Penyegaran diulang dan gagal lagi; sementara itu tab lain sudah menautkan TP.
    sedang = true;
    tahan();
    sedang = false;
    percobaan = 2;
    assert.match(tahan(), /belum dapat diunduh/, 'bacaan baru belum menjawab');
    tautanBaru.resolve({ data: TERTAUT });
    await tunggu();
    assert.match(tahan(), /belum dapat diunduh/);
    assert.equal(kali, 2);
    r.bongkar();
    klien.clear();
  });

  it('bacaan ulang yang isinya sama tidak mengulang pratinjau, tetapi menggugurkan Bandingkan', () => {
    let waktu = 1;
    const SAS = { nilai_sas: [], penilaian_tertaut: 0 };
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      queryClient: klienTiruan(),
      useQuery: (o) => {
        const dasar = { isFetched: true, isFetchedAfterMount: true, isFetching: false, refetch: async () => {} };
        if (o.queryKey.includes('lad-rdm-segar')) return { ...dasar, data: { status: 'tersinkron' }, dataUpdatedAt: 1 };
        return { ...dasar, data: o.queryKey.at(-1) === 'nilai-sas' ? SAS : RDM, dataUpdatedAt: waktu };
      },
    };
    const r = renderDangkal(m.panel.default, {
      kelasId: '30', kelas: { sumber: 'ABSENIN' }, kemampuan: ['nilai_aplikasi'], onAksesBerubah: () => {},
    });
    const lama = cariNama(r.render(), 'AlurBerkas').props;
    waktu = 2;
    const baru = cariNama(r.render(), 'AlurBerkas').props;
    assert.equal(baru.dasar, lama.dasar);
    assert.notEqual(baru.bacaan, lama.bacaan);
  });

  it('selagi penyegaran diulang, pratinjau dan unduhan menunggu', () => {
    const p = pasang({ status: 'tersinkron', sedang: true });
    assert.equal(p.alur().menyegarkan, true);
    assert.match(p.alur().tahan, /Tunggu nilai dari aplikasi/);
  });

  it('selagi berkas diisi, "Periksa ulang" dan "Perbarui nilai" mati', () => {
    const p = pasang({ status: 'gagal' });
    const header = () => cariNama(p.pohon(), 'JudulTab').props.aksi.props.disabled;
    assert.deepEqual([header(), p.perbarui().props.disabled], [false, false]);
    p.alur().onMengisi(true);
    assert.deepEqual([header(), p.perbarui().props.disabled], [true, true]);
    p.alur().onMengisi(false);
    assert.deepEqual([header(), p.perbarui().props.disabled], [false, false]);
  });

  it('"Perbarui nilai" mengulang penyegaran sebelum membaca ulang rapor', async () => {
    const p = pasang({ status: 'gagal' });
    await p.perbarui().props.onClick();
    assert.deepEqual(p.ulang, ['lad-rdm-segar', 'rdm', 'nilai-sas']);
  });
});

describe('tab di halaman kelas', () => {
  const tab = (rapor) => {
    globalThis.__akses = { boleh: true, izin: { buat_kelas: false, kelola_murid: true }, kemampuan: [] };
    const kelas = {
      id: 30, nama_kelas: 'VII E', mapel: 'Fikih', semester: 'Ganjil', tahun_ajaran: '2026/2027', jenis: 'NYATA', sumber: 'ABSENIN', rapor,
    };
    const data = {
      kelas, siswa: [{ id: 1 }], lm: [{ id: 1, tp: [] }], nilai_tp: [], proyek: [], nilai_proyek: [], remedial: [], pertemuan: [], kehadiran: [],
    };
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      queryClient: klienTiruan(),
      useQuery: (o) => ({ data: o.queryKey.at(-1) === 'masukan' ? data : undefined, isLoading: false, refetch: () => {} }),
    };
    const r = renderDangkal(m.halaman.default);
    return { r, punya: cariSemua(r.render(), (e) => e.props.value === 'rdm' && e.props.label === 'Rapor (RDM)').length };
  };

  const lepas = (rapor) => {
    globalThis.__akses = { boleh: true, izin: {}, kemampuan: [] };
    const data = {
      kelas: {
        id: 30, nama_kelas: 'VII E', mapel: 'Fikih', jenis: 'NYATA', sumber: 'ABSENIN', rapor, sambungan: { lepas_pada: '2026-12-01T00:00:00+07:00' },
      },
      siswa: [{ id: 1 }], lm: [{ id: 1, tp: [] }], nilai_tp: [], proyek: [], nilai_proyek: [], remedial: [], pertemuan: [], kehadiran: [],
    };
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      queryClient: klienTiruan(),
      useQuery: (o) => ({ data: o.queryKey.at(-1) === 'masukan' ? data : undefined, isLoading: false, refetch: () => {} }),
    };
    const r = renderDangkal(m.halaman.default);
    return { r, label: cariSemua(r.render(), (e) => e.props.value === 'rdm').map((e) => e.props.label) };
  };

  it('kelas lepas madrasah memakai tab "Nilai SAS" dan membuka panel yang sama', () => {
    const { r, label } = lepas('RDM');
    assert.deepEqual(label, ['Nilai SAS']);
    cariNama(r.render(), 'Tabs').props.onChange(null, 'rdm');
    assert.ok(cariNama(r.render(), 'RdmPanel'));
  });

  it('kelas lepas sekolah lain, atau dari server lama tanpa `rapor`, tidak punya tab itu', () => {
    assert.deepEqual(lepas(null).label, []);
    assert.deepEqual(lepas(undefined).label, []);
  });

  it('hanya ada bila kelas memakai RDM, dan membuka panelnya', () => {
    assert.equal(tab(null).punya, 0);
    assert.equal(tab(undefined).punya, 0);
    const { r, punya } = tab('RDM');
    assert.equal(punya, 1);
    assert.equal(cariNama(r.render(), 'RdmPanel'), null);
    cariNama(r.render(), 'Tabs').props.onChange(null, 'rdm');
    assert.ok(cariNama(r.render(), 'RdmPanel'));
  });
});

describe('tab sesudah parameter kelas disimpan', () => {
  it('tetap terbuka: halaman membaca ulang kelas, bukan memakai jawaban PATCH', () => {
    globalThis.__akses = { boleh: true, izin: { buat_kelas: false, kelola_murid: true }, kemampuan: [] };
    const bacaan = (kktp) => ({
      kelas: {
        id: 30, nama_kelas: 'VII E', mapel: 'Fikih', semester: 'Ganjil', tahun_ajaran: '2026/2027', jenis: 'NYATA', sumber: 'ABSENIN', rapor: 'RDM', kktp,
      },
      siswa: [{ id: 1 }], lm: [{ id: 1, tp: [] }], nilai_tp: [], proyek: [], nilai_proyek: [], remedial: [], pertemuan: [], kehadiran: [],
    });
    let data = bacaan(75);
    const klien = klienTiruan();
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      queryClient: klien,
      useQuery: (o) => ({ data: o.queryKey.at(-1) === 'masukan' ? data : undefined, isLoading: false, refetch: () => {} }),
    };
    const r = renderDangkal(m.halaman.default);
    cariNama(r.render(), 'Tabs').props.onChange(null, 'struktur');
    cariNama(r.render(), 'StrukturPanel').props.onBerubah();
    // Awalan ini mencakup bacaan kelas dan keadaan rapor, jadi KKTP baru ikut di keduanya.
    assert.deepEqual(klien.catatan, ['lad/kelas']);
    data = bacaan(80);
    cariNama(r.render(), 'Tabs').props.onChange(null, 'rdm');
    assert.equal(cariNama(r.render(), 'RdmPanel').props.kelas.kktp, 80);
  });
});

describe('NilaiSas', () => {
  const DAFTAR = [{ siswa_id: 1, nilai: 80, terkunci: true }, { siswa_id: 2, nilai: null, terkunci: false }];
  const pasang = (balas = async () => ({ data: {} }), daftar = DAFTAR) => {
    const kiriman = [];
    const klien = klienTiruan();
    globalThis.__uji = { queryClient: klien };
    globalThis.__server = async (metode, url, badan) => { kiriman.push({ metode, url, badan }); return balas(); };
    const props = (nilai) => ({
      kelasId: '30',
      sas: { penilaian_tertaut: 1, nilai_sas: nilai },
      petaMurid: new Map([[1, { nama: 'Dimas', nisn: '01' }], [2, { nama: 'Sari', nisn: null }]]),
      onKotor: () => {},
    });
    const r = renderDangkal(m.sas.default, props(daftar));
    const muatUlang = (nilai) => r.render(props(nilai));
    const ketik = (i, value) => isian()[i].props.onChange({ target: { value } });
    const isian = () => cariSemua(r.render(), (e) => e.props.inputProps?.['data-baris'] !== undefined);
    const bilah = () => cariNama(r.render(), 'BilahSimpan').props;
    return {
      r, isian, bilah, kiriman, klien, muatUlang, ketik,
    };
  };

  const DUA = [{ siswa_id: 1, nilai: null, terkunci: false }, { siswa_id: 2, nilai: null, terkunci: false }];
  const satu = (siswaId, nilai) => [{ siswa_id: siswaId, nilai, terkunci: false }];

  it('isian tidak sah milik murid yang sudah keluar tidak mengunci simpan', async () => {
    const p = pasang(undefined, DUA);
    p.ketik(0, '999');
    p.ketik(1, '85');
    assert.equal(p.bilah().adaGalat, true);
    p.muatUlang(satu(2, null));
    assert.equal(p.bilah().adaGalat, false);
    assert.equal(p.bilah().jumlahKotor, 1);
    p.bilah().onSimpan();
    await tunggu();
    assert.deepEqual(p.kiriman.map((k) => k.badan), [{ sel: [{ siswa_id: 2, nilai: 85 }] }]);
  });

  it('isian murid yang sudah keluar tidak tersisa sebagai belum disimpan', () => {
    const p = pasang(undefined, DUA);
    p.ketik(0, '85');
    p.muatUlang(satu(2, null));
    assert.equal(p.bilah().jumlahKotor, 0);
  });

  it('isian yang ternyata sudah tersimpan tidak terhitung, dan tidak muncul lagi saat server berubah', async () => {
    const p = pasang(async () => { throw Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' }); }, satu(2, null));
    p.ketik(0, '85');
    p.bilah().onSimpan();
    await tunggu();
    assert.equal(p.bilah().jumlahKotor, 1);
    p.muatUlang(satu(2, 85));
    assert.equal(p.bilah().jumlahKotor, 0);
    p.muatUlang(satu(2, 90));
    assert.equal(p.bilah().jumlahKotor, 0);
    assert.equal(p.isian()[0].props.value, '90');
  });

  it('jawaban yang tiba sesudah akun berganti tidak menyentuh cache', async () => {
    const p = pasang(async () => { m.kunci.penyimpanKunciHasilTidakPasti.bersihkan(); return { data: {} }; });
    p.ketik(1, '85');
    p.bilah().onSimpan();
    await tunggu();
    assert.deepEqual(p.klien.catatan, []);
    assert.equal(p.klien.cache.size, 0);
  });

  it('sel terkunci mati, dan isiannya tidak pernah terkirim', async () => {
    const p = pasang();
    const [dimas, sari] = p.isian();
    assert.equal(dimas.props.disabled, true);
    assert.equal(sari.props.disabled, false);
    // Perubahan yang dipaksakan pada sel terkunci dibuang.
    dimas.props.onChange({ target: { value: '10' } });
    p.isian()[1].props.onChange({ target: { value: '85' } });
    assert.equal(p.bilah().jumlahKotor, 1);
    p.bilah().onSimpan();
    await tunggu();
    assert.deepEqual(p.kiriman.map((k) => [k.metode, k.url, k.badan]), [
      ['put', '/api/v1/lad/kelas/30/nilai-sas', { sel: [{ siswa_id: 2, nilai: 85 }] }],
    ]);
    assert.equal(p.bilah().jumlahKotor, 0);
  });

  it('penolakan terkunci dari server membuang isian sel itu saja', async () => {
    const p = pasang(async () => {
      throw Object.assign(new Error('409'), {
        response: { status: 409, data: { kode: 'TERKUNCI_ABSENIN', galat: [{ indeks: 0 }] } },
      });
    });
    p.isian()[1].props.onChange({ target: { value: '85' } });
    p.bilah().onSimpan();
    await tunggu();
    assert.equal(p.isian()[1].props.disabled, true);
    assert.equal(p.bilah().jumlahKotor, 0);
  });
});

describe('PengaturanRdm', () => {
  const RDM = {
    kelas: { kktp: 75 },
    pengaturan: { bobot: null, remedial: 'KKTP', susunan: 'TP' },
    saran_bobot: { sumatif: 40, sas: 60 },
    lembar: [{ ke: 1, jenis: 'TP', id: 31, kode: '1.1', ringkasan: null, saran_ringkasan: 'mengidentifikasi teks', kktp: null, terisi: 1 }],
  };

  it('saran hanya mengisi kolom; baru terkirim lewat Simpan', async () => {
    const kiriman = [];
    const klien = klienTiruan();
    globalThis.__uji = { queryClient: klien };
    globalThis.__server = async (metode, url, badan) => { kiriman.push({ metode, url, badan }); return { data: { jawaban: true } }; };
    const r = renderDangkal(m.pengaturan.default, {
      kelasId: '30', rdm: RDM, petaMurid: new Map(), onKotor: () => {},
    });
    const tombol = (teks) => cariSemua(r.render(), (e) => e.props.onClick && String(e.props.children).startsWith(teks))[0];
    tombol('Pakai semua saran').props.onClick();
    tombol('Pakai bobot kelas lain').props.onClick();
    await tunggu();
    assert.deepEqual(kiriman, []);
    const bilah = cariNama(r.render(), 'BilahSimpan').props;
    assert.equal(bilah.jumlahKotor, 3);
    bilah.onSimpan();
    await tunggu();
    assert.deepEqual(kiriman, [{
      metode: 'put',
      url: '/api/v1/lad/kelas/30/rdm/pengaturan',
      badan: { bobot: { sumatif: 40, sas: 60 }, tp: [{ id: 31, ringkasan: 'mengidentifikasi teks' }] },
    }]);
    assert.deepEqual(klien.cache.get('lad/kelas/30/rdm'), { jawaban: true });
  });

  it('draf lama tidak bangkit sesudah server berisi nilai yang sama lalu berubah', () => {
    globalThis.__uji = { queryClient: klienTiruan() };
    const props = (ringkasan) => ({
      kelasId: '30', petaMurid: new Map(), onKotor: () => {},
      rdm: { ...RDM, lembar: [{ ...RDM.lembar[0], ringkasan }] },
    });
    const r = renderDangkal(m.pengaturan.default, props(null));
    const kolom = () => cariSemua(r.render(), (e) => e.type?.name === 'KartuLembar')[0].props;
    kolom().onUbah('tp:31:ringkasan', 'membaca');
    assert.equal(cariNama(r.render(), 'BilahSimpan').props.jumlahKotor, 1);
    r.render(props('membaca'));
    r.render(props('menulis'));
    assert.equal(cariNama(r.render(), 'BilahSimpan').props.jumlahKotor, 0);
    assert.equal(kolom().nilai('tp:31:ringkasan'), 'menulis');
  });
});

const tolakan = (status, kode) => Object.assign(new Error(String(status)), { response: { status, data: { kode, msg: 'Ditolak' } } });
const DITOLAK = [[403], [404], [409, 'KELAS_LEPAS']];

describe('akses ditolak sesudah data pernah tampil', () => {
  const BAGIAN = ['KesiapanRdm', 'PengaturanRdm', 'NilaiSas', 'AlurBerkas'];
  const tampil = (galat) => {
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      queryClient: klienTiruan(),
      useQuery: (o) => {
        const nama = String(o.queryKey.at(-1));
        const dasar = { isFetched: true, isFetchedAfterMount: true, refetch: () => {} };
        if (nama === 'rdm') return { ...dasar, data: { kelas: {}, murid: [], masalah: [], lembar: [] }, error: galat };
        if (nama === 'nilai-sas') return { ...dasar, data: { nilai_sas: [] } };
        return { ...dasar, data: { status: 'tersinkron', catatan: null } };
      },
    };
    const pohon = renderDangkal(m.panel.default, {
      kelasId: '30', kelas: {}, kemampuan: [], onAksesBerubah: () => {},
    }).render();
    return BAGIAN.filter((n) => cariNama(pohon, n));
  };

  it('tab Rapor membuang data murid dan tombol lama pada 403, 404, dan KELAS_LEPAS', () => {
    for (const [status, kode] of DITOLAK) assert.deepEqual(tampil(tolakan(status, kode)), [], `${status}`);
  });

  it('galat jaringan tetap menampilkan bacaan terakhir', () => {
    assert.deepEqual(tampil(Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })), BAGIAN);
  });

  const LAMA = { penilaian: [{ judul: 'Tugas 1' }], sel_terkunci: { tp: [{ tp_id: 5, siswa_ids: [1] }], proyek: [] } };
  const aplikasi = (galat) => {
    globalThis.__uji = { queryClient: klienTiruan(), useQuery: () => ({ data: LAMA, error: galat, isLoading: false }) };
    return renderDangkal((p) => m.nilaiAplikasi.default(p), {
      kelasId: '30', kelas: { sumber: 'ABSENIN' }, kemampuan: ['nilai_aplikasi'], aktif: true,
    }).render();
  };

  it('tautan dan gembok lama dari nilai aplikasi dilepas', () => {
    for (const [status, kode] of DITOLAK) {
      const a = aplikasi(tolakan(status, kode));
      assert.equal(a.data, undefined, `${status}`);
      assert.equal(a.terkunciTp.size, 0, `${status}`);
    }
    assert.equal(aplikasi(tolakan(500)).terkunciTp.size, 1);
  });

  it('rute 404 disembunyikan tanpa galat di layar lama; penolakan lain tetap diterangkan', () => {
    const hilang = aplikasi(tolakan(404));
    assert.deepEqual([hilang.tersedia, hilang.galat], [false, null]);
    const dicabut = aplikasi(tolakan(403));
    assert.equal(dicabut.tersedia, true);
    assert.ok(dicabut.galat);
  });

  it('panel nilai aplikasi yang ditolak tidak punya tombol Perbarui', () => {
    globalThis.__uji = { state: { user: { userId: 99 } } };
    const tombol = (ditolak) => cariSemua(renderDangkal(m.panelAplikasi.default, {
      kelasId: '30', aplikasi: { ditolak, muatUlang: () => {} }, lm: [], proyek: [], kotor: true,
      onBerubah: () => {}, onAksesBerubah: () => {},
    }).render(), (e, n) => n === 'Button' && e.props.variant === 'outlined').length;
    assert.equal(tombol(false), 1);
    assert.equal(tombol(true), 0);
  });

  const halaman = (akses, galat) => {
    globalThis.__akses = { boleh: true, izin: {}, kemampuan: [], ...akses };
    const data = {
      kelas: { id: 30, nama_kelas: 'VII E', mapel: 'Fikih', jenis: 'NYATA' },
      siswa: [{ id: 1 }], lm: [{ id: 1, tp: [] }], nilai_tp: [], proyek: [], nilai_proyek: [], remedial: [], pertemuan: [], kehadiran: [],
    };
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      queryClient: klienTiruan(),
      useQuery: (o) => ({ data: o.queryKey.at(-1) === 'masukan' ? data : undefined, error: o.queryKey.at(-1) === 'masukan' ? galat : null }),
    };
    return Boolean(cariNama(renderDangkal(m.halaman.default).render(), 'Tabs'));
  };

  it('halaman kelas tidak menyisakan data saat bacaan kelas atau probe akses ditolak', () => {
    assert.equal(halaman({}, null), true);
    assert.equal(halaman({}, tolakan(500)), true, 'gangguan server tidak membuang isian');
    assert.equal(halaman({}, tolakan(403)), false);
    assert.equal(halaman({}, tolakan(404)), false);
    assert.equal(halaman({ ditolak: true }, null), false);
  });

  it('simpan yang ditolak memuat ulang data kelas, sehingga layarnya ikut dikosongkan', async () => {
    globalThis.__server = async () => { throw tolakan(403); };
    const klien = klienTiruan();
    globalThis.__uji = { queryClient: klien };
    const r = renderDangkal(m.pengaturan.default, {
      kelasId: '30', rdm: { pengaturan: {}, lembar: [], kelas: {} }, petaMurid: new Map(), onKotor: () => {},
    });
    cariNama(r.render(), 'KolomIsian').props.onChange({ target: { value: '60' } });
    cariSemua(r.render(), (e) => e.props.id === 'rdm-bobot-sas')[0].props.onChange({ target: { value: '40' } });
    cariNama(r.render(), 'BilahSimpan').props.onSimpan();
    await tunggu();
    assert.ok(klien.catatan.includes('lad/kelas/30'));
  });
});

describe('pindah tab saat isian Rapor belum disimpan', () => {
  const terpasang = [];
  afterEach(() => terpasang.splice(0).forEach((r) => r.bongkar()));
  const buka = () => {
    globalThis.__akses = { boleh: true, izin: {}, kemampuan: [] };
    const data = {
      kelas: { id: 30, nama_kelas: 'VII E', mapel: 'Fikih', jenis: 'NYATA', rapor: 'RDM' },
      siswa: [{ id: 1 }], lm: [{ id: 1, tp: [] }], nilai_tp: [], proyek: [], nilai_proyek: [], remedial: [], pertemuan: [], kehadiran: [],
    };
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      queryClient: klienTiruan(),
      useQuery: (o) => ({ data: o.queryKey.at(-1) === 'masukan' ? data : undefined, refetch: () => {} }),
      navigate: (ke) => globalThis.__navigasi?.push(ke),
    };
    const r = renderDangkal(m.halaman.default);
    terpasang.push(r);
    const pohon = () => r.render();
    const keTab = (v) => cariNama(pohon(), 'Tabs').props.onChange(null, v);
    keTab('rdm');
    return {
      keTab,
      pohon,
      tab: () => cariNama(pohon(), 'Tabs').props.value,
      terbuka: () => cariNama(pohon(), 'Dialog').props.open,
      tekan: (teks) => cariSemua(pohon(), (e) => e.props.onClick && e.props.children === teks)[0].props.onClick(),
      kotor: (n) => { cariNama(pohon(), 'RdmPanel').props.onKotor(n); pohon(); },
      tahan: () => cariNama(pohon(), 'DialogTinggalkan').props.tahan,
    };
  };
  const klikMenu = (alamat) => {
    document.closest = () => ({ href: `http://web.tiruan${alamat}`, target: '', hasAttribute: () => false });
    const peristiwa = Object.assign(new Event('click', { cancelable: true }), { button: 0 });
    document.dispatchEvent(peristiwa);
    return peristiwa.defaultPrevented;
  };

  it('bertanya dulu; "Tetap di sini" mempertahankan tab, "Buang dan pindah" meneruskan', () => {
    const p = buka();
    p.kotor(2);
    p.keTab('nilai');
    assert.deepEqual([p.tab(), p.terbuka()], ['rdm', true]);
    assert.ok(cariNama(p.pohon(), 'RdmPanel'), 'panel tidak dibongkar');
    p.tekan('Tetap di sini');
    assert.deepEqual([p.tab(), p.terbuka()], ['rdm', false]);
    p.tekan('Ubah di Struktur');
    assert.equal(p.terbuka(), true, 'jalan pindah lain di halaman yang sama ikut ditahan');
    p.tekan('Buang dan pindah');
    assert.deepEqual([p.tab(), p.terbuka()], ['struktur', false]);
  });

  it('"Semua kelas" ikut bertanya selama isian belum disimpan', () => {
    globalThis.__navigasi = [];
    const p = buka();
    p.kotor(1);
    p.tekan('Semua kelas');
    assert.deepEqual([globalThis.__navigasi, p.tahan().ditahan], [[], true]);
    p.tahan().tetap();
    assert.deepEqual([globalThis.__navigasi, p.tab(), p.tahan().ditahan], [[], 'rdm', false]);
    p.tekan('Semua kelas');
    p.tahan().tinggalkan();
    assert.deepEqual([globalThis.__navigasi, p.tahan().ditahan], [['/dashboard/guru-lad'], false]);
    p.kotor(0);
    p.tekan('Semua kelas');
    assert.deepEqual([globalThis.__navigasi.length, p.tahan().ditahan], [2, false]);
  });

  it('tautan menu samping dan buka kelas lain ditahan selama isian belum disimpan', () => {
    globalThis.__navigasi = [];
    const p = buka();
    assert.equal(klikMenu('/dashboard/guru-lad/profil'), false, 'tanpa isian tidak dicegat');
    p.kotor(2);
    assert.equal(klikMenu('/dashboard/guru-lad/profil'), true);
    assert.equal(p.tahan().ditahan, true);
    p.tahan().tetap();
    cariNama(p.pohon(), 'PanelSinkron').props.onBukaKelas(31);
    assert.deepEqual([globalThis.__navigasi, p.tahan().ditahan], [[], true]);
    p.tahan().tinggalkan();
    assert.deepEqual(globalThis.__navigasi, ['/dashboard/guru-lad/kelas/31']);
  });

  it('tombol kembali peramban ditahan; "Tinggalkan" mundur, atau ke beranda LAD bila tidak ada riwayat', () => {
    const mundur = [];
    window.history.go = (n) => mundur.push(n);
    globalThis.__navigasi = [];
    const p = buka();
    p.kotor(1);
    window.dispatchEvent(new Event('popstate'));
    assert.deepEqual([p.tahan().ditahan, mundur], [true, []]);
    p.tahan().tinggalkan();
    assert.deepEqual(mundur, [-2]);
    window.history.length = 2;
    const q = buka();
    q.kotor(1);
    window.dispatchEvent(new Event('popstate'));
    q.tahan().tinggalkan();
    window.history.length = 3;
    assert.equal(globalThis.__navigasi.at(-1), '/dashboard/guru-lad');
  });

  // Shallow render tidak menghitung tata letak: yang dijaga hanya gaya yang membuat bilah simpan bisa menempel.
  it('kartu kelas tidak menjadi wadah gulir, supaya bilah simpan menempel di bawah layar', () => {
    assert.equal(cariNama(buka().pohon(), 'KartuHalaman').props.sx.overflow, 'clip');
  });

  it('tanpa isian, dan dari tab lain, pindah langsung', () => {
    const p = buka();
    p.keTab('nilai');
    assert.deepEqual([p.tab(), p.terbuka()], ['nilai', false]);
    cariNama(p.pohon(), 'NilaiTpGrid').props.onKotor(3);
    p.keTab('ringkasan');
    assert.deepEqual([p.tab(), p.terbuka()], ['ringkasan', false]);
  });

  it('tab Rapor melaporkan jumlah isian nilai SAS dan pengaturan', () => {
    const laporan = [];
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      queryClient: klienTiruan(),
      useQuery: (o) => {
        const nama = String(o.queryKey.at(-1));
        const dasar = { isFetched: true, isFetchedAfterMount: true, refetch: () => {} };
        if (nama === 'rdm') return { ...dasar, data: { kelas: {}, murid: [], masalah: [], lembar: [] } };
        if (nama === 'nilai-sas') return { ...dasar, data: { nilai_sas: [] } };
        return { ...dasar, data: { status: 'tersinkron', catatan: null } };
      },
    };
    const r = renderDangkal(m.panel.default, {
      kelasId: '30', kelas: {}, kemampuan: [], onAksesBerubah: () => {}, onKotor: (n) => laporan.push(n),
    });
    cariNama(r.render(), 'NilaiSas').props.onKotor(2);
    cariNama(r.render(), 'PengaturanRdm').props.onKotor(1);
    r.render();
    assert.equal(laporan.at(-1), 3);
    r.bongkar();
    assert.equal(laporan.at(-1), 0);
  });
});

describe('galat simpan nilai SAS', () => {
  it('memakai istilah "murid", termasuk nama kolomnya', async () => {
    globalThis.__server = async () => {
      throw Object.assign(new Error('422'), {
        response: {
          status: 422,
          data: { msg: 'Isian tidak sah', galat: [{ kolom: 'sel[0].siswa_id', pesan: 'siswa tidak ditemukan di kelas ini', indeks: 0 }] },
        },
      });
    };
    globalThis.__uji = { queryClient: klienTiruan() };
    const r = renderDangkal(m.sas.default, {
      kelasId: '30', sas: { nilai_sas: [{ siswa_id: 1, nilai: null, terkunci: false }] }, petaMurid: new Map(), onKotor: () => {},
    });
    cariSemua(r.render(), (e) => e.props.inputProps?.['data-baris'] === 0)[0].props.onChange({ target: { value: '80' } });
    cariNama(r.render(), 'BilahSimpan').props.onSimpan();
    await tunggu();
    const teks = teksPohon(cariNama(r.render(), 'AlertOtomatis'));
    assert.ok(teks.includes('Sel 1, Murid: murid tidak ditemukan di kelas ini'), teks);
    assert.doesNotMatch(teks, /siswa/i);
  });
});
