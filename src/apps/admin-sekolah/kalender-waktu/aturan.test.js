// Aturan halaman Kalender dan Waktu: hari, kategori waktu, tahun ajaran dan semester, pratinjau salin.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  angkaPratinjau, indeksHari, jadwalDitolak, periodeSemester, ringkasanAjaran, sisaHari, statusSemester, sumberBawaan,
  sumberPratinjau, susunAjaran, susunHari, susunKategori, teksLama,
} from './aturan.js';

const jam = (hari, jam_mulai, jam_selesai, kategori_waktu = 'KBM') => ({ hari, jam_mulai, jam_selesai, kategori_waktu });
const WAKTU = [
  jam('Senin', '07:00', '07:45', 'Upacara'), jam('Senin', '07:45', '08:30'), jam('Senin', '08:30', '09:15'),
  jam('Selasa', '07:00', '07:45'), jam('Rabu', '07:00', '07:45'),
];
const hari = (nama_hari, ubah = {}) => ({
  id: nama_hari, nama_hari, kategori_hari: 'KBM', tipe_hari: 'Reguler', deskripsi_hari: 'Belajar', is_aktif: true, ...ubah,
});

describe('kartu hari', () => {
  const pola = [
    hari('Senin'), hari('Selasa', { kategori_hari: 'Pulang Cepat' }), hari('Rabu', { kategori_hari: 'Ekstrakurikuler' }),
    hari('Kamis'), hari('Sabtu', { is_aktif: false }), hari('Minggu', { tipe_hari: 'Akhir Pekan' }),
  ];
  const kartu = susunHari(pola, WAKTU, '2026-12-24');
  const satu = (nama) => kartu.find((k) => k.nama === nama);

  it('tujuh hari berurutan; hari ini ditandai', () => {
    assert.equal(indeksHari('2026-12-24'), 3);
    assert.deepEqual(kartu.map((k) => k.nama), ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']);
    assert.deepEqual(kartu.filter((k) => k.kini).map((k) => k.nama), ['Kamis']);
  });

  it('jam belajar dari jam pelajaran hari itu; jumlah jam pelajaran hanya KBM', () => {
    assert.deepEqual([satu('Senin').rentang, satu('Senin').jumlahJam], ['07.00 - 09.15', 2]);
    assert.deepEqual([satu('Selasa').rentang, satu('Selasa').jumlahJam], ['07.00 - 07.45', 1]);
    assert.deepEqual([satu('Kamis').rentang, satu('Kamis').jumlahJam], ['Belum diatur', 0]);
    for (const nama of ['Rabu', 'Sabtu', 'Minggu', 'Jumat']) {
      assert.deepEqual([satu(nama).rentang, satu(nama).jumlahJam], ['Tidak ada', 0], nama);
    }
  });

  it('belum diisi dan nonaktif dianggap tanpa KBM (Minggu libur)', () => {
    assert.deepEqual(
      [satu('Jumat').kategori, satu('Jumat').status, satu('Jumat').tipe, satu('Jumat').keterangan],
      ['Belum diatur', 'Belum diisi', 'Tidak ada', 'Dianggap tanpa KBM'],
    );
    assert.deepEqual([satu('Sabtu').status, satu('Sabtu').keterangan], ['Nonaktif', 'Dianggap tanpa KBM']);
    assert.equal(susunHari([], [], '2026-12-24')[6].keterangan, 'Dianggap libur');
  });

  it('keterangan tersimpan hari nonaktif tetap terbaca; hari aktif dan belum diisi tanpa catatan tambahan', () => {
    const [senin] = susunHari([hari('Senin', { is_aktif: false, deskripsi_hari: 'Dipakai saat program tertentu' })], [], '');
    assert.deepEqual([senin.keterangan, senin.catatan], ['Dianggap tanpa KBM', 'Dipakai saat program tertentu']);
    assert.deepEqual([satu('Senin').catatan, satu('Jumat').catatan], ['', '']);
  });

  it('jam pelajaran belum diketahui ditulis "-", bukan nol', () => {
    const [senin] = susunHari(pola, null, '2026-12-24');
    assert.deepEqual([senin.rentang, senin.jumlahJam], ['-', '-']);
  });

  it('baris ganda atau bernama lain tetap tampil; baris aktif didahulukan', () => {
    const hasil = susunHari([hari('Senin', { id: 1, is_aktif: false }), hari('Senin', { id: 2 }), hari('Ahad', { id: 3 })], [], '');
    assert.equal(hasil[0].baris.id, 2);
    assert.deepEqual(hasil.slice(7).map((k) => k.baris.id), [1, 3]);
  });
});

describe('kartu kategori waktu', () => {
  const kategori = [{ id: 1, nama_kategori: 'Istirahat' }, { id: 2, nama_kategori: 'Upacara' }, { id: 3, nama_kategori: 'KBM' }];
  const entri = susunKategori(kategori, WAKTU);

  it('KBM lebih dulu, lalu yang paling lama, yang belum dipakai di akhir', () => {
    assert.deepEqual(entri.map((e) => e.nama), ['KBM', 'Upacara', 'Istirahat']);
    assert.deepEqual([entri[0].kali, teksLama(entri[0].menit), entri[0].bisaMapel], [4, '3 jam', true]);
    assert.deepEqual([entri[0].hari, entri[0].jam], ['Senin sampai Rabu', '07.00 sampai 09.15']);
    assert.deepEqual([entri[1].hari, entri[1].jam, entri[1].bisaMapel], ['Senin', '07.00 - 07.45', false]);
    assert.deepEqual([entri[2].kali, entri[2].hari, entri[2].jam], [0, 'Tidak ada', 'Tidak ada']);
  });

  it('jam pelajaran belum diketahui: tidak diketahui, bukan "Belum dipakai"', () => {
    const [kbm] = susunKategori(kategori, null);
    assert.deepEqual([kbm.kali, kbm.menit, kbm.hari, kbm.jam], [null, null, '-', '-']);
    assert.equal(teksLama(0), '0 menit');
    assert.equal(teksLama(100), '1 jam 40 menit');
  });
});

const semester = (id, tahun, nama, ubah = {}) => ({
  id, semester: nama, tahun_ajaran_id: tahun, TahunAjaran: { id: tahun, tahun_ajaran: tahun }, is_aktif: false,
  tanggal_mulai: null, tanggal_selesai: null, ...ubah,
});
const DAFTAR = [
  semester('a', '2025/2026', 'genap'), semester('b', '2026/2027', 'genap'), semester('c', '2026/2027', 'ganjil'),
  semester('d', '2025/2026', 'ganjil'),
];

describe('tahun ajaran dan semester', () => {
  it('terbaru lebih dulu, ganjil lalu genap; tahun tanpa semester tetap ada', () => {
    const tahun = ['2025/2026', '2027/2028', '2026/2027'].map((t) => ({ id: t, tahun_ajaran: t }));
    assert.deepEqual(
      susunAjaran(tahun, DAFTAR).map((t) => [t.tahun_ajaran, t.semester.map((s) => s.id)]),
      [['2027/2028', []], ['2026/2027', ['c', 'b']], ['2025/2026', ['d', 'a']]],
    );
    assert.equal(susunAjaran(null, DAFTAR).length, 2);
  });

  it('periode dan status', () => {
    const rentang = { tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19' };
    assert.equal(periodeSemester(rentang).teks, '13 Juli sampai 19 Desember 2026');
    assert.equal(
      periodeSemester({ tanggal_mulai: '2026-07-13', tanggal_selesai: '2027-01-02' }).teks,
      '13 Juli 2026 sampai 2 Januari 2027',
    );
    assert.equal(periodeSemester({ tanggal_mulai: null, tanggal_selesai: null }).teks, 'Tanggal belum diisi');
    assert.equal(statusSemester({ is_aktif: true, ...rentang }, '2026-12-24'), 'Aktif');
    assert.equal(statusSemester(rentang, '2026-12-24'), 'Selesai');
    assert.equal(statusSemester(rentang, '2026-07-01'), 'Belum mulai');
    assert.equal(statusSemester({ tanggal_mulai: null }, '2026-12-24'), 'Nonaktif');
    assert.equal(sisaHari('2026-12-24', '2026-12-24'), 'Hari terakhir');
    assert.equal(sisaHari('2026-12-19', '2026-12-24'), 'Lewat tanggal selesai');
  });

  it('tiga kartu angka; data yang gagal dimuat tidak ditulis nol', () => {
    const tahun = [{ tahun_ajaran: '2026/2027', is_aktif: true }, { tahun_ajaran: '2025/2026', is_locked: true }];
    const jalan = [semester('c', '2026/2027', 'ganjil', { is_aktif: true, tanggal_selesai: '2027-01-02' })];
    assert.deepEqual(ringkasanAjaran(tahun, jalan, '2026-12-24').map((k) => [k.angka, k.keterangan]), [
      ['2026/2027', 'Terbuka, masih bisa diubah'],
      ['Ganjil', 'Sisa 9 hari, sampai 2 Januari 2027'],
      [2, '1 sudah terkunci'],
    ]);
    assert.deepEqual(ringkasanAjaran(null, null, '2026-12-24').map((k) => k.angka), ['-', '-', '-']);
  });
});

describe('pratinjau salin', () => {
  it('sumber bawaan adalah semester tepat sebelum tujuan', () => {
    const sumber = sumberPratinjau(DAFTAR, DAFTAR[2]);
    assert.deepEqual(sumber.map((s) => s.id), ['b', 'a', 'd']);
    assert.equal(sumberBawaan(sumber, DAFTAR[2]).id, 'a');
    assert.equal(sumberBawaan(sumberPratinjau(DAFTAR, DAFTAR[3]), DAFTAR[3]).id, 'b');
    assert.equal(sumberBawaan([], DAFTAR[0]), null);
  });

  it('enam angka; kunci yang tidak ada tidak ditulis nol', () => {
    const pratinjau = {
      kelas: [{ id: 1, murid_aktif: 30 }, { id: 2, murid_aktif: 28 }],
      ringkasan: { offering: { dibuat: 5 }, pengampu: { dibuat: 4 }, jadwal: { dibuat: 9, ditolak: 1 } },
    };
    assert.deepEqual(angkaPratinjau(pratinjau).map(([, n]) => n), [2, 58, 5, 4, 9, 1]);
    assert.deepEqual(angkaPratinjau({ kelas: [{ id: 1 }] }).map(([, n]) => n), [1, null, null, null, null, null]);
  });

  it('baris ditolak: judul, alasan, dan sisa yang tidak dikirim', () => {
    const hasil = jadwalDitolak({
      kelas: [{ id: 1, nama_kelas: 'X RPL 1' }],
      ringkasan: { jadwal: { ditolak: 250 } },
      jadwal_ditolak: [
        { jadwal_sumber_id: 'j', kelas_id: 1, offering_sumber_id: 'o', nama_mapel: 'Fisika', kode: 'BENTROK_GURU' },
        { jadwal_sumber_id: 'k', kelas_id: null, offering_sumber_id: null, nama_mapel: null, kode: 'BENTROK_NON_KBM' },
      ],
      jadwal_ditolak_terpotong: true,
    });
    assert.deepEqual(hasil.baris.map((b) => b.judul), ['X RPL 1, Fisika', 'Kegiatan non-KBM']);
    assert.ok(hasil.baris.every((b) => b.alasan));
    assert.deepEqual([hasil.selebihnya, hasil.terpotong], [248, true]);
  });
});
