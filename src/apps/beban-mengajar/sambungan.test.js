// Sambungan layar Beban Mengajar: kueri, keadaan memuat, belum tersedia, galat, ganti akun, tautan per peran, pencarian.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../utils/ujiKomponen.js';
import { saringGuru } from './saringGuru.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      halaman: 'src/apps/beban-mengajar/HalamanBebanMengajar.jsx',
      daftar: 'src/apps/beban-mengajar/DaftarGuru.jsx',
    },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };' } },
  );
});

const semua = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);

/** Merender layar sampai isi `LayarBeban`, dengan jawaban per kueri (`data` atau `semester`). */
function layar(peran, { data = {}, semester = {}, userId = 7 } = {}) {
  const opsi = [];
  globalThis.__uji = {
    state: { user: { userId } },
    queryClient: null,
    useQuery: (o) => {
      opsi.push(o);
      return { isError: false, data: undefined, ...(o.queryKey[3] === 'data' ? data : semester) };
    },
  };
  const luar = renderDangkal(m.halaman.default, { peran }).render();
  const r = renderDangkal(luar.type, luar.props);
  return {
    opsi, r, pohon: r.render(), kunciPasang: luar.key,
  };
}

const galat = (jenis, lain = {}) => ({
  isError: true, error: { info: { jenis, pesan: `pesan ${jenis}`, bisaCobaLagi: true, ...lain } }, refetch: () => 'ulang',
});

const DATA = {
  semester: { id: 's1', label: 'Ganjil 2026/2027', tidakAktif: false },
  ringkasan: { jumlahGuru: 2, totalJp: 4, guruTanpaJam: 1, tanpaPengampu: 0, tanpaJadwal: 0 },
  guru: [], tanpaPengampu: [], tanpaJadwal: [],
};

describe('layar', () => {
  it('satu kueri isi dan satu daftar semester, keduanya berkunci akun', () => {
    const { opsi } = layar('waka-kurikulum');
    assert.deepEqual(opsi.slice(0, 2).map((o) => o.queryKey), [
      ['beban-mengajar', 7, 'waka-kurikulum', 'semester'],
      ['beban-mengajar', 7, 'waka-kurikulum', 'data', null],
    ]);
    assert.ok(opsi.every((o) => o.retry === false && o.enabled === true));
  });

  it('ganti akun memasang ulang layar dan memakai kunci lain', () => {
    const a = layar('waka-kurikulum', { userId: 7 });
    const b = layar('waka-kurikulum', { userId: 8 });
    assert.notEqual(a.kunciPasang, b.kunciPasang);
    assert.equal(b.opsi[0].queryKey[1], 8);
  });

  it('memilih semester membuat kunci baru', () => {
    const h = layar('admin-sekolah', { semester: { data: [{ id: 's1', label: 'A', aktif: true }, { id: 's2', label: 'B', aktif: false }] } });
    cariSemua(h.pohon, (el) => el.props?.id === 'semester-beban')[0].props.onChange({ target: { value: 's2' } });
    h.r.render();
    assert.deepEqual(h.opsi.at(-1).queryKey, ['beban-mengajar', 7, 'admin-sekolah', 'data', 's2']);
  });

  it('tautan halaman admin hanya untuk admin', () => {
    const ke = (peran) => cariSemua(layar(peran).pohon, (el) => typeof el.props?.to === 'string').map((el) => el.props.to);
    assert.deepEqual(ke('admin-sekolah'), ['/dashboard/admin-sekolah/guru-mapel', '/dashboard/admin-sekolah/jadwal-mapel']);
    assert.deepEqual(ke('waka-kurikulum'), []);
  });

  it('memuat: kerangka, tanpa angka', () => {
    const { pohon } = layar('waka-kurikulum');
    assert.equal(semua(pohon, 'Skeleton').length, 1);
    assert.equal(semua(pohon, 'Isi').length, 0);
  });

  it('rute belum ada: keterangan tenang tanpa galat, tanpa pemilih semester', () => {
    const { pohon } = layar('waka-kurikulum', { data: galat('belum_tersedia'), semester: { isError: true } });
    assert.equal(semua(pohon, 'GalatKartu').length, 0);
    assert.equal(semua(pohon, 'Alert').length, 0);
    assert.equal(cariSemua(pohon, (el) => el.props?.id === 'semester-beban').length, 0);
    assert.equal(cariSemua(pohon, (el) => el.props?.role === 'status').map(teksPohon).join(''), 'pesan belum_tersedia');
  });

  it('galat: pesan dan coba lagi; akses ditolak tanpa coba lagi', () => {
    const [kartu] = semua(layar('admin-sekolah', { data: galat('gagal') }).pohon, 'GalatKartu');
    assert.equal(kartu.props.pesan, 'pesan gagal');
    assert.equal(kartu.props.onUlang(), 'ulang');
    const [tolak] = semua(layar('admin-sekolah', { data: galat('akses_ditolak', { bisaCobaLagi: false }) }).pohon, 'GalatKartu');
    assert.equal(tolak.props.onUlang, undefined);
  });

  it('belum ada semester aktif: keadaan kosong (bukan angka 0), pemilih semester tetap ada', () => {
    const { pohon } = layar('waka-kurikulum', { data: { data: { ...DATA, semester: null } } });
    assert.equal(semua(pohon, 'Isi').length, 0);
    assert.equal(semua(pohon, 'SemesterKosong')[0].props.peran, 'guru');
    assert.equal(cariSemua(pohon, (el) => el.props?.id === 'semester-beban').length, 1);
  });

  it('data: isi tampil dengan jawaban server', () => {
    const { pohon } = layar('waka-kurikulum', { data: { data: DATA } });
    assert.equal(semua(pohon, 'Isi')[0].props.data, DATA);
  });
});

describe('daftar guru', () => {
  const guru = (id, nama, lain = {}) => ({
    id, nama, jp: 4, tugas: [], rincian: [], ...lain,
  });
  const DAFTAR = [guru(1, 'Ani Lestari'), guru(2, 'Budi  Santoso')];

  it('pencarian menyaring nama tanpa beda huruf dan spasi, urutan tetap, tanpa permintaan', () => {
    assert.deepEqual(saringGuru(DAFTAR, '  budi santoso ').map((g) => g.id), [2]);
    assert.deepEqual(saringGuru(DAFTAR, 'i').map((g) => g.id), [1, 2]);
    let kueri = 0;
    globalThis.__uji = { useQuery: () => { kueri += 1; return {}; } };
    const r = renderDangkal(m.daftar.default, { daftar: DAFTAR });
    semua(r.render(), 'SearchButton')[0].props.onChange({ target: { value: 'ani' } });
    assert.deepEqual(semua(r.render(), 'BarisGuru').map((b) => b.props.guru.id), [1]);
    semua(r.render(), 'SearchButton')[0].props.onChange({ target: { value: 'zzz' } });
    assert.equal(semua(r.render(), 'BarisGuru').length, 0);
    assert.equal(kueri, 0);
  });

  it('daftar kosong: keterangan, tanpa kolom cari', () => {
    const pohon = renderDangkal(m.daftar.default, { daftar: [] }).render();
    assert.equal(semua(pohon, 'SearchButton').length, 0);
    assert.ok(cariSemua(pohon, (el) => el.props?.children === m.daftar.PESAN_TANPA_GURU).length === 1);
  });
});
