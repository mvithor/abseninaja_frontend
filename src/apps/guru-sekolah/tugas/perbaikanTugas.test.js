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
      segar: 'src/apps/guru-sekolah/penilaian-bersama/segarBaca.js',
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

const BIDANG = { angka: 'score', catatan: 'feedback' };
const bentrok409 = (konflik) => Object.assign(new Error('x'), { response: { status: 409, data: { kode: 'NILAI_BERBEDA', konflik }, headers: {} } });
const tekan = (layar, teks) => tombol(layar.render(), teks).props.onClick();
const isianDari = (layar) => cariNama(layar.render(), 'DialogNilai').props.isian;
const selesaikan = async (layar) => { await tunggu(); layar.render(); };

describe('bentrok dengan angka yang sama', () => {
  it('tidak mengirim apa pun, angka tersimpan tetap tampil, dan daftar dimuat ulang', async () => {
    lingkungan();
    const kirim = [];
    const muat = [];
    let nilai;
    const opsi = {
      murid: [{ id: 'a', nama: 'Murid A', angka: null, catatan: null }], versi: 1, maks: 100, bidang: BIDANG, muatUlang: () => muat.push(1),
      kirim: async (badan) => { kirim.push(badan); throw bentrok409([{ siswa_id: 'a', score: 85, feedback: null }]); },
    };
    const layar = renderDangkal(() => { nilai = m.isian.default(opsi); return null; });
    nilai.ubahAngka('a', '85');
    layar.render();
    await nilai.simpan();
    layar.render();
    await nilai.pakaiIsianSaya();
    layar.render();
    assert.equal(kirim.length, 1);
    assert.equal(muat.length, 1);
    assert.equal(nilai.murid[0].isiAngka, '85');
    assert.equal(nilai.kotor, false);
    assert.equal(nilai.hasil.sudahSama, true);
    layar.bongkar();
  });

  it('menilai satu murid maju ke murid berikutnya', async () => {
    lingkungan();
    globalThis.__apiUji.simpanNilaiTugas = async () => { throw bentrok409([{ siswa_id: 'b', score: 85, feedback: null }]); };
    const r = pasangLembar();
    r.kotak().onUbah('85');
    tekan(r.layar, 'Simpan dan lanjut');
    await isianDari(r.layar).lanjutSimpan();
    await selesaikan(r.layar);
    assert.equal(r.maju.length, 0);
    await isianDari(r.layar).pakaiIsianSaya();
    await selesaikan(r.layar);
    assert.deepEqual(r.maju.map((x) => x.kunci), ['t-1:b']);
    r.layar.bongkar();
  });
});

describe('bentrok bidang campuran: angka sama dengan server, catatan berbeda', () => {
  const tersimpan = [{ siswa_id: 'b', score: 85, feedback: 'Cukup' }];

  it('menilai satu murid: angkanya tetap dihitung, tampil lagi saat mundur, dan peringatan nilai pertama tidak muncul ulang', async () => {
    lingkungan();
    globalThis.__apiUji.simpanNilaiTugas = async (badan) => {
      simpan.push(badan);
      if (simpan.length === 1) throw bentrok409(tersimpan);
      return { summary: { updated: 1, invalid: 0 } };
    };
    const r = pasangLembar();
    r.kotak().onUbah('85');
    cariSemua(r.layar.render(), (e) => e.type === 'textarea')[0].props.onChange({ target: { value: 'Bagus' } });
    tekan(r.layar, 'Simpan dan lanjut');
    await isianDari(r.layar).lanjutSimpan();
    await selesaikan(r.layar);
    await isianDari(r.layar).pakaiIsianSaya();
    await selesaikan(r.layar);
    assert.deepEqual(simpan[1].entries, [{ siswa_id: 'b', feedback: 'Bagus' }]);
    assert.deepEqual(r.maju.map((x) => x.kunci), ['t-1:b']);
    assert.equal(r.kotak().value, '85');

    r.layar.render({ ...r.props, siswaId: 'a' });
    const patok = cariSemua(r.layar.render(), (e) => e.type === 'dl')[0];
    assert.match(teksPohon(patok), /Rata-rata kelas85Sudah dinilai1 murid/);
    r.kotak().onUbah('90');
    tekan(r.layar, 'Simpan dan lanjut');
    assert.equal(isianDari(r.layar).tanya, false);
    await selesaikan(r.layar);
    assert.equal(simpan.length, 3);
    r.layar.bongkar();
  });

  it('sebagian murid sama, sisanya gagal terkirim: angka yang sudah tersimpan tidak menjadi kosong', async () => {
    lingkungan();
    let nilai;
    let ke = 0;
    const opsi = {
      murid: [{ id: 'a', nama: 'Murid A', angka: null, catatan: null }, { id: 'b', nama: 'Murid B', angka: null, catatan: null }],
      versi: 1, maks: 100, bidang: BIDANG,
      kirim: async () => {
        ke += 1;
        if (ke === 1) throw bentrok409([{ siswa_id: 'a', score: 85, feedback: null }, { siswa_id: 'b', score: 60, feedback: null }]);
        throw new Error('putus');
      },
    };
    const layar = renderDangkal(() => { nilai = m.isian.default(opsi); return null; });
    nilai.ubahAngka('a', '85');
    nilai.ubahAngka('b', '70');
    layar.render();
    await nilai.simpan();
    layar.render();
    await nilai.pakaiIsianSaya();
    layar.render();
    assert.deepEqual(nilai.murid.map((x) => x.isiAngka), ['85', '70']);
    assert.equal(nilai.jumlahBerubah, 1);
    assert.equal(nilai.hasil.jenis, 'galat');
    layar.bongkar();
  });
});

describe('daftar tugas sesudah menilai dari menu lain', () => {
  it('bacaan yang sudah ditulisi dibuang saat dibuka dan langsung dianggap basi', async () => {
    lingkungan();
    const dibuang = [];
    globalThis.__uji.queryClient.removeQueries = (f) => dibuang.push(f);
    let opsi;
    const semula = globalThis.__uji.useQuery;
    globalThis.__uji.useQuery = (o) => { if (o.queryKey[2] === 'semua') opsi = o; return semula(o); };
    renderDangkal(m.daftar.default).render();
    assert.deepEqual(dibuang.map((f) => f.queryKey), [['guru-tugas', 7, 'semua']]);

    const bacaan = { queryKey: ['guru-tugas', 7, 'semua'], getObserversCount: () => 0, state: { dataUpdatedAt: Date.now() + 1 } };
    assert.equal(opsi.staleTime(bacaan), 60_000);
    assert.equal(dibuang[0].predicate(bacaan), false);
    const lama = { ...bacaan, state: { dataUpdatedAt: 1 } };
    m.segar.catatTulis('tugas');
    assert.equal(opsi.staleTime(lama), 0);
    assert.equal(dibuang[0].predicate(lama), true);
  });
});

describe('menilai satu murid: satu simpanan tidak memuat ulang daftar kelas', () => {
  const simpanSatu = async (r, angka) => {
    r.kotak().onUbah(angka);
    tekan(r.layar, 'Simpan dan lanjut');
    const isian = isianDari(r.layar);
    if (isian.tanya) await isian.lanjutSimpan();
    await selesaikan(r.layar);
  };

  it('tanpa GET roster, dan peringatan nilai pertama hanya sekali', async () => {
    lingkungan();
    const r = pasangLembar();
    await simpanSatu(r, '80');
    r.layar.render({ ...r.props, siswaId: 'a' });
    r.kotak().onUbah('90');
    tekan(r.layar, 'Simpan dan lanjut');
    assert.equal(isianDari(r.layar).tanya, false);
    await selesaikan(r.layar);
    assert.deepEqual([simpan.length, muatRoster.length, r.maju.length], [2, 0, 2]);
    r.layar.bongkar();
  });

  it('murid yang dilewati server tetap memuat ulang daftar dan tidak maju', async () => {
    lingkungan();
    globalThis.__apiUji.simpanNilaiTugas = async () => ({ summary: { updated: 0, invalid: 1 }, results: [{ siswa_id: 'b', status: 'invalid' }] });
    const r = pasangLembar();
    await simpanSatu(r, '80');
    assert.deepEqual([muatRoster.length, r.maju.length], [1, 0]);
    r.layar.bongkar();
  });

  it('catatan yang tampil sesudah simpan dipangkas seperti di server, jadi simpan berikutnya menyebut isi tersimpan', async () => {
    lingkungan();
    const r = pasangLembar();
    const catatan = () => cariSemua(r.layar.render(), (e) => e.type === 'textarea')[0].props;
    catatan().onChange({ target: { value: 'Rapi ' } });
    await simpanSatu(r, '80');
    assert.equal(catatan().value, 'Rapi');
    catatan().onChange({ target: { value: 'Rapi sekali' } });
    tekan(r.layar, 'Simpan dan lanjut');
    await selesaikan(r.layar);
    assert.deepEqual(simpan[1].sebelumnya, [{ siswa_id: 'b', feedback: 'Rapi' }]);
    r.layar.bongkar();
  });

  it('fokus sampai ke kotak murid berikutnya walau kotaknya sempat mati', async () => {
    lingkungan();
    window.matchMedia = () => ({ matches: true });
    let lepas;
    globalThis.__apiUji.simpanNilaiTugas = () => new Promise((selesai) => { lepas = selesai; });
    const r = pasangLembar();
    const fokus = [];
    cariSemua(r.layar.render(), (e) => e.type === 'section' && e.props.className === 'kt tg-isn')[0].props.ref.current = {
      querySelector: () => ({ focus: () => fokus.push('fokus'), select: () => {} }),
    };
    r.kotak().onUbah('80');
    tekan(r.layar, 'Simpan dan lanjut');
    const kirim = isianDari(r.layar).lanjutSimpan();
    r.layar.render({ ...r.props, siswaId: 'a' });
    assert.equal(r.kotak().disabled, true);
    assert.equal(fokus.length, 0);
    lepas({ summary: { updated: 1, invalid: 0 } });
    await kirim;
    await selesaikan(r.layar);
    assert.equal(r.kotak().disabled, false);
    assert.equal(fokus.length, 1);
    delete window.matchMedia;
    r.layar.bongkar();
  });
});

describe('rincian sesudah simpan nilai', () => {
  it('rincian dimuat ulang, daftar tugas hanya ditandai usang', async () => {
    lingkungan();
    const layar = renderDangkal(m.pengumpulan.default, propsPengumpulan());
    cariSemua(layar.render(), (e, n) => n === 'KotakNilai')[0].props.onUbah('80');
    cariNama(layar.render(), 'BilahSimpan').props.onSimpan();
    await isianDari(layar).lanjutSimpan();
    assert.deepEqual(invalid, [
      { queryKey: ['guru-tugas-rincian', 7, 't-1'] },
      { queryKey: ['guru-tugas', 7], refetchType: 'none' },
    ]);
    layar.bongkar();
  });

  it('hitungan "Beri nilai" dan kunci ubah mengikuti rincian, bukan daftar yang usang', () => {
    lingkungan({
      tugas: tugasRinci({ metrics: { submissions_submitted: 3, submissions_graded: 3 } }),
      daftar: [barisDaftar('t-1', 'o-1', 'IX A', [3, 0]), barisDaftar('t-2', 'o-2', 'IX B', [2, 0])],
    });
    const pohon = renderDangkal(m.rincian.default).render();
    assert.equal(teksPohon(tombol(pohon, 'Beri nilai')), 'Beri nilai (2)');
    assert.equal(tombol(pohon, 'Ubah tugas').props.disabled, true);
    assert.equal(tombol(pohon, 'Arsipkan').props.disabled, true);
  });
});

describe('formulir: konfirmasi terbit tidak dilompati', () => {
  const AWAL = {
    offeringIds: ['o-1', 'o-2'], judul: 'Latihan', instruksi: '', kategori: 'HARIAN', sifat: '', kkm: '', jenisSoal: '',
    mode: 'FILE', maksLampiran: '3', tenggat: '2026-12-30', terlambat: false, batasTerlambat: '', nilaiMaks: '', sasaran: 'FULL_CLASS', murid: [],
  };
  const KELAS = [{ offeringId: 'o-1', kelas: 'IX A', mapelId: '1', mapel: 'Mapel' }, { offeringId: 'o-2', kelas: 'IX B', mapelId: '1', mapel: 'Mapel' }];
  const terbuka = (layar) => cariSemua(layar.render(), (e, n) => n === 'DialogLaporan' && e.props.judul === 'Terbitkan tugas?')[0].props.buka;

  const pasang = () => {
    const terbit = [];
    globalThis.__uji = { queryClient: { invalidateQueries: () => {}, removeQueries: () => {} }, useQuery: () => ({ data: undefined, error: null }) };
    const api = {
      buatTugas: async (d) => {
        if (d.offering_id === 'o-2') throw new Error('putus');
        return { data: { id: 't-1', status: 'DRAFT' } };
      },
      terbitkanTugas: async (id) => { terbit.push(id); return { data: { id, status: 'PUBLISHED' } }; },
    };
    const layar = renderDangkal(m.formulir.default, { api, userId: 7, hariIni: '2026-12-24', awal: AWAL, mode: 'baru', kelasList: KELAS, onSelesai: () => {} });
    return { layar, terbit };
  };

  it('draf yang tersimpan sebagian: tombol tetap "Terbitkan" dan membuka konfirmasi', async () => {
    const { layar, terbit } = pasang();
    await tekan(layar, 'Simpan draf');
    await tunggu();
    assert.equal(tombol(layar.render(), 'Coba terbitkan lagi'), null);
    await tekan(layar, 'Terbitkan');
    assert.equal(terbuka(layar), true);
    assert.equal(terbit.length, 0);
  });

  it('terbit yang sudah dikonfirmasi dan gagal sebagian: dicoba lagi tanpa konfirmasi, sampai guru menyimpan draf', async () => {
    const { layar } = pasang();
    await tekan(layar, 'Terbitkan');
    await cariSemua(layar.render(), (e) => e.type === 'button' && e.props.className === 'btn-p tg-ya')[0].props.onClick();
    await tunggu();
    assert.ok(tombol(layar.render(), 'Coba terbitkan lagi'));
    await tekan(layar, 'Simpan draf');
    await tunggu();
    assert.equal(tombol(layar.render(), 'Coba terbitkan lagi'), null);
  });
});

describe('catatan untuk murid yang belum mengumpulkan', () => {
  const roster = { ...ROSTER, data: { ...ROSTER.data, roster: [murid('a', 'Murid A'), murid('b', 'Murid B', { submitted_at: null, feedback: 'Susulan' }), murid('c', 'Murid C', { submitted_at: null })] } };

  it('dicatat langsung di baris; yang mengumpulkan tetap lewat "Buka"', () => {
    lingkungan({ roster });
    const layar = renderDangkal(m.pengumpulan.default, propsPengumpulan());
    const label = () => cariSemua(layar.render(), (e) => e.type === 'button' && e.props.className === 'bt tolak').map((e) => e.props['aria-label']);
    assert.deepEqual(label(), ['Buka jawaban Murid A', 'Ubah catatan Murid B', 'Catatan Murid C']);
    tekan({ render: () => cariSemua(layar.render(), (e) => e.props['aria-label'] === 'Catatan Murid C')[0] }, 'Catatan');
    cariSemua(layar.render(), (e) => e.type === 'textarea')[0].props.onChange({ target: { value: 'Belum menyerahkan' } });
    assert.equal(isianDari(layar).jumlahBerubah, 1);
    layar.bongkar();
  });
});

describe('kerapian rincian', () => {
  const kotak = (layar) => cariSemua(layar.render(), (e, n) => n === 'KotakNilai')[0].props;
  const tandaKktp = (layar) => cariSemua(layar.render(), (e) => e.type === 'small' && e.props.children === 'Di bawah KKTP').length;

  it('nilai di bawah KKTP diberi teks, dan angka tidak sah mematikan tombol Simpan', () => {
    lingkungan();
    const layar = renderDangkal(m.pengumpulan.default, propsPengumpulan());
    assert.equal(tandaKktp(layar), 0);
    kotak(layar).onUbah('60');
    assert.equal(tandaKktp(layar), 1);
    assert.equal(cariNama(layar.render(), 'BilahSimpan').props.mati, false);
    kotak(layar).onUbah('900');
    assert.equal(cariNama(layar.render(), 'BilahSimpan').props.mati, true);
    layar.bongkar();
  });

  it('draf tetap menyebut sasarannya', () => {
    for (const [targeted, sasaran] of [[true, /Sasaran: murid tertentu\./], [false, /Sasaran: satu kelas\./]]) {
      lingkungan({ tugas: tugasRinci({ status: 'DRAFT', is_targeted: targeted }) });
      assert.match(teksPohon(cariSemua(renderDangkal(m.rincian.default).render(), (e) => e.type === 'p' && e.props.className === 'tg-ket')), sasaran);
    }
  });
});

describe('ringkasan antrean hanya menghitung simpanan baru', () => {
  const pasang = () => {
    lingkungan({ daftar: [barisDaftar('t-1', 'o-1', 'IX A', [3, 1])], params: { tugas: 't-1' } });
    const antrean = cariNama(renderDangkal(m.nilai.default).render(), 'Antrean');
    const layar = renderDangkal(antrean.type, antrean.props);
    const lembar = () => cariNama(layar.render(), 'LembarNilai').props;
    const isi = (id, lain = {}) => ({ id, submitted_at: 'x', angka: null, ...lain });
    lembar().onAntre([isi('a'), isi('b'), isi('c')], { judul: 'Latihan' });
    const selesai = () => [
      teksPohon(cariSemua(layar.render(), (e) => e.type === 'b')),
      teksPohon(cariSemua(layar.render(), (e) => e.type === 'p')),
    ];
    return { lembar, selesai };
  };

  it('dilewati yang sudah bernilai dan lanjut tanpa perubahan tidak dihitung apa pun', () => {
    const r = pasang();
    r.lembar().onMaju({});
    r.lembar().onMaju({ lewati: true, kunci: 't-1:b' });
    r.lembar().onMaju({ kunci: 't-1:c' });
    const [judul, rincian] = r.selesai();
    assert.equal(judul, '1 jawaban sudah dinilai');
    assert.match(rincian, /^1 dilewati dan masih menunggu\./);
  });

  it('yang dilewati lalu dinilai tidak lagi terhitung menunggu', () => {
    const r = pasang();
    r.lembar().onMaju({ lewati: true, kunci: 't-1:a' });
    r.lembar().onMundur();
    r.lembar().onMaju({ kunci: 't-1:a' });
    r.lembar().onMaju({});
    r.lembar().onMaju({});
    const [judul, rincian] = r.selesai();
    assert.equal(judul, '1 jawaban sudah dinilai');
    assert.doesNotMatch(rincian, /dilewati/);
  });

  it('Lewati dan "Simpan dan lanjut" tanpa perubahan pada murid bernilai tidak mengirim kunci', () => {
    const roster = { ...ROSTER, data: { ...ROSTER.data, roster: [murid('b', 'Murid B', { score: 80 })] } };
    lingkungan({ roster });
    const r = pasangLembar();
    tekan(r.layar, 'Lewati');
    tekan(r.layar, 'Simpan dan lanjut');
    assert.deepEqual(r.maju, [{}, {}]);
    r.layar.bongkar();
  });
});

describe('batas ketuntasan dari TP (kkm_berlaku)', () => {
  const dariTp = { kkm: 70, kkm_berlaku: 75, kkm_sumber: 'TP', kktp_tp: [{ kode: '1.1', kktp: 75 }] };
  const dengan = (tugas) => ({ ...ROSTER, data: { ...ROSTER.data, tugas: { ...ROSTER.data.tugas, ...tugas } } });
  const teksLembar = (r) => teksPohon(r.layar.render());

  it('menilai satu murid: tanda, angka KKTP, dan keterangannya memakai batas yang berlaku', () => {
    lingkungan({ roster: dengan(dariTp) });
    const r = pasangLembar();
    r.kotak().onUbah('72');
    assert.equal(r.kotak().kktp, 75);
    assert.match(teksLembar(r), /Di bawah KKTP 75\./);
    assert.match(teksLembar(r), /Batas 75 dari KKTP TP 1\.1/);
    r.layar.bongkar();
  });

  it('tidak ada batas (null): tanpa tanda tuntas atau belum tuntas', () => {
    lingkungan({ roster: dengan({ kkm: 70, kkm_berlaku: null, kkm_sumber: null }) });
    const r = pasangLembar();
    r.kotak().onUbah('10');
    assert.equal(r.kotak().kktp, null);
    assert.doesNotMatch(teksLembar(r), /Di bawah KKTP|mencapai KKTP/);
    r.layar.bongkar();
  });

  it('rincian menampilkan batas yang berlaku beserta asalnya dan meneruskannya ke daftar; Ubah tugas tidak disentuh', () => {
    lingkungan({ tugas: tugasRinci(dariTp) });
    const pohon = renderDangkal(m.rincian.default).render();
    assert.match(teksPohon(pohon), /Batas tuntas \(KKTP\)Batas 75 dari KKTP TP 1\.1/);
    assert.equal(cariNama(pohon, 'DaftarPengumpulan').props.kkm, 75);
    lingkungan({ tugas: tugasRinci({ kkm: 70, kkm_berlaku: null }) });
    const kosong = renderDangkal(m.rincian.default).render();
    assert.doesNotMatch(teksPohon(kosong), /Batas tuntas/);
    assert.equal(cariNama(kosong, 'DaftarPengumpulan').props.kkm, null);
  });
});

