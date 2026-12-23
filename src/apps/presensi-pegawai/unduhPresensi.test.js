// Isi berkas unduhan presensi sendiri: sama dengan kalender layar, tanpa bidang terlarang, aman di lembar kerja.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { KOLOM_BERKAS, namaBerkas, susunBerkas, susunCsv, susunPdf } from './unduhPresensi.js';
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

  it('kop memuat sekolah, pegawai, bulan, zona, dan kalimat pemantauan', () => {
    assert.deepEqual(isi.kop, [
      ['Nama sekolah', 'SMK Contoh; Dua'], ['Nama pegawai', ARG.namaPegawai], ['Bulan', 'Desember 2026'], ['Zona waktu', 'WIB (Asia/Jakarta)'],
    ]);
    assert.equal(isi.catatan[0], 'Presensi sekolah untuk pemantauan; bukan pengganti presensi PUSAKA.');
    assert.equal(susunBerkas({ ...ARG, presensiMulai: '2026-12-10' }).catatan[1], 'Presensi pegawai baru dicatat mulai 10 Des 2026.');
  });

  it('tanpa bidang terlarang: id, lokasi, jarak, akurasi, tanda, koordinat, dan alasan koreksi', () => {
    const csv = susunCsv(isi);
    for (const terlarang of ['ALASAN-RAHASIA', '4321', '9876', 'Perangkat baru', 'radius', 'Lokasi', '910']) {
      assert.ok(!csv.includes(terlarang), terlarang);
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

describe('CSV', () => {
  it('BOM UTF-8, pemisah titik koma, CRLF, dan kutip untuk sel berisi pemisah', () => {
    const csv = susunCsv(susunBerkas(ARG));
    assert.equal(csv.charCodeAt(0), 0xfeff);
    assert.ok(csv.includes('Nama sekolah;"SMK Contoh; Dua"\r\n'));
    assert.ok(csv.includes(`\r\n${KOLOM_BERKAS.join(';')}\r\n`));
    assert.ok(csv.includes('\r\n11 Des 2026;Jumat;07.34;;Terlambat;Terlambat 34 menit. Tidak presensi pulang\r\n'));
    assert.ok(!/[^\r]\n/.test(csv));
  });

  it('nilai berawalan = + - @, tab, atau CR diberi apostrof', () => {
    for (const awal of ['=', '+', '-', '@', '\t', '\r']) {
      const nilai = `${awal}HYPERLINK("x")`;
      const csv = susunCsv({ kop: [['Nama pegawai', nilai]], catatan: [], baris: [], rekap: [] });
      const harap = `'${nilai}`.replaceAll('"', '""');
      assert.ok(csv.startsWith(`\uFEFFNama pegawai;"${harap}"\r\n`), JSON.stringify(awal));
    }
  });
});

describe('PDF', () => {
  it('dibuat dengan jsPDF dan autoTable asli, memuat kop, baris, dan rekap tanpa bidang terlarang', async () => {
    const { jsPDF, autoTable } = await muatPustakaPdf();
    const teks = susunPdf(jsPDF, autoTable, susunBerkas(ARG), '#4B48CE').output();
    assert.ok(teks.startsWith('%PDF-'));
    for (const ada of ['Presensi Desember 2026', 'PUSAKA', 'WIB', '06.36', 'Tanpa keterangan', 'Dikoreksi 11 Des 2026', 'Hadir tepat waktu']) {
      assert.ok(teks.includes(ada), ada);
    }
    for (const terlarang of ['ALASAN-RAHASIA', '4321', '9876', 'radius']) assert.ok(!teks.includes(terlarang), terlarang);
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
