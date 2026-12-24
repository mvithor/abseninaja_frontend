// Sambungan layar tab "Rapor (RDM)": urutan baca, tab per kelas, pengaturan, dan nilai SAS.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal,
} from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
  const server = 'export default { get: (u) => globalThis.__server("get", u), put: (u, b) => globalThis.__server("put", u, b), post: (u, b) => globalThis.__server("post", u, b) };';
  m = await muatModulUji(
    {
      panel: 'src/apps/guru-lad/rdm/RdmPanel.jsx',
      sas: 'src/apps/guru-lad/rdm/NilaiSas.jsx',
      pengaturan: 'src/apps/guru-lad/rdm/PengaturanRdm.jsx',
      halaman: 'src/views/apps/guru-lad/LadKelas.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': server,
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = () => {};',
        '(^|/)useAksesLad$': 'export default () => globalThis.__akses;',
        '^react-router$': `export const Link = () => null; export const useNavigate = () => () => {}; export const useParams = () => ({ kelasId: '30' });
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
  const kueri = (sudahSegar) => {
    const opsi = {};
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      queryClient: klienTiruan(),
      useQuery: (o) => {
        const nama = String(o.queryKey.at(-1) === '30' ? o.queryKey[0] : o.queryKey.at(-1));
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
  const pasang = (balas = async () => ({ data: {} })) => {
    const kiriman = [];
    const klien = klienTiruan();
    globalThis.__uji = { queryClient: klien };
    globalThis.__server = async (metode, url, badan) => { kiriman.push({ metode, url, badan }); return balas(); };
    const r = renderDangkal(m.sas.default, {
      kelasId: '30',
      sas: { penilaian_tertaut: 1, nilai_sas: [{ siswa_id: 1, nilai: 80, terkunci: true }, { siswa_id: 2, nilai: null, terkunci: false }] },
      petaMurid: new Map([[1, { nama: 'Dimas', nisn: '01' }], [2, { nama: 'Sari', nisn: null }]]),
      onKotor: () => {},
    });
    const isian = () => cariSemua(r.render(), (e) => e.props.inputProps?.['data-baris'] !== undefined);
    const bilah = () => cariNama(r.render(), 'BilahSimpan').props;
    return { r, isian, bilah, kiriman, klien };
  };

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
});
