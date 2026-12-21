import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PERAN, PESAN_BELUM_BERJALAN, PESAN_CAKUPAN_SEKOLAH, cakupanMurid, cakupanPekan, PESAN_RENCANA, PESAN_RENTANG_LUAR, PESAN_RENTANG_PASANGAN, PESAN_RENTANG_TERBALIK, TAB,
  formatPersen, hadirTepatWaktu, kalimatPeringatan, labelPenggunaan, labelSemester, namaGuru, namaKelas, pekanTerpotong, pesanRentang,
  pilihanKelas, susunPilihanSemester, susunPilihanTingkat, tabAman, tabPeran,
} from './aturanLaporanKalender.js';

describe('hak tiap portal', () => {
  it('guru baru mendapat tab kehadiran sesudah server menjawab rute wali; peran lain tidak terpengaruh', () => {
    assert.deepEqual(tabPeran('guru'), [TAB.pekan, TAB.realisasi]);
    assert.deepEqual(tabPeran('guru', true), [TAB.pekan, TAB.realisasi, TAB.kehadiran]);
    assert.deepEqual(tabPeran('waka-kurikulum'), [TAB.pekan, TAB.realisasi, TAB.kehadiran]);
    assert.equal(tabAman(TAB.kehadiran, tabPeran('guru')), TAB.pekan);
    assert.equal(tabAman(TAB.kehadiran, tabPeran('guru', true)), TAB.kehadiran);
    assert.equal(tabAman('ngawur', tabPeran('admin-sekolah')), TAB.pekan);
  });

  it('tiap portal memanggil awalan rutenya sendiri untuk laporan, semester, dan tingkat', () => {
    Object.entries(PERAN).forEach(([peran, p]) => {
      assert.equal(p.dasar, `/api/v1/${peran}/laporan`);
      assert.ok(p.semester.startsWith(`/api/v1/${peran}/`), peran);
      assert.ok(p.tingkat.startsWith(`/api/v1/${peran}/`), peran);
    });
    assert.deepEqual(Object.keys(PERAN).filter((k) => PERAN[k].tabWali), ['guru']);
  });

  it('daftar tingkat membaca `nama` (referensi) dan `nama_tingkat` (admin), urutan server dipertahankan', () => {
    assert.deepEqual(susunPilihanTingkat([{ id: 2, nama: 'X', urutan: 1 }, { id: 1, nama_tingkat: 'XI' }, { nama: 'tanpa id' }]), [
      { id: 2, nama: 'X' }, { id: 1, nama: 'XI' },
    ]);
    assert.deepEqual(susunPilihanTingkat(null), []);
  });
});

describe('cakupan angka', () => {
  it('pekan efektif tanpa tingkat menyatakan agenda khusus tingkat atau kelas tidak ikut', () => {
    const c = cakupanPekan(null, undefined);
    assert.equal(c.lencana, 'Seluruh sekolah');
    assert.equal(c.pesan, PESAN_CAKUPAN_SEKOLAH);
    assert.match(c.pesan, /hanya menghitung agenda untuk seluruh sekolah/);
    assert.match(c.pesan, /tingkat atau kelas, .*tidak ikut/);
    assert.match(c.pesan, /Pilih tingkat/);
  });

  it('dengan tingkat: menyebut tingkatnya, dan agenda satu kelas tetap tidak ikut', () => {
    assert.deepEqual(cakupanPekan(3, 'IX'), {
      lencana: 'Tingkat IX',
      pesan: 'Menghitung agenda seluruh sekolah dan agenda tingkat IX. Agenda yang khusus satu kelas tidak ikut.',
    });
    assert.equal(cakupanPekan(3, undefined).lencana, 'Tingkat yang dipilih');
    assert.doesNotMatch(cakupanPekan(3, undefined).pesan, /undefined/);
  });

  it('murid yang dirangkum: kelas wali, satu tingkat, atau seluruh sekolah', () => {
    assert.deepEqual(cakupanMurid({ wali: true, kelasWali: { nama_kelas: 'VII A' }, tingkatId: 3 }), {
      judul: 'Ringkasan kelas VII A', murid: 'seluruh murid kelas VII A',
    });
    assert.deepEqual(cakupanMurid({ wali: false, tingkatId: 3, namaTingkat: 'IX' }), {
      judul: 'Ringkasan tingkat IX', murid: 'seluruh murid tingkat IX',
    });
    assert.deepEqual(cakupanMurid({ wali: false, tingkatId: 3 }), {
      judul: 'Ringkasan tingkat yang dipilih', murid: 'seluruh murid tingkat yang dipilih',
    });
    assert.deepEqual(cakupanMurid({ wali: false, tingkatId: null }), { judul: 'Ringkasan seluruh sekolah', murid: 'seluruh murid' });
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

  it('isian di luar jam wajib pada hari pulang cepat dijelaskan dengan bahasa sehari-hari', () => {
    const [teks] = kalimatPeringatan(['CATATAN_PADA_SLOT_SESUDAH_JAM_PULANG'], { adaAngka: true });
    assert.match(teks, /sesudah jam pulang/);
    assert.match(teks, /tidak dihitung/);
    assert.doesNotMatch(teks, /slot|CATATAN|_/i);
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

describe('hadir tepat waktu satu baris kehadiran semester', () => {
  it('kunci hadir_tepat_waktu dari server dipakai apa adanya, `hadir` tetap termasuk terlambat', () => {
    const murid = { hadir: 20, hadir_tepat_waktu: 17, terlambat: 3 };
    assert.equal(hadirTepatWaktu(murid), 17);
    assert.equal(hadirTepatWaktu({ hadir: 5, hadir_tepat_waktu: 0, terlambat: 5 }), 0);
  });

  it('server lama tanpa kunci: diturunkan dari hadir dikurangi terlambat', () => {
    assert.equal(hadirTepatWaktu({ hadir: 20, terlambat: 3 }), 17);
    assert.equal(hadirTepatWaktu({ hadir: 20 }), 20, 'terlambat tidak ada dianggap nol');
    assert.equal(hadirTepatWaktu({ hadir: 8, terlambat: null }), 8);
  });

  it('kunci bukan angka diperlakukan seperti tidak ada', () => {
    ['17', null, undefined, NaN, Infinity, {}, true].forEach((nilai) => {
      assert.equal(hadirTepatWaktu({ hadir: 20, hadir_tepat_waktu: nilai, terlambat: 3 }), 17, String(nilai));
    });
  });

  it('data aneh (terlambat lebih besar dari hadir): tidak pernah negatif', () => {
    assert.equal(hadirTepatWaktu({ hadir: 2, terlambat: 5 }), 0);
    assert.equal(hadirTepatWaktu({ hadir: 2, hadir_tepat_waktu: -1, terlambat: 5 }), 0);
  });

  it('terlambat negatif (data rusak) tidak menaikkan hasil di atas hadir', () => {
    assert.equal(hadirTepatWaktu({ hadir: 20, terlambat: -3 }), 20);
  });

  it('tanpa baris atau tanpa hadir yang terbaca: null, bukan nol', () => {
    [null, undefined, 'x', 7].forEach((baris) => assert.equal(hadirTepatWaktu(baris), null));
    assert.equal(hadirTepatWaktu({}), null);
    assert.equal(hadirTepatWaktu({ hadir: null, terlambat: 2 }), null);
    assert.equal(hadirTepatWaktu({ hadir: 'x', terlambat: 2 }), null);
  });
});
