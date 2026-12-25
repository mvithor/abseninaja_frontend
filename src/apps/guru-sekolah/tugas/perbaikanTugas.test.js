// Temuan tinjauan menu Tugas: isian nilai tidak hilang diam-diam, saringan kelas, muat ulang daftar murid, fokus,
// konfirmasi terbit, dan catatan murid yang belum mengumpulkan. Semua nama karangan.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x', search: '' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
    scrollTo: () => {},
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    {
      rincian: 'src/views/apps/guru-sekolah/TugasRincianPage.jsx',
      daftar: 'src/views/apps/guru-sekolah/TugasPage.jsx',
      nilai: 'src/views/apps/guru-sekolah/TugasNilaiPage.jsx',
      lembar: 'src/apps/guru-sekolah/tugas/LembarNilai.jsx',
      pengumpulan: 'src/apps/guru-sekolah/tugas/DaftarPengumpulan.jsx',
      formulir: 'src/apps/guru-sekolah/tugas/FormulirTugas.jsx',
      isian: 'src/apps/guru-sekolah/penilaian-bersama/useIsianNilai.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default {};',
        'penilaian-bersama/apiPenilaian$': 'export const buatApiPenilaian = () => globalThis.__apiUji;',
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = async (o) => globalThis.__unggahUji?.(o);',
        useSchoolTimezone: 'export const useSchoolTimezone = () => "Asia/Jayapura";',
      },
    },
  );
});

const tunggu = () => new Promise((r) => { setTimeout(r, 0); });
const tombol = (pohon, teks) => cariSemua(pohon, (e) => e.type === 'button' && teksPohon(e).startsWith(teks))[0] ?? null;

/** Penahan isian tiruan: seperti `useTahanPergi` selagi ada isian, pindah yang dipicu kode ditahan. */
const tahanPindah = () => {
  const ditahan = [];
  const dengar = (e) => { e.preventDefault(); ditahan.push(e.detail.lanjut); };
  window.addEventListener('abseninaja:pindah', dengar);
  return { ditahan, lepas: () => window.removeEventListener('abseninaja:pindah', dengar) };
};

const barisDaftar = (id, offering, kelas, [kumpul, dinilai], lain = {}) => ({
  id, offering_id: offering, judul: 'Latihan', kategori_tugas: 'HARIAN', status: 'PUBLISHED', submission_mode: 'FILE', target_mode: 'FULL_CLASS',
  due_at: null, max_score: 100, jadwal: { mata_pelajaran: 'Mapel', mata_pelajaran_id: 1, kelas },
  metrics: { submissions_submitted: kumpul, submissions_graded: dinilai }, ...lain,
});

const tugasRinci = (lain = {}) => ({
  id: 't-1', status: 'PUBLISHED', judul: 'Latihan', offering_id: 'o-1', submission_mode: 'FILE', jadwal: { mapel: 'Mapel', kelas: 'IX A' },
  metrics: { submissions_submitted: 3, submissions_graded: 0 }, lampiran: [], ...lain,
});

const murid = (id, nama, lain = {}) => ({ siswa_id: id, nama, score: null, feedback: null, submitted_at: '2026-12-20T01:00:00.000Z', lampiran: [], ...lain });
const ROSTER = {
  data: { tugas: { id: 't-1', status: 'PUBLISHED', submission_mode: 'FILE', maks: 100, kkm: 75, judul: 'Latihan' }, roster: [murid('a', 'Murid A'), murid('b', 'Murid B')] },
  meta: {},
};

let jalan;
let invalid;
let muatRoster;
let simpan;
beforeEach(() => {
  jalan = [];
  invalid = [];
  muatRoster = [];
  simpan = [];
  globalThis.__apiUji = {
    simpanNilaiTugas: async (badan) => { simpan.push(badan); return { summary: { updated: 1, invalid: 0 } }; },
  };
});

const lingkungan = ({ tugas = tugasRinci(), daftar = [], roster = ROSTER, params = { id: 't-1' }, extra = {} } = {}) => {
  const rincian = { data: tugas, isError: false, refetch: async () => {} };
  const semua = { data: daftar, isError: false, refetch: () => {} };
  const nilaiRoster = { data: roster, dataUpdatedAt: 1, isError: false, isLoading: false, refetch: async () => { muatRoster.push(1); } };
  globalThis.__uji = {
    state: { user: { userId: 7 } },
    searchParams: [new URLSearchParams(params), () => {}],
    location: { pathname: '/x', search: '' },
    navigate: (ke, opsi) => jalan.push([ke, opsi]),
    queryClient: { invalidateQueries: (o) => invalid.push(o), removeQueries: () => {} },
    useQuery: (o) => {
      if (o.queryKey[0] === 'guru-tugas-rincian') return rincian;
      if (o.queryKey[0] === 'guru-tugas-roster') return nilaiRoster;
      if (o.queryKey[0] === 'guru-tugas-jadwal') return { data: extra.jadwal, isError: false, refetch: () => {} };
      return semua;
    },
  };
};

const propsPengumpulan = (lain = {}) => ({
  api: globalThis.__apiUji, userId: 7, tugasId: 't-1', kertas: false, sasaranMurid: false, kkm: 75, zona: 'Asia/Jakarta', kelas: 'IX A', onBuka: () => {}, ...lain,
});

describe('rincian: pindah dari tombol halaman melewati penahan isian', () => {
  const kasus = [
    ['Beri nilai', tugasRinci(), '/dashboard/guru-sekolah/tugas/nilai?tugas=t-1'],
    ['Ubah tugas', tugasRinci(), '/dashboard/guru-sekolah/tugas/form?id=t-1'],
    ['Salin ke tugas baru', tugasRinci(), '/dashboard/guru-sekolah/tugas/form?salin=t-1'],
    ['Lanjutkan draf', tugasRinci({ status: 'DRAFT' }), '/dashboard/guru-sekolah/tugas/form?id=t-1'],
  ];
  for (const [teks, tugas, tujuan] of kasus) {
    it(teks, () => {
      lingkungan({ tugas });
      const layar = renderDangkal(m.rincian.default);
      const p = tahanPindah();
      tombol(layar.render(), teks).props.onClick();
      p.lepas();
      assert.equal(jalan.length, 0, 'tidak berpindah selagi ditahan');
      assert.equal(p.ditahan.length, 1);
      p.ditahan[0]();
      assert.equal(jalan[0][0], tujuan);
    });
  }

  it('Beri nilai tugas kertas yang berpindah kelas, dan Arsipkan', () => {
    const tugas = tugasRinci({ submission_mode: 'TEXT', metrics: { submissions_submitted: 0, submissions_graded: 0 } });
    lingkungan({ tugas, daftar: [barisDaftar('t-1', 'o-1', 'IX A', [0, 0], { submission_mode: 'TEXT' }), barisDaftar('t-2', 'o-2', 'IX B', [2, 0], { submission_mode: 'TEXT' })] });
    const layar = renderDangkal(m.rincian.default);
    const p = tahanPindah();
    tombol(layar.render(), 'Beri nilai').props.onClick();
    tombol(layar.render(), 'Arsipkan').props.onClick();
    p.lepas();
    assert.equal(jalan.length, 0);
    assert.equal(p.ditahan.length, 2);
    assert.equal(cariSemua(layar.render(), (e, n) => n === 'DialogLaporan' && e.props.judul === 'Arsipkan tugas?' && e.props.buka).length, 0);
    p.ditahan[0]();
    assert.match(jalan[0][0], /rincian\?id=t-2$/);
  });

  it('isian nilai yang belum disimpan benar-benar menahan "Salin ke tugas baru"', () => {
    lingkungan();
    const isi = renderDangkal(m.pengumpulan.default, propsPengumpulan());
    cariSemua(isi.render(), (e, n) => n === 'KotakNilai')[0].props.onUbah('80');
    isi.render();
    const layar = renderDangkal(m.rincian.default);
    tombol(layar.render(), 'Salin ke tugas baru').props.onClick();
    assert.equal(jalan.length, 0);
    const { tahan } = cariNama(isi.render(), 'DialogNilai').props.isian;
    assert.equal(tahan.ditahan, true);
    tahan.tinggalkan();
    assert.match(jalan[0][0], /form\?salin=t-1$/);
    isi.bongkar();
  });
});

const pasangLembar = (lain = {}) => {
  const maju = [];
  const mundur = [];
  const props = {
    api: globalThis.__apiUji, userId: 7, tugasId: 't-1', siswaId: 'b', nomor: 2, jumlah: 2, kembali: { ke: '/x', teks: 'Daftar tugas' }, zona: 'Asia/Jakarta',
    onAntre: () => {}, onMaju: (x) => maju.push(x), onMundur: () => mundur.push(1), onKertas: () => {}, ...lain,
  };
  const layar = renderDangkal(m.lembar.default, props);
  const kotak = () => cariNama(layar.render(), 'KotakNilai').props;
  const dialog = () => cariSemua(layar.render(), (e, n) => n === 'DialogTinggalkan')[0].props.tahan;
  return { layar, kotak, dialog, maju, mundur, props };
};

describe('menilai satu murid: isian tidak dibuang diam-diam', () => {
  for (const [teks, hasil] of [['Murid sebelumnya', (r) => r.mundur.length], ['Lewati', (r) => r.maju.length]]) {
    it(teks, () => {
      lingkungan();
      const r = pasangLembar();
      r.kotak().onUbah('82');
      tombol(r.layar.render(), teks).props.onClick();
      assert.equal(hasil(r), 0, 'ditahan');
      assert.equal(r.dialog().ditahan, true);
      r.dialog().tetap();
      assert.equal(r.dialog().ditahan, false);
      assert.equal(r.kotak().value, '82');
      tombol(r.layar.render(), teks).props.onClick();
      r.dialog().tinggalkan();
      assert.equal(hasil(r), 1);
      assert.equal(r.kotak().value, '');
      r.layar.bongkar();
    });

    it(`${teks} tanpa isian langsung jalan`, () => {
      lingkungan();
      const r = pasangLembar();
      tombol(r.layar.render(), teks).props.onClick();
      assert.equal(hasil(r), 1);
      assert.equal(r.dialog().ditahan, false);
      r.layar.bongkar();
    });
  }
});

describe('daftar tugas disaring per kelas', () => {
  const DAFTAR = [barisDaftar('t-1', 'o-1', 'IX A', [2, 0]), barisDaftar('t-2', 'o-2', 'IX B', [5, 5])];

  it('kartu, hitungan, kelompok, dan tujuan tombol milik kelas itu', () => {
    lingkungan({ daftar: DAFTAR, params: { offering: 'o-2', k: 'jalan' } });
    const pohon = renderDangkal(m.daftar.default).render();
    const kisi = cariNama(pohon, 'DaftarTugas').props;
    assert.deepEqual(kisi.grup.map((g) => [g.baris.map((t) => t.id), g.perlu, g.dinilai, g.kelompok]), [[['t-2'], 0, 5, 'jalan']]);
    assert.deepEqual(cariSemua(pohon, (e) => e.type === 'em').map((e) => e.props.children), [0, 1, 0, 0]);
    kisi.onRincian(kisi.grup[0]);
    kisi.onNilai(kisi.grup[0]);
    assert.deepEqual(jalan.map(([ke]) => ke.split('=')[1]), ['t-2', 't-2']);
  });

  it('kelas tanpa tugas tetap menampilkan saringan, bukan "Belum ada tugas"', () => {
    lingkungan({ daftar: DAFTAR, params: { offering: 'o-9' } });
    const pohon = renderDangkal(m.daftar.default).render();
    assert.ok(cariNama(pohon, 'Dropdown'));
    assert.equal(cariNama(pohon, 'Kosongan').props.judul, 'Tidak ada tugas yang cocok');
  });
});
