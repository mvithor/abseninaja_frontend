// Isi berkas unduhan presensi sendiri: sama dengan kalender layar, tanpa bidang terlarang, aman di lembar kerja.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  daftarTahunAjaran, namaBerkas, rincianBulan, semesterTahunAjaran, susunBerkas, susunBerkasSemester, susunPdf,
} from './unduhPresensi.js';
import { bulanPresensi } from '../guru-sekolah/presensi/aturanPresensiGuru.js';
import { muatPustakaPdf } from '../../utils/pustakaPdf.js';

const baris = (hari, lain = {}) => ({
  id: 900 + hari, tanggal: `2026-12-${String(hari).padStart(2, '0')}`, status: 'BELUM_PRESENSI', masuk_at: null, pulang_at: null,
  terlambat_menit: null, hasil_lokasi: null, jarak_m: null, akurasi_m: null, tanda: [], sumber: null, ...lain,
});
const DAFTAR = [
  baris(10, {
    status: 'HADIR', masuk_at: '2026-12-09T23:36:00Z', pulang_at: '2026-12-10T08:21:00Z', hasil_lokasi: 'DALAM', jarak_m: 4321,
    akurasi_m: 9876, tanda: ['PERANGKAT_BARU'], koreksi: { alasan: 'ALASAN-RAHASIA', dikoreksi_pada: '2026-12-11T02:00:00Z' }, sumber: 'KOREKSI',
  }),
  baris(11, { status: 'TERLAMBAT', masuk_at: '2026-12-11T00:34:00Z', terlambat_menit: 34, tanpa_pulang: true, hasil_lokasi: 'LUAR' }),
  baris(12, { status: 'IZIN' }),
  baris(13, { status: 'LIBUR' }),
  baris(14, { status: 'SAKIT' }),
  baris(15, { tanpa_keterangan: true }),
  baris(16),
];
const ARG = {
  bulan: '2026-12', daftar: DAFTAR, presensiMulai: '2026-12-10', hariIni: '2026-12-16', zona: 'Asia/Jakarta',
  namaSekolah: 'SMK Contoh; Dua', namaPegawai: 'Siti Nur\u2019aini, S.Pd.',
};

describe('isi berkas', () => {
  const isi = susunBerkas(ARG);

  it('satu baris per tanggal yang dinilai kalender, dengan status dan jam yang sama', () => {
    assert.deepEqual(isi.baris.map((b) => b.slice(0, 5)), [
      ['10 Des 2026', 'Kamis', '06.36', '15.21', 'Hadir'],
      ['11 Des 2026', 'Jumat', '07.34', '', 'Terlambat'],
      ['12 Des 2026', 'Sabtu', '', '', 'Izin'],
      ['13 Des 2026', 'Minggu', '', '', 'Libur'],
      ['14 Des 2026', 'Senin', '', '', 'Sakit'],
      ['15 Des 2026', 'Selasa', '', '', 'Tanpa keterangan'],
      ['16 Des 2026', 'Rabu', '', '', 'Belum presensi'],
    ]);
    const sel = bulanPresensi(ARG.bulan, DAFTAR, ARG.hariIni, ARG.zona, ARG.presensiMulai).sel
      .filter((s) => s.kelas !== 'depan');
    assert.equal(sel.length, isi.baris.length);
    sel.forEach((s, i) => assert.equal(isi.baris[i][2], s.jam, s.tanggal));
  });

  it('keterangan: terlambat, tidak presensi pulang, hari berjalan, dan koreksi hanya bertanggal', () => {
    assert.deepEqual(isi.baris.map((b) => b[5]), [
      'Dikoreksi 11 Des 2026', 'Terlambat 34 menit. Tidak presensi pulang', '', '', '', '', 'Hari ini, masih berjalan',
    ]);
  });

  it('hari ini yang sudah "Tanpa keterangan" tidak disebut masih berjalan', () => {
    const daftar = [{ tanggal: ARG.hariIni, status: 'BELUM_PRESENSI', tanpa_keterangan: true }];
    const [baris] = susunBerkas({ ...ARG, daftar }).baris;
    assert.deepEqual(baris.slice(4), ['Tanpa keterangan', '']);
  });

  it('rekap sama dengan cacah kalender: hari ini yang belum tercatat tidak dihitung', () => {
    assert.deepEqual(isi.rekap, [
      ['Hadir tepat waktu', '1'], ['Terlambat', '1'], ['Izin', '1'], ['Sakit', '1'], ['Belum presensi', '1'],
      ['Hadir termasuk terlambat', '2 dari 5 hari sekolah'],
    ]);
  });

  it('kop memuat sekolah, pegawai, bulan, zona, dan kalimat pemantauan tanpa PUSAKA', () => {
    assert.deepEqual(isi.kop, [
      ['Nama sekolah', 'SMK Contoh; Dua'], ['Nama pegawai', ARG.namaPegawai], ['Bulan', 'Desember 2026'], ['Zona waktu', 'WIB (Asia/Jakarta)'],
    ]);
    assert.equal(isi.catatan[0], 'Presensi sekolah untuk pemantauan.');
    assert.equal(susunBerkas({ ...ARG, presensiMulai: '2026-12-10' }).catatan[1], 'Presensi pegawai baru dicatat mulai 10 Des 2026.');
    const denganCatatanServer = susunBerkas({
      ...ARG,
      catatan: 'Presensi sekolah untuk pemantauan; bukan pengganti presensi PUSAKA.',
    });
    assert.equal(denganCatatanServer.catatan[0], 'Presensi sekolah untuk pemantauan.');
    assert.doesNotMatch(JSON.stringify(denganCatatanServer), /pusaka/i);
  });

  it('tanpa bidang terlarang: id, lokasi, jarak, akurasi, tanda, koordinat, dan alasan koreksi', () => {
    const semua = JSON.stringify([isi, rincianBulan(ARG)]);
    for (const terlarang of ['ALASAN-RAHASIA', '4321', '9876', 'Perangkat baru', 'radius', 'Lokasi', '910']) {
      assert.ok(!semua.includes(terlarang), terlarang);
    }
  });
});

describe('pegawai yang mulai bekerja di tengah bulan', () => {
  // Server hanya mengirim baris sejak tanggal mulai bekerja, walau presensi sekolah sudah dicatat sebelumnya.
  const arg = { ...ARG, presensiMulai: '2026-12-01' };

  it('tanggal sebelum baris pertama tidak ditulis dan tidak dihitung belum presensi', () => {
    const isi = susunBerkas(arg);
    assert.equal(isi.baris[0][0], '10 Des 2026');
    assert.deepEqual(isi.rekap, susunBerkas(ARG).rekap);
  });
});

describe('rincian satu bulan', () => {
  const hari = rincianBulan(ARG);

  it('tanggal, jam, dan status sama dengan berkas; terlambat beserta menitnya; libur ditandai', () => {
    assert.equal(hari.length, susunBerkas(ARG).baris.length);
    assert.deepEqual(hari.slice(0, 4).map((h) => [h.label, h.masuk, h.pulang, h.status, h.libur]), [
      ['Kamis, 10', '06.36', '15.21', 'Hadir', false],
      ['Jumat, 11', '07.34', '', 'Terlambat 34 menit', false],
      ['Sabtu, 12', '', '', 'Izin', false],
      ['Minggu, 13', '', '', 'Libur', true],
    ]);
  });

  it('hari ini sudah masuk dan belum pulang: "Belum"; bulan tanpa baris: kosong', () => {
    const daftar = [{ tanggal: ARG.hariIni, status: 'HADIR', masuk_at: '2026-12-16T00:00:00Z', pulang_at: null }];
    assert.equal(rincianBulan({ ...ARG, daftar }).at(-1).pulang, 'Belum');
    assert.deepEqual(rincianBulan({ ...ARG, daftar: [] }), []);
  });
});

describe('semester', () => {
  it('Ganjil Juli sampai Desember, Genap Januari sampai Juni; hanya bulan sampai bulan ini, terbaru di atas', () => {
    assert.deepEqual(semesterTahunAjaran('2026/2027', '2026-09'), [
      { nama: 'Ganjil 2026/2027', berkas: '2026-2027-ganjil', bulan: ['2026-09', '2026-08', '2026-07'] },
    ]);
    const [genap, ganjil] = semesterTahunAjaran('2026/2027', '2027-02');
    assert.deepEqual(genap.bulan, ['2027-02', '2027-01']);
    assert.equal(ganjil.bulan.length, 6);
  });

  it('tahun ajaran: dari daftar semester dan bulan berjalan; yang belum mulai atau sebelum presensi dicatat tidak ditawarkan', () => {
    const semester = ['2027/2028', '2026/2027', '2025/2026', '2024/2025'].map((nama) => ({ tahun_ajaran: { nama }, is_aktif: nama === '2025/2026' }));
    assert.deepEqual(daftarTahunAjaran(semester, '2026-12', '2026-02-01'), [
      { nama: '2026/2027', aktif: false }, { nama: '2025/2026', aktif: true },
    ]);
    assert.deepEqual(daftarTahunAjaran([], '2027-01').map((t) => t.nama), ['2026/2027']);
  });

  it('berkas semester: bulan diurutkan dari yang pertama dan rekap dijumlahkan', () => {
    const november = { bulan: '2026-11', daftar: [{ tanggal: '2026-11-30', status: 'HADIR', masuk_at: '2026-11-30T00:00:00Z' }], presensiMulai: '2026-11-30' };
    const isi = susunBerkasSemester({
      ...ARG, nama: 'Ganjil 2026/2027', bulan: [{ bulan: '2026-12', daftar: DAFTAR, presensiMulai: '2026-11-30' }, november],
    });
    assert.equal(isi.judul, 'Presensi Semester Ganjil 2026/2027');
    assert.deepEqual(isi.kop[2], ['Semester', 'Ganjil 2026/2027']);
    assert.equal(isi.baris[0][0], '30 Nov 2026');
    assert.equal(isi.catatan[0], 'Presensi sekolah untuk pemantauan.');
    assert.doesNotMatch(JSON.stringify(isi), /pusaka/i);
    assert.equal(isi.rekap[0][1], '2');
    assert.equal(isi.rekap.at(-1)[1], '3 dari 6 hari sekolah');
    assert.equal(namaBerkas('Sari', '2026-2027-ganjil', 'pdf'), 'presensi-sari-2026-2027-ganjil.pdf');
  });
});

describe('PDF', () => {
  it('dibuat dengan jsPDF dan autoTable asli, memuat kop, baris, dan rekap tanpa bidang terlarang maupun PUSAKA', async () => {
    const { jsPDF, autoTable } = await muatPustakaPdf();
    const isi = susunBerkas({ ...ARG, catatan: 'Presensi sekolah untuk pemantauan; bukan pengganti presensi PUSAKA.' });
    const teks = susunPdf(jsPDF, autoTable, isi, '#4B48CE').output();
    assert.ok(teks.startsWith('%PDF-'));
    for (const ada of ['Presensi Desember 2026', 'Presensi sekolah untuk pemantauan.', 'WIB', '06.36', 'Tanpa keterangan', 'Dikoreksi 11 Des 2026', 'Hadir tepat waktu']) {
      assert.ok(teks.includes(ada), ada);
    }
    assert.doesNotMatch(teks, /pusaka/i);
    for (const terlarang of ['ALASAN-RAHASIA', '4321', '9876', 'radius', 'PUSAKA']) assert.ok(!teks.includes(terlarang), terlarang);
    const isiSemester = susunBerkasSemester({
      ...ARG,
      nama: 'Ganjil 2026/2027',
      bulan: [{ bulan: '2026-12', daftar: DAFTAR, presensiMulai: '2026-12-10', catatan: 'Presensi sekolah untuk pemantauan; bukan pengganti presensi PUSAKA.' }],
    });
    const teksSemester = susunPdf(jsPDF, autoTable, isiSemester, '#4B48CE').output();
    assert.ok(teksSemester.includes('Presensi sekolah untuk pemantauan.'));
    assert.doesNotMatch(teksSemester, /pusaka/i);
  });
});

describe('nama berkas', () => {
  it('nama ringkas tanpa tanda baca dan diakritik', () => {
    assert.equal(namaBerkas('Siti Nur\u2019aini, S.Pd.', '2026-12', 'pdf'), 'presensi-siti-nur-aini-s-pd-2026-12.pdf');
    assert.equal(namaBerkas('Andr\u00e9 ../..\\x', '2026-11', 'csv'), 'presensi-andre-x-2026-11.csv');
    assert.equal(namaBerkas('', '2026-11', 'csv'), 'presensi-pegawai-2026-11.csv');
    assert.ok(namaBerkas('a'.repeat(200), '2026-11', 'csv').length < 70);
  });
});
