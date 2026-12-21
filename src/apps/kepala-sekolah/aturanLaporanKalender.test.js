// Aturan murni Laporan Kalender kepala sekolah (opsi A): pemetaan jawaban server ke kolom pekan, kotak hari, tile, pola per hari,
// rincian, dan status semester. Kunci lama dan baru, null, kelas sebagian masuk, tingkat penuh, batas 399 hari, dan skala warna.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  RINCIAN, bucketPersen, detailHari, kelasKotak, persenKal, angkaTampil, rincianBawaan, rentangTanggal, statusSemester,
  susunBarisBulan, susunBarisGuru, susunBarisKelas, susunBarisMurid, susunBarisPekan, susunKalender, susunKolomPekan, susunPilihanSemesterKartu, susunPola, susunTileLapisan,
  tanggalHariPanjang, saringBarisGuru, teksAgendaMendatang, catatanPeringatan, adalahKalenderBelumDiatur,
} from './aturanLaporanKalender.js';

const hari = (tanggal, hariKe, pekanKe, lain = {}) => ({
  tanggal, hari_ke: hariKe, pekan_ke: pekanKe, status: 'TATAP_MUKA', agenda: [], kehadiran: null, realisasi: null, sebagian_kelas_masuk: false, ...lain,
});

const BADAN = {
  semester: { id: 's1', semester: 'ganjil', tahun_ajaran: '2026/2027', tanggal_mulai: '2026-12-02', tanggal_selesai: '2026-12-12', aktif: true },
  arsip: false,
  belum_mulai: false,
  zona: 'Asia/Jakarta',
  hari_ini: '2026-12-08',
  dari: '2026-12-02',
  sampai: '2026-12-12',
  peringatan: [],
  hari: [
    hari('2026-12-02', 3, 1, { kehadiran: { hari_wajib: 10, hadir: 9, persen: 90 }, realisasi: { jp_jatuh_tempo: 4, jp_terealisasi: 3, persen: 75 } }),
    hari('2026-12-03', 4, 1, { status: 'KEPERLUAN_LAIN', agenda: [{ nama: 'Ujian', jenis: 'PENILAIAN', lingkup: 'SEKOLAH' }] }),
    hari('2026-12-04', 5, 1, { status: 'LIBUR', agenda: [{ nama: 'Libur', jenis: 'LIBUR', lingkup: 'SEKOLAH' }] }),
    hari('2026-12-05', 6, 1),
    hari('2026-12-07', 1, 2, { agenda: [{ nama: 'Rapat', jenis: 'KEGIATAN', lingkup: 'SEKOLAH' }], kehadiran: { hari_wajib: 10, hadir: 10, persen: 100 } }),
    hari('2026-12-08', 2, 2, { status: 'LIBUR', sebagian_kelas_masuk: true, kehadiran: { hari_wajib: 3, hadir: 2, persen: 66.7 } }),
  ],
  pola_hari: [
    { hari_ke: 1, nama: 'Senin', jumlah_hari: 1, kehadiran: { hari_wajib: 10, hadir: 10, persen: 100 }, realisasi: null },
    { hari_ke: 3, nama: 'Rabu', jumlah_hari: 1, kehadiran: { hari_wajib: 10, hadir: 9, persen: 90 }, realisasi: { jp_jatuh_tempo: 4, jp_terealisasi: 3, persen: 75 } },
    { hari_ke: 4, nama: 'Kamis', jumlah_hari: 1, kehadiran: null, realisasi: null },
  ],
  hari_terendah: { kehadiran: 3, realisasi: null },
  agenda_mendatang: [{ mulai: '2026-12-10', selesai: '2026-12-12', nama: 'Libur Semester', jenis: 'LIBUR', lingkup: 'SEKOLAH', hari_lagi: 2 }],
};

const PEKAN = {
  semester: BADAN.semester,
  hari_ini: '2026-12-08',
  total: { pekan: 2, pekan_efektif: 2, pekan_tidak_efektif: 0, pekan_tatap_muka: 1, hari_efektif: 9 },
  bulan: [{ bulan: '2026-12', jumlah_pekan: 2, pekan_efektif: 2, pekan_tidak_efektif: 0, pekan_tatap_muka: 1, hari_efektif: 9 }],
  pekan: [
    {
      mulai: '2026-11-30', selesai: '2026-12-06', dari: '2026-12-02', sampai: '2026-12-06', bulan: '2026-12', efektif: true, nomor_pekan_efektif: 1,
      hari_efektif: 4, hari_kbm: 3, penggunaan: 'PENILAIAN_HARIAN', agenda_hari: [], keterangan: ['Ujian'], status: 'LEWAT',
    },
    {
      mulai: '2026-12-07', selesai: '2026-12-13', dari: '2026-12-07', sampai: '2026-12-12', bulan: '2026-12', efektif: true, nomor_pekan_efektif: 2,
      hari_efektif: 5, hari_kbm: 5, penggunaan: 'TATAP_MUKA', agenda_hari: [], keterangan: [], status: 'BERJALAN',
    },
  ],
};

describe('susunKalender', () => {
  it('memetakan kunci server ke bentuk layar tanpa menyimpan nama atau kunci asing', () => {
    const k = susunKalender(BADAN);
    assert.equal(k.hariIni, '2026-12-08');
    assert.equal(k.hari.length, 6);
    assert.deepEqual(k.hari[0].kehadiran, { hariWajib: 10, hadir: 9, persen: 90 });
    assert.deepEqual(k.hari[0].realisasi, { jpJatuhTempo: 4, jpTerealisasi: 3, persen: 75 });
    assert.equal(k.hari[5].sebagianKelasMasuk, true);
    assert.equal(k.hari[1].agenda[0].nama, 'Ujian');
    assert.equal(k.pola.length, 3);
    assert.deepEqual(k.hariTerendah, { kehadiran: 3, realisasi: null });
    assert.equal(k.agendaMendatang[0].hariLagi, 2);
  });

  it('kunci baru yang hilang (server lama): sebagian kelas masuk false, tanpa pola dan agenda mendatang', () => {
    const lama = { ...BADAN, hari: BADAN.hari.map((h) => { const salinan = { ...h }; delete salinan.sebagian_kelas_masuk; return salinan; }), pola_hari: undefined, hari_terendah: undefined, agenda_mendatang: undefined };
    const k = susunKalender(lama);
    assert.equal(k.hari.every((h) => h.sebagianKelasMasuk === false), true);
    assert.deepEqual(k.pola, []);
    assert.deepEqual(k.hariTerendah, { kehadiran: null, realisasi: null });
    assert.deepEqual(k.agendaMendatang, []);
  });

  it('bentuk asing menjadi null; status hari yang tidak dikenal dibuang; angka bukan bilangan menjadi null', () => {
    assert.equal(susunKalender(null), null);
    assert.equal(susunKalender({ hari: 'x' }), null);
    const k = susunKalender({ ...BADAN, hari: [hari('2026-12-02', 3, 1, { status: 'ANEH' }), hari('2026-12-03', 4, 1, { kehadiran: { hari_wajib: 'x', hadir: null, persen: NaN } })] });
    assert.equal(k.hari.length, 1);
    assert.deepEqual(k.hari[0].kehadiran, { hariWajib: null, hadir: null, persen: null });
  });

  it('semester tanpa kalender: hari kosong dikenali, begitu pula 409 SEMESTER_BELUM_DIATUR', () => {
    const kosong = susunKalender({ ...BADAN, hari: [], peringatan: ['SEMESTER_TANPA_TANGGAL'] });
    assert.equal(kosong.hari.length, 0);
    assert.equal(adalahKalenderBelumDiatur({ jenis: 'kalender_belum_diatur' }), true);
    assert.equal(adalahKalenderBelumDiatur({ jenis: 'jaringan' }), false);
  });

  it('agenda mendatang paling jauh 399 hari: hari_lagi dipakai apa adanya, tanpa dihitung ulang di perangkat', () => {
    const jauh = { ...BADAN, agenda_mendatang: [{ mulai: '2027-12-01', selesai: '2027-12-01', nama: 'X', jenis: 'KEGIATAN', lingkup: 'SEKOLAH', hari_lagi: 399 }] };
    assert.equal(susunKalender(jauh).agendaMendatang[0].hariLagi, 399);
    assert.equal(teksAgendaMendatang({ hariLagi: 0 }), 'Sedang berlangsung');
    assert.equal(teksAgendaMendatang({ hariLagi: 1 }), '1 hari lagi');
    assert.equal(teksAgendaMendatang({ hariLagi: 399 }), '399 hari lagi');
  });
});

describe('susunKolomPekan dan kotak hari', () => {
  const kolom = () => susunKolomPekan(PEKAN, susunKalender(BADAN));

  it('satu kolom satu pekan, enam kotak Senin sampai Sabtu; di luar semester ditandai luar', () => {
    const k = kolom();
    assert.equal(k.length, 2);
    assert.equal(k[0].hari.length, 6);
    assert.deepEqual(k[0].hari.map((h) => h.tanggal), ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    assert.equal(k[0].hari[0].luar, true);
    assert.equal(k[0].hari[1].luar, true);
    assert.equal(k[0].hari[2].luar, false);
    assert.equal(k[1].hari[5].luar, true, 'tanpa baris dari server berarti di luar semester');
  });

  it('kelas pekan: tidak efektif, tatap muka, keperluan lain; status dan nomor dari server', () => {
    const k = kolom();
    assert.equal(k[0].kelas, 'lain');
    assert.equal(k[1].kelas, 'tatap');
    assert.equal(k[0].status, 'LEWAT');
    assert.equal(k[1].status, 'BERJALAN');
    assert.equal(k[0].terpotong, true);
    const tidak = susunKolomPekan({ ...PEKAN, pekan: [{ ...PEKAN.pekan[0], efektif: false, penggunaan: null }] }, susunKalender(BADAN));
    assert.equal(tidak[0].kelas, 'tidak');
  });

  it('lapisan hari efektif: libur menjadi tidak; keperluan lain; hari belajar dengan agenda diberi tanda', () => {
    const k = kolom();
    const kelas = (tgl, lapisan = 'efektif') => kelasKotak(k.flatMap((p) => p.hari).find((h) => h.tanggal === tgl), lapisan);
    assert.equal(kelas('2026-12-02'), 'tatap');
    assert.equal(kelas('2026-12-03'), 'lain');
    assert.equal(kelas('2026-12-04'), 'tidak');
    assert.equal(kelas('2026-12-07'), 'tatap info');
    assert.equal(kelas('2026-11-30'), 'luar');
  });

  it('lapisan kehadiran dan realisasi: skala warna dari persen; tanpa data menjadi belum; libur tanpa angka menjadi tidak', () => {
    const semua = kolom().flatMap((p) => p.hari);
    const cari = (tgl) => semua.find((h) => h.tanggal === tgl);
    assert.equal(kelasKotak(cari('2026-12-02'), 'hadir'), 'b2');
    assert.equal(kelasKotak(cari('2026-12-07'), 'hadir'), 'b5');
    assert.equal(kelasKotak(cari('2026-12-05'), 'hadir'), 'belum');
    assert.equal(kelasKotak(cari('2026-12-04'), 'hadir'), 'tidak');
    assert.equal(kelasKotak(cari('2026-12-02'), 'meng'), 'b1');
    assert.equal(kelasKotak(cari('2026-12-07'), 'meng'), 'belum');
  });

  it('libur dengan sebagian kelas masuk dan berangka memakai skala; libur penuh berangka (tingkat dibuka) juga memakai angkanya', () => {
    const semua = kolom().flatMap((p) => p.hari);
    const sebagian = semua.find((h) => h.tanggal === '2026-12-08');
    assert.equal(sebagian.sebagianKelasMasuk, true);
    assert.equal(kelasKotak(sebagian, 'efektif'), 'tidak', 'lapisan efektif mengikuti status server');
    assert.equal(kelasKotak(sebagian, 'hadir'), 'b1');
    const penuh = { ...sebagian, sebagianKelasMasuk: false };
    assert.equal(kelasKotak(penuh, 'hadir'), 'b1');
  });
});

describe('skala warna dan format angka', () => {
  it('bucketPersen mengikuti batas rancangan: 89, 91, 93, 95', () => {
    assert.equal(bucketPersen(88.9), 'b1');
    assert.equal(bucketPersen(89), 'b2');
    assert.equal(bucketPersen(90.9), 'b2');
    assert.equal(bucketPersen(91), 'b3');
    assert.equal(bucketPersen(93), 'b4');
    assert.equal(bucketPersen(95), 'b5');
    assert.equal(bucketPersen(100), 'b5');
    assert.equal(bucketPersen(null), null);
  });

  it('persenKal: satu desimal koma, bilangan bulat tanpa desimal, di bawah 100 tidak dibulatkan menjadi 100, null menjadi tanda hubung', () => {
    assert.equal(persenKal(93.04), '93');
    assert.equal(persenKal(93.45), '93,5');
    assert.equal(persenKal(99.97), '99,9');
    assert.equal(persenKal(100), '100');
    assert.equal(persenKal(0), '0');
    assert.equal(persenKal(null), '-');
    assert.equal(persenKal(undefined), '-');
  });

  it('angkaTampil memakai titik ribuan', () => {
    assert.equal(angkaTampil(1551), '1.551');
    assert.equal(angkaTampil(12), '12');
    assert.equal(angkaTampil(null), '-');
  });

  it('tanggal: rentang singkat dan tanggal hari panjang', () => {
    assert.equal(rentangTanggal('2026-07-13', '2026-12-19'), '13 Jul 2026 sampai 19 Des 2026');
    assert.equal(tanggalHariPanjang('2026-11-30'), 'Senin, 30 November 2026');
    assert.equal(tanggalHariPanjang('2026-12-06'), 'Minggu, 6 Desember 2026');
    assert.equal(tanggalHariPanjang('rusak'), '-');
  });
});

describe('tile per lapisan', () => {
  it('hari efektif dari total pekan-efektif: pekan keperluan lain = efektif dikurangi tatap muka', () => {
    const t = susunTileLapisan('efektif', { pekan: PEKAN });
    assert.deepEqual(t.map((x) => [x.label, x.nilai]), [['Pekan efektif', '2'], ['Pekan tatap muka', '1'], ['Pekan keperluan lain', '1'], ['Hari efektif', '9']]);
    assert.equal(t[0].bantu, 'dari 2 pekan');
  });

  it('kehadiran dan realisasi dari total masing-masing; tanpa total mengembalikan larik kosong', () => {
    const hadir = susunTileLapisan('hadir', {
      kehadiran: { hari_sekolah: 131, total: { jumlah_siswa: 24, hari_wajib: 101, hadir: 14, alpa: 61, persen_hadir: 13.86 } },
    });
    assert.deepEqual(hadir.map((x) => [x.label, x.nilai, x.satuan ?? '']), [['Murid', '24', ''], ['Hari wajib', '131', ''], ['Alpa', '61', ''], ['Persen hadir', '13,9', '%']]);
    assert.equal(hadir[3].bantu, '14 dari 101 hari wajib');
    const meng = susunTileLapisan('meng', { realisasi: { total: { jp_terjadwal: 1572, jp_jatuh_tempo: 1551, jp_terealisasi: 132, persen_terealisasi: 8.51 } } });
    assert.deepEqual(meng.map((x) => x.nilai), ['1.572', '1.551', '132', '8,5']);
    assert.deepEqual(susunTileLapisan('hadir', { kehadiran: { total: null } }), []);
    assert.deepEqual(susunTileLapisan('meng', {}), []);
  });
});

describe('pola per hari', () => {
  const k = susunKalender(BADAN);

  it('hari efektif: jumlah hari bukan libur untuk tiap hari dalam seminggu', () => {
    const p = susunPola(k, 'efektif');
    assert.deepEqual(p.nilai, [1, 0, 1, 1, 0, 1]);
    assert.equal(p.rendah, null);
    assert.match(p.keterangan, /Jumlah hari efektif/);
  });

  it('kehadiran: persen dari pola server, hari terendah dari server, tertinggi dihitung dari nilai', () => {
    const p = susunPola(k, 'hadir');
    assert.deepEqual(p.nilai, [100, null, 90, null, null, null]);
    assert.equal(p.rendah, 2, 'hari_ke 3 menjadi indeks 2');
    assert.equal(p.tinggi, 0);
    assert.match(p.keterangan, /Hari terendah: Rabu \(90%\), tertinggi: Senin \(100%\)/);
  });

  it('realisasi dengan satu hari berdata: tanpa terendah (server null), keterangan tanpa hari terendah', () => {
    const p = susunPola(k, 'meng');
    assert.deepEqual(p.nilai, [null, null, 75, null, null, null]);
    assert.equal(p.rendah, null);
    assert.doesNotMatch(p.keterangan, /terendah/);
  });

  it('tanpa nilai sama sekali: kosong menandai belum ada data', () => {
    const kosong = susunKalender({ ...BADAN, pola_hari: [] });
    assert.equal(susunPola(kosong, 'hadir').kosong, true);
  });
});

describe('detail hari', () => {
  const kolom = susunKolomPekan(PEKAN, susunKalender(BADAN));
  const cari = (tgl) => kolom.flatMap((p) => p.hari.map((h) => ({ h, pekan: p }))).find((x) => x.h.tanggal === tgl);

  it('hari belajar dengan data: tag, angka hadir dan terlaksana, agenda', () => {
    const { h, pekan } = cari('2026-12-02');
    const d = detailHari(h, pekan);
    assert.equal(d.judul, 'Rabu, 2 Desember 2026');
    assert.equal(d.pekan, 'Pekan 1');
    assert.equal(d.tag.teks, 'Hari belajar biasa');
    assert.equal(d.hadir, 'Hadir 9 dari 10 murid (90%)');
    assert.equal(d.realisasi, 'Terlaksana 3 dari 4 JP (75%)');
    assert.deepEqual(d.agenda, []);
  });

  it('keperluan lain, hari belajar dengan agenda, libur', () => {
    assert.equal(detailHari(cari('2026-12-03').h, cari('2026-12-03').pekan).tag.teks, 'Hari penilaian atau ujian');
    assert.equal(detailHari(cari('2026-12-07').h, cari('2026-12-07').pekan).tag.teks, 'Hari belajar, ada agenda');
    assert.equal(detailHari(cari('2026-12-04').h, cari('2026-12-04').pekan).tag.teks, 'Libur');
  });

  it('libur dengan sebagian kelas masuk membawa keterangan dan angka hadirnya', () => {
    const { h, pekan } = cari('2026-12-08');
    const d = detailHari(h, pekan);
    assert.equal(d.tag.teks, 'Libur');
    assert.equal(d.sebagianKelasMasuk, true);
    assert.equal(d.hadir, 'Hadir 2 dari 3 murid (66,7%)');
  });
});

describe('semester', () => {
  const MENTAH = [
    { id: 'a', label: 'Genap 2026/2027', tahun_ajaran: { id: 1, nama: '2026/2027' }, is_aktif: false, tanggal_mulai: '2027-01-04', tanggal_selesai: '2027-06-19' },
    { id: 'b', label: 'Ganjil 2026/2027', tahun_ajaran: { id: 1, nama: '2026/2027' }, is_aktif: true, tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19' },
    { id: 'c', label: 'Ganjil 2025/2026', tahun_ajaran: { id: 2, nama: '2025/2026' }, is_aktif: false, tanggal_mulai: null, tanggal_selesai: null },
    { id: 'd', label: 'Genap 2025/2026', is_aktif: false, tanggal_mulai: '2026-01-05', tanggal_selesai: '2026-06-20' },
    { label: 'tanpa id' },
  ];

  it('dikelompokkan menurut tahun ajaran sesuai urutan server; tanpa id dibuang; tanpa tahun ajaran masuk kelompok sendiri', () => {
    const g = susunPilihanSemesterKartu(MENTAH);
    assert.deepEqual(g.map((x) => x.tahunAjaran), ['2026/2027', '2025/2026', 'Tahun ajaran lain']);
    assert.deepEqual(g[0].semester.map((s) => s.id), ['a', 'b']);
    assert.equal(g[0].semester[1].aktif, true);
    assert.equal(g[1].semester[0].mulai, null);
    assert.equal(g[2].semester[0].id, 'd');
  });

  it('status: aktif, selesai, belum mulai menurut hari ini dari server; tanpa tanggal tidak menebak', () => {
    assert.equal(statusSemester({ aktif: true, mulai: '2026-07-13', selesai: '2026-12-19' }, '2026-12-16'), 'aktif');
    assert.equal(statusSemester({ aktif: false, mulai: '2026-01-05', selesai: '2026-06-20' }, '2026-12-16'), 'selesai');
    assert.equal(statusSemester({ aktif: false, mulai: '2027-01-04', selesai: '2027-06-19' }, '2026-12-16'), 'belum');
    assert.equal(statusSemester({ aktif: false, mulai: null, selesai: null }, '2026-12-16'), 'selesai');
  });
});

describe('rincian', () => {
  it('tab bawaan mengikuti lapisan', () => {
    assert.equal(rincianBawaan('efektif'), 'bulan');
    assert.equal(rincianBawaan('hadir'), 'kelas');
    assert.equal(rincianBawaan('meng'), 'meng');
    assert.deepEqual(RINCIAN.map((r) => r.id), ['bulan', 'pekan', 'meng', 'kelas', 'murid']);
  });

  it('baris guru: urutan server, guru tidak aktif, persen null saat tanpa jatuh tempo; saringan cari dan di bawah 80%', () => {
    const baris = susunBarisGuru([
      { nama_guru: 'Andi', nama_mapel: 'Matematika', nama_kelas: 'X A', jp_terjadwal: 10, jp_jatuh_tempo: 10, jp_terealisasi: 7, persen_terealisasi: 70 },
      { nama_guru: null, nama_mapel: 'Seni', nama_kelas: 'X B', jp_terjadwal: 4, jp_jatuh_tempo: 0, jp_terealisasi: 0, persen_terealisasi: null },
      { nama_guru: 'Budi', nama_mapel: 'Fisika', nama_kelas: null, jp_terjadwal: 6, jp_jatuh_tempo: 6, jp_terealisasi: 6, persen_terealisasi: 100 },
    ]);
    assert.deepEqual(baris.map((b) => b.guru), ['Andi', 'Guru tidak aktif', 'Budi']);
    assert.equal(baris[2].kelas, 'Tanpa kelas');
    assert.equal(baris[1].persen, null);
    assert.equal(saringBarisGuru(baris, { q: 'fisi', rendah: false }).length, 1);
    assert.equal(saringBarisGuru(baris, { q: '', rendah: true }).length, 1, 'hanya yang berpersen di bawah 80');
    assert.equal(saringBarisGuru(baris, { q: 'zzz', rendah: false }).length, 0);
  });

  it('baris murid: persen dari server, hari wajib nol tanpa persen', () => {
    const baris = susunBarisMurid([
      { siswa_id: 'x', nama: 'Aditya', kelas_id: 1, nama_kelas: 'X RPL 1', hari_wajib: 4, hadir: 1, terlambat: 0, izin: 0, sakit: 0, alpa: 2, persen_hadir: 25 },
      { siswa_id: 'y', nama: 'Bimo', kelas_id: 1, nama_kelas: 'X RPL 1', hari_wajib: 0, hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0, persen_hadir: null },
    ]);
    assert.equal(baris[0].persen, 25);
    assert.equal(baris[1].persen, null);
    assert.equal(baris[0].id, 'x');
  });
});

describe('baris rincian bulan, pekan, dan kelas', () => {
  it('bulan: label panjang dan angka dari server', () => {
    const b = susunBarisBulan(PEKAN.bulan);
    assert.deepEqual(b[0], { kunci: '2026-12', label: 'Desember 2026', jumlahPekan: 2, pekanEfektif: 2, tidakEfektif: 0, tatapMuka: 1, hariEfektif: 9 });
  });

  it('pekan: rentang Senin sampai Minggu, penggunaan, keterangan, pekan sebagian; pekan belum berjalan diberi tanda', () => {
    const baris = susunBarisPekan(susunKolomPekan(PEKAN, susunKalender(BADAN)));
    assert.equal(baris[0].rentang, '30 Nov 2026 sampai 6 Des 2026');
    assert.equal(baris[0].nomorEfektif, 1);
    assert.equal(baris[0].penggunaan.teks, 'Keperluan lain');
    assert.equal(baris[0].keterangan, 'Ujian');
    assert.equal(baris[0].terpotong, true);
    assert.equal(baris[1].keterangan, '-');
    assert.equal(baris[1].penggunaan.teks, 'Tatap muka');
    const belum = susunBarisPekan(susunKolomPekan({ ...PEKAN, pekan: [{ ...PEKAN.pekan[1], status: 'BELUM' }] }, susunKalender(BADAN)));
    assert.equal(belum[0].penggunaan.teks, 'Belum berjalan');
    const tanpa = susunBarisPekan(susunKolomPekan({ ...PEKAN, pekan: [{ ...PEKAN.pekan[0], efektif: false, nomor_pekan_efektif: null, penggunaan: null }] }, susunKalender(BADAN)));
    assert.equal(tanpa[0].penggunaan.teks, 'Tidak efektif');
    assert.equal(tanpa[0].nomorEfektif, null);
  });

  it('kelas: angka dari server dan potongan batang bertumpuk tidak negatif', () => {
    const b = susunBarisKelas([{ kelas_id: 1, nama_kelas: 'X RPL 1', jumlah_siswa: 10, hari_wajib: 46, hadir: 11, terlambat: 1, izin: 1, sakit: 2, alpa: 24, persen_hadir: 23.9 }]);
    assert.deepEqual(b[0].tumpuk, { hadir: 10, terlambat: 1, izin: 1, sakit: 2, alpa: 24 });
    assert.equal(b[0].persen, 23.9);
    assert.equal(susunBarisKelas([{ kelas_id: 2, nama_kelas: null, jumlah_siswa: 1, hari_wajib: 1, hadir: 0, terlambat: 1, izin: 0, sakit: 0, alpa: 0, persen_hadir: 0 }])[0].tumpuk.hadir, 0);
  });

  it('kelas dan murid: Hadir tepat waktu dari kunci server, cadangan hadir dikurangi terlambat untuk server lama, hadir server tidak diubah', () => {
    const baru = { kelas_id: 1, nama_kelas: 'X RPL 1', jumlah_siswa: 2, hari_wajib: 40, hadir: 35, hadir_tepat_waktu: 31, terlambat: 4, izin: 2, sakit: 1, alpa: 1, persen_hadir: 87.5 };
    const lama = { ...baru }; delete lama.hadir_tepat_waktu;
    const [kelasBaru] = susunBarisKelas([baru]);
    const [kelasLama] = susunBarisKelas([lama]);
    assert.equal(kelasBaru.hadirTepatWaktu, 31);
    assert.equal(kelasBaru.hadir, 35, 'hadir server tetap termasuk terlambat');
    assert.equal(kelasBaru.persen, 87.5);
    assert.deepEqual(kelasBaru.tumpuk, { hadir: 31, terlambat: 4, izin: 2, sakit: 1, alpa: 1 });
    assert.equal(kelasLama.hadirTepatWaktu, 31);
    assert.deepEqual(kelasLama.tumpuk, kelasBaru.tumpuk);
    const murid = { siswa_id: 'a', nama: 'Murid A', nama_kelas: 'X RPL 1', hari_wajib: 20, hadir: 20, hadir_tepat_waktu: 17, terlambat: 3, izin: 0, sakit: 0, alpa: 0, persen_hadir: 100 };
    const [a] = susunBarisMurid([murid]);
    assert.deepEqual([a.hadirTepatWaktu, a.terlambat, a.persen], [17, 3, 100]);
    assert.equal(susunBarisMurid([{ ...murid, hadir_tepat_waktu: undefined }])[0].hadirTepatWaktu, 17);
    assert.equal(susunBarisMurid([{ siswa_id: 'z', hadir: null, terlambat: 1 }])[0].hadirTepatWaktu, null);
  });

  it('tile persen hadir tetap "hadir dari hari wajib" dari total.hadir (termasuk terlambat), bukan hadir tepat waktu', () => {
    const t = susunTileLapisan('hadir', {
      kehadiran: { hari_sekolah: 20, total: { jumlah_siswa: 2, hari_wajib: 40, hadir: 35, hadir_tepat_waktu: 31, terlambat: 4, alpa: 1, persen_hadir: 87.5 } },
    });
    assert.equal(t[3].bantu, '35 dari 40 hari wajib');
    assert.equal(t[3].nilai, '87,5');
  });
});

describe('peringatan', () => {
  it('kode dikenal menjadi kalimat tanpa ganda; kode asing diabaikan', () => {
    const t = catatanPeringatan(['SEMESTER_TANPA_TANGGAL', 'POLA_BELUM_DIATUR', 'POLA_TIDAK_LENGKAP', 'ANEH'], { adaAngka: true });
    assert.equal(t.length, 2);
    assert.equal(catatanPeringatan(null, { adaAngka: false }).length, 0);
  });
});
