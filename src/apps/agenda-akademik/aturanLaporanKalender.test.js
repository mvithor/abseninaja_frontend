import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PERAN, PESAN_BELUM_BERJALAN, PESAN_RENCANA, PESAN_RENTANG_LUAR, PESAN_RENTANG_PASANGAN, PESAN_RENTANG_TERBALIK, TAB,
  formatPersen, kalimatPeringatan, labelPenggunaan, labelSemester, namaGuru, namaKelas, pekanTerpotong, pesanRentang,
  pilihanKelas, susunPilihanSemester, tabAman,
} from './aturanLaporanKalender.js';

describe('hak tiap portal', () => {
  it('guru tidak punya tab kehadiran, dan tab yang tidak berhak jatuh ke tab pertama', () => {
    assert.deepEqual(PERAN.guru.tab, [TAB.pekan, TAB.realisasi]);
    assert.equal(tabAman('guru', TAB.kehadiran), TAB.pekan);
    assert.equal(tabAman('guru', TAB.realisasi), TAB.realisasi);
    assert.equal(tabAman('waka-kurikulum', TAB.kehadiran), TAB.kehadiran);
    assert.equal(tabAman('admin-sekolah', 'ngawur'), TAB.pekan);
  });

  it('tiap portal memanggil awalan rutenya sendiri; daftar tingkat hanya admin, daftar semester tidak ada untuk kepala', () => {
    Object.entries(PERAN).forEach(([peran, p]) => assert.equal(p.dasar, `/api/v1/${peran}/laporan`));
    assert.deepEqual(Object.keys(PERAN).filter((k) => PERAN[k].tingkat), ['admin-sekolah']);
    assert.deepEqual(Object.keys(PERAN).filter((k) => PERAN[k].semester === null), ['kepala-sekolah']);
  });
});

describe('semester', () => {
  it('membaca bentuk daftar admin, referensi, dan bidang semester laporan', () => {
    assert.equal(labelSemester({ semester: 'ganjil', TahunAjaran: { tahun_ajaran: '2026/2027' } }), 'Ganjil 2026/2027');
    assert.equal(labelSemester({ label: 'Genap 2026/2027', semester: 'x' }), 'Genap 2026/2027');
    assert.equal(labelSemester({ semester: 'genap', tahun_ajaran: '2026/2027' }), 'Genap 2026/2027');
    assert.equal(labelSemester(null), '-');
  });

  it('pilihan menandai yang aktif dan membuang baris tanpa id', () => {
    assert.deepEqual(susunPilihanSemester([
      { id: 'a', semester: 'ganjil', tahun_ajaran: '2026/2027', is_aktif: true },
      { id: 'b', label: 'Genap 2026/2027', is_aktif: false },
      { label: 'tanpa id' },
    ]), [
      { id: 'a', label: 'Ganjil 2026/2027', aktif: true },
      { id: 'b', label: 'Genap 2026/2027', aktif: false },
    ]);
    assert.deepEqual(susunPilihanSemester(undefined), []);
  });
});

describe('angka dan teks', () => {
  it('persen: satu desimal, penyebut nol bukan 0, dan 99,96 tidak menjadi 100', () => {
    assert.equal(formatPersen(87.5), '87,5%');
    assert.equal(formatPersen(100), '100%');
    assert.equal(formatPersen(0), '0%');
    assert.equal(formatPersen(99.96), '99,9%');
    assert.equal(formatPersen(200 / 3), '66,7%');
    assert.equal(formatPersen(null), 'Belum ada');
    assert.equal(formatPersen(undefined), 'Belum ada');
  });

  it('pekan tidak efektif tidak punya penggunaan; pekan terpotong dikenali', () => {
    assert.equal(labelPenggunaan({ efektif: true, penggunaan: 'TATAP_MUKA' }), 'Tatap muka');
    assert.equal(labelPenggunaan({ efektif: false, penggunaan: null }), 'Tidak efektif');
    assert.equal(pekanTerpotong({ mulai: '2026-07-13', selesai: '2026-07-19', dari: '2026-07-15', sampai: '2026-07-19' }), true);
    assert.equal(pekanTerpotong({ mulai: '2026-07-13', selesai: '2026-07-19', dari: '2026-07-13', sampai: '2026-07-19' }), false);
  });

  it('guru nonaktif, kelas tanpa nama, dan pilihan kelas tanpa baris tanpa id', () => {
    assert.equal(namaGuru({ nama_guru: null }), 'Guru tidak aktif');
    assert.equal(namaKelas({}), 'Tanpa kelas');
    assert.deepEqual(pilihanKelas([{ kelas_id: 3, nama_kelas: 'VII A' }, { kelas_id: null, nama_kelas: null }]), [{ id: 3, nama: 'VII A' }]);
  });
});

describe('peringatan', () => {
  it('semester belum mulai dibaca menurut ada tidaknya angka (total), bukan dari peringatannya', () => {
    assert.deepEqual(kalimatPeringatan(['SEMESTER_BELUM_BERJALAN'], { adaAngka: true }), [PESAN_RENCANA]);
    assert.deepEqual(kalimatPeringatan(['SEMESTER_BELUM_BERJALAN'], { adaAngka: false }), [PESAN_BELUM_BERJALAN]);
  });

  it('semester tanpa tanggal disebut jelas; kalimat pola tidak ganda; kode asing diabaikan', () => {
    assert.match(kalimatPeringatan(['SEMESTER_TANPA_TANGGAL'], { adaAngka: false })[0], /^Tanggal semester belum diatur\./);
    assert.equal(kalimatPeringatan(['POLA_BELUM_DIATUR', 'POLA_TIDAK_LENGKAP', 'KODE_ASING'], { adaAngka: true }).length, 1);
    assert.match(kalimatPeringatan(['SEMESTER_DI_LUAR_BATAS'], { adaAngka: false })[0], /di luar batas/);
    assert.match(kalimatPeringatan(['SEMESTER_TIDAK_AKTIF'], { adaAngka: false })[0], /tidak aktif/);
    assert.deepEqual(kalimatPeringatan(undefined, { adaAngka: true }), []);
  });
});

describe('rentang realisasi', () => {
  const semester = { tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19' };

  it('kosong berarti seluruh semester; pasangan, urutan, dan batas semester diperiksa', () => {
    assert.equal(pesanRentang({ dari: '', sampai: '' }, semester), null);
    assert.equal(pesanRentang({ dari: '2026-08-01', sampai: '' }, semester), PESAN_RENTANG_PASANGAN);
    assert.equal(pesanRentang({ dari: '2026-09-01', sampai: '2026-08-01' }, semester), PESAN_RENTANG_TERBALIK);
    assert.equal(pesanRentang({ dari: '2026-07-12', sampai: '2026-08-01' }, semester), PESAN_RENTANG_LUAR);
    assert.equal(pesanRentang({ dari: '2026-08-01', sampai: '2026-12-20' }, semester), PESAN_RENTANG_LUAR);
    assert.equal(pesanRentang({ dari: '2026-07-13', sampai: '2026-12-19' }, semester), null);
  });
});
