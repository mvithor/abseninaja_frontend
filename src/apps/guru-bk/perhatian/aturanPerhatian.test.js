// Aturan murni Murid Perlu Perhatian Guru BK. Nama murid rekaan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  bacaSaringan, idMuridSah, paramDaftar, susunCakupan, susunDaftar, susunRincian, teksIzinMenunggu, teksMapel,
} from './aturanPerhatian.js';

const ID = 'e6c8f95d-bb9c-43a0-b1a5-86ec147534a6';
const ID2 = '0bc9aa51-2683-4e10-bdb8-6bb855683c1c';
const murid = (ubah = {}) => ({
  siswa_id: ID, nama: 'Ani', kelas: { id: 12, nama_kelas: 'VIII A' },
  alasan: [{ kode: 'TANPA_KETERANGAN', jumlah: 4, teks: 'Tanpa keterangan 4 kali', tanggal: ['2026-12-15', 'x'] }],
  izin_menunggu: 0, diteruskan_kepala_pada: null, ...ubah,
});
const badan = (daftar, meta = { total: daftar.length, page: 1, limit: 20 }, data = {}) => ({
  data: {
    dari: '2026-11-26', sampai: '2026-12-25', hari_ini_menunggu: false,
    ringkasan: { total: 7, diteruskan: 1, tanpa_keterangan: 4, terlambat: 2, tugas: 3, nilai: 1 },
    murid: daftar, ...data,
  },
  meta,
});

describe('saringan dari alamat', () => {
  const baca = (q, koordinator = false) => bacaSaringan(new URLSearchParams(q), koordinator);

  it('bawaan: lingkup saya, halaman 1, tanpa saringan', () => {
    assert.deepEqual(baca(''), { lingkup: 'saya', kelas: '', alasan: '', halaman: 1 });
  });

  it('lingkup semua hanya untuk koordinator', () => {
    assert.equal(baca('lingkup=semua').lingkup, 'saya');
    assert.equal(baca('lingkup=semua', true).lingkup, 'semua');
  });

  it('nilai yang tidak dikenal diabaikan', () => {
    assert.deepEqual(baca('kelas=abc&alasan=SKOR&halaman=-2'), { lingkup: 'saya', kelas: '', alasan: '', halaman: 1 });
    assert.deepEqual(baca('kelas=12&alasan=NILAI&halaman=3'), { lingkup: 'saya', kelas: '12', alasan: 'NILAI', halaman: 3 });
  });

  it('parameter server memakai page, limit, q, dan hanya saringan yang terisi', () => {
    assert.deepEqual(paramDaftar(baca(''), ''), { lingkup: 'saya', page: 1, limit: 20 });
    assert.deepEqual(paramDaftar(baca('kelas=12&alasan=TUGAS&halaman=2'), 'ani'), {
      lingkup: 'saya', kelas_id: '12', alasan: 'TUGAS', q: 'ani', page: 2, limit: 20,
    });
  });
});

describe('susunDaftar', () => {
  it('urutan server, ringkasan, dan jumlah halaman dari meta', () => {
    const d = susunDaftar(badan([murid({ siswa_id: ID2, nama: 'Zul' }), murid()], { total: 41, page: 1, limit: 20 }));
    assert.deepEqual(d.murid.map((m) => m.nama), ['Zul', 'Ani']);
    assert.equal(d.jumlahHalaman, 3);
    assert.equal(d.total, 41);
    assert.deepEqual(d.ringkasan, { total: 7, tanpa_keterangan: 4, terlambat: 2, tugas: 3, nilai: 1 });
  });

  it('kode alasan yang belum dikenal tetap tampil lewat teks; bidang lain tidak dibawa', () => {
    const d = susunDaftar(badan([murid({
      alasan: [{ kode: 'BARU', teks: 'Alasan baru' }, { kode: 'TUGAS' }], catatan_kepala: 'rahasia', skor: 9,
    })]));
    assert.deepEqual(d.murid[0].alasan.map((a) => a.teks), ['Alasan baru']);
    assert.deepEqual(Object.keys(d.murid[0]).sort(), ['alasan', 'id', 'izinMenunggu', 'kelas', 'nama']);
  });

  it('baris tanpa id murid yang sah dibuang', () => {
    assert.equal(susunDaftar(badan([murid({ siswa_id: null }), murid({ siswa_id: 7 })])).murid.length, 0);
  });

  it('jawaban berbentuk asing menjadi galat, bukan daftar kosong', () => {
    for (const rusak of [undefined, {}, { data: {} }, { data: [] }]) assert.throws(() => susunDaftar(rusak));
  });

  it('cakupan: semua kurang dibedakan dari sebagian kurang dan dari tidak dikirim', () => {
    const c = (kehadiran, tugas, nilai) => ({ kehadiran: { cukup: kehadiran }, tugas: { cukup: tugas }, nilai: { cukup: nilai } });
    assert.deepEqual(susunCakupan(c(false, false, false)), { kurang: ['kehadiran', 'tugas', 'nilai'], semuaKurang: true });
    assert.deepEqual(susunCakupan(c(true, false, true)), { kurang: ['tugas'], semuaKurang: false });
    assert.deepEqual(susunCakupan(undefined), { kurang: [], semuaKurang: false });
  });
});

describe('susunRincian dan teks', () => {
  it('rincian membawa tanggal sah dan mata pelajaran', () => {
    const r = susunRincian({ data: murid({
      alasan: [{ kode: 'NILAI', teks: 'Nilai', mapel: [{ nama: 'Biologi', jumlah: null, nilai: 50, kktp: 75 }, { nama: '' }] }],
    }) });
    assert.equal(r.kelas, 'VIII A');
    assert.deepEqual(r.alasan[0].mapel, [{ nama: 'Biologi', jumlah: null, nilai: 50, kktp: 75 }]);
    assert.throws(() => susunRincian({ data: {} }));
  });

  it('izin menunggu hanya ditulis bila lebih dari nol', () => {
    assert.equal(teksIzinMenunggu(0), null);
    assert.equal(teksIzinMenunggu(2), '2 hari izin menunggu');
  });

  it('teks mata pelajaran', () => {
    assert.equal(teksMapel('TUGAS', { jumlah: 2, nilai: null, kktp: null }), '2 tugas');
    assert.equal(teksMapel('NILAI', { jumlah: null, nilai: 50, kktp: 75 }), 'Nilai 50, KKTP 75');
  });

  it('id murid harus UUID', () => {
    assert.equal(idMuridSah(ID), ID);
    for (const salah of [null, '', '7', '../x', 7]) assert.equal(idMuridSah(salah), null);
  });
});

describe('batas validasi server', () => {
  const baca = (cari) => bacaSaringan(new URLSearchParams(cari), false);

  it('halaman dan kelas di luar batas diabaikan, tidak dikirim', () => {
    assert.equal(baca('halaman=1000').halaman, 1000);
    assert.equal(baca('halaman=1001').halaman, 1);
    assert.equal(baca('kelas=2147483647').kelas, '2147483647');
    assert.equal(baca('kelas=2147483648').kelas, '');
  });

  it('jumlah halaman tidak melewati halaman yang diterima server', () => {
    assert.equal(susunDaftar({ data: { murid: [] }, meta: { total: 30000, limit: 20 } }).jumlahHalaman, 1000);
  });
});
