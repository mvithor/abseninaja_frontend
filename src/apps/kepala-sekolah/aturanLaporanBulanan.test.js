import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  KETERANGAN_PERSEN_CADANGAN, LAMPIRAN, PESAN_PERINGATAN_UMUM, PESAN_TANPA_SEMESTER, geserBulanTeks, keMurid, labelBulanPanjang, labelSingkatBulan,
  namaBerkasLaporan, paramLampiran, pemisahanHadir, persenTampil, selisihTampil, statusKartu, susunDaftarBulan, susunRingkasan,
  statusLaporan, susunRingkasanTahun, tahunPilihan, tanggalPanjang,
} from './aturanLaporanBulanan.js';

const jawaban = (ubah = {}) => ({
  meta: { bulan: '2026-11', semester: { id: 's1' }, peringatan: [] },
  hari: { hariWajib: 20, hariSekolahKalender: 24 },
  gerbang: { populasi: 40, kesempatan: 800, hadir: 600, persen: 75, alternatifSemuaHariWajib: null },
  mapel: { guruTerjadwal: 12, guruTerjadwalMengisi: 9, slotTerjadwal: 1200, slotTerisi: 300, persen: 25 },
  temuan: [{ kode: 'MAPEL_PENOPANG', kalimat: 'Satu guru menopang 30% pengisian.' }, { kode: 'X', kalimat: 'y' }],
  pertanyaan: [{ no: 1 }],
  ...ubah,
});

describe('bulan', () => {
  it('menggeser bulan lintas tahun dan menulis label panjang', () => {
    assert.equal(geserBulanTeks('2026-01', -1), '2025-12');
    assert.equal(geserBulanTeks('2026-01', -13), '2024-12');
    assert.equal(geserBulanTeks('2026-12', 1), '2027-01');
    assert.equal(labelBulanPanjang('2026-02'), 'Februari 2026');
    assert.equal(labelBulanPanjang('aneh'), 'aneh');
  });
});

describe('lampiran dan nama berkas', () => {
  it('nomor dikirim urut dan unik; tanpa pilihan menjadi teks kosong', () => {
    assert.equal(paramLampiran([3, 1, 2]), '1,2,3');
    assert.equal(paramLampiran([2, 2]), '2');
    assert.equal(paramLampiran([]), '');
    assert.equal(paramLampiran([9]), '');
    assert.deepEqual(LAMPIRAN.map((l) => l.nomor), [1, 2, 3]);
  });

  it('nama berkas memuat bulan laporan', () => {
    assert.equal(namaBerkasLaporan('2026-11'), 'Laporan-Bulanan-2026-11.pdf');
  });
});

// Contoh 20 hari wajib, 1 murid: 17 tepat waktu dan 3 terlambat (hadir 20, termasuk terlambat).
const gerbangDipisah = (ubah = {}) => ({
  populasi: 1, kesempatan: 20, hadir: 20, hadirTepatWaktu: 17, terlambat: 3, belumTercatat: 0, persen: 100, alternatifSemuaHariWajib: null, ...ubah,
});
const dipisah = (ubahGerbang = {}, meta = {}) => susunRingkasan(jawaban({
  meta: { ...jawaban().meta, ...meta }, gerbang: gerbangDipisah(ubahGerbang),
}));

describe('pemisahan Hadir (tepat waktu) dan Terlambat', () => {
  it('contoh 20 hari wajib: 17 tepat waktu dan 3 terlambat terbawa, hadir tetap 20 dan persen dari server', () => {
    const { gerbang } = dipisah();
    assert.equal(gerbang.hadirTepatWaktu, 17);
    assert.equal(gerbang.terlambat, 3);
    assert.equal(gerbang.hadir, 20);
    assert.equal(gerbang.persen, 100);
    assert.deepEqual(pemisahanHadir(gerbang), { tepatWaktu: 17, terlambat: 3 });
  });

  it('invarian dari hasil pemisahanHadir: tepat waktu + terlambat = hadir, dan + belum tercatat = kesempatan', () => {
    const { gerbang } = dipisah();
    const { tepatWaktu, terlambat } = pemisahanHadir(gerbang);
    assert.equal(tepatWaktu + terlambat, gerbang.hadir);
    assert.equal(tepatWaktu + terlambat + gerbangDipisah().belumTercatat, gerbang.kesempatan);
    assert.equal(pemisahanHadir({ ...gerbang, hadir: gerbang.hadir + 1 }), null);
    assert.equal(pemisahanHadir({ ...gerbang, hadirTepatWaktu: tepatWaktu - 1 }), null);
  });

  it('hadir null, tidak ada, bukan angka, atau NaN: kembali ke tata letak lama walau 17 tepat waktu dan 3 terlambat', () => {
    [null, undefined, '20', NaN, Infinity, {}].forEach((nilai) => {
      const { gerbang } = dipisah({ hadir: nilai });
      assert.equal(gerbang.hadir, null, String(nilai));
      assert.equal(pemisahanHadir(gerbang), null, String(nilai));
      assert.equal(pemisahanHadir({ hadirTepatWaktu: 17, terlambat: 3, hadir: nilai }), null, `mentah ${String(nilai)}`);
    });
    const tanpaKunci = gerbangDipisah();
    delete tanpaKunci.hadir;
    assert.equal(pemisahanHadir(tanpaKunci), null);
  });

  it('hadirTepatWaktu 0 dengan terlambat di atas 0 tetap dipisah (semua yang hadir terlambat)', () => {
    const { gerbang } = dipisah({ hadirTepatWaktu: 0, terlambat: 3, hadir: 3 });
    assert.equal(gerbang.hadirTepatWaktu, 0);
    assert.deepEqual(pemisahanHadir(gerbang), { tepatWaktu: 0, terlambat: 3 });
  });

  it('server lama tanpa kunci: terlambat null dan tata letak lama (pemisahan null)', () => {
    const { gerbang } = susunRingkasan(jawaban());
    assert.equal(gerbang.hadirTepatWaktu, null);
    assert.equal(gerbang.terlambat, null);
    assert.equal(pemisahanHadir(gerbang), null);
  });

  it('kunci bukan angka menjadi null; satu kunci saja tidak cukup untuk memisahkan', () => {
    ['3', null, undefined, NaN, Infinity, {}, [3], true].forEach((nilai) => {
      const { gerbang } = dipisah({ terlambat: nilai });
      assert.equal(gerbang.terlambat, null, String(nilai));
      assert.equal(pemisahanHadir(gerbang), null, String(nilai));
    });
    assert.equal(dipisah({ hadirTepatWaktu: '17' }).gerbang.hadirTepatWaktu, null);
    assert.equal(pemisahanHadir(dipisah({ hadirTepatWaktu: '17' }).gerbang), null);
  });

  it('terlambat 0 tetap angka 0 (bukan null) dan memisahkan dengan benar', () => {
    const { gerbang } = dipisah({ hadirTepatWaktu: 20, terlambat: 0 });
    assert.equal(gerbang.terlambat, 0);
    assert.deepEqual(pemisahanHadir(gerbang), { tepatWaktu: 20, terlambat: 0 });
  });

  it('jumlah yang tidak sama dengan hadir, atau angka negatif, kembali ke tata letak lama', () => {
    assert.equal(pemisahanHadir(dipisah({ hadirTepatWaktu: 17, terlambat: 2 }).gerbang), null);
    assert.equal(pemisahanHadir(dipisah({ hadirTepatWaktu: 23, terlambat: -3 }).gerbang), null);
    assert.equal(pemisahanHadir(undefined), null);
  });

  it('keterangan persen dari server dipakai (istilah lama menjadi murid); tanpa itu, kalimat cadangan', () => {
    assert.equal(dipisah().gerbang.keteranganPersen, 'Persen hadir menghitung terlambat sebagai hadir.');
    assert.equal(KETERANGAN_PERSEN_CADANGAN, 'Persen hadir menghitung terlambat sebagai hadir.');
    assert.equal(dipisah({}, { definisi: { keteranganPersen: 'Persen siswa hadir termasuk terlambat.' } }).gerbang.keteranganPersen,
      'Persen murid hadir termasuk terlambat.');
    ['', '   ', 5, null].forEach((nilai) => {
      assert.equal(dipisah({}, { definisi: { keteranganPersen: nilai } }).gerbang.keteranganPersen, KETERANGAN_PERSEN_CADANGAN);
    });
    assert.equal(dipisah({}, { definisi: null }).gerbang.keteranganPersen, KETERANGAN_PERSEN_CADANGAN);
  });

  it('keterangan berisi tag HTML dibawa apa adanya sebagai teks (React yang meloloskannya), kata lama tetap menjadi murid', () => {
    const { gerbang } = dipisah({}, { definisi: { keteranganPersen: '<b>Persen</b> siswa & Siswa hadir.' } });
    assert.equal(gerbang.keteranganPersen, '<b>Persen</b> murid & Murid hadir.');
  });

  it('kunci yang tidak punya tempat tampil (pekan, kelas, tingkat, harian) tidak dipetakan', () => {
    const { gerbang } = dipisah({
      perKelas: [{ kelas: 'VII-A', hadirTepatWaktu: 17, terlambat: 3 }], perTingkat: [{ hadirTepatWaktu: 17 }],
      harianDanMingguan: { mingguan: [{ hadirTepatWaktu: 3, terlambat: 3 }] },
    });
    assert.deepEqual(Object.keys(gerbang).sort(), [
      'hadir', 'hadirTepatWaktu', 'hariSekolah', 'hariWajib', 'kesempatan', 'keteranganPersen', 'murid', 'persen', 'terlambat',
    ]);
  });
});

describe('ringkasan layar', () => {
  it('daftar nama dan blok rincian dari jawaban server tidak ikut; kalimat temuan dari server memang ditampilkan', () => {
    const badan = jawaban({
      gerbang: {
        ...jawaban().gerbang,
        perKelas: [{ kelas: 'VII A', wali: 'Guru Uji Wali' }],
        tidakPernahMemindai: { jumlah: 1, daftar: [{ nama: 'Murid Uji Satu', kelas: 'VII A' }] },
      },
      mapel: { ...jawaban().mapel, guruTeratas: [{ nama: 'Guru Uji Satu' }], penopang: { namaTertinggi: 'Guru Uji Satu' } },
    });
    const ringkasan = susunRingkasan(badan);
    assert.doesNotMatch(JSON.stringify(ringkasan), /Uji/);
    assert.deepEqual(ringkasan.gerbang, {
      persen: 75, hadir: 600, hadirTepatWaktu: null, terlambat: null, keteranganPersen: KETERANGAN_PERSEN_CADANGAN,
      kesempatan: 800, murid: 40, hariWajib: 20, hariSekolah: 24,
    });
    assert.deepEqual(ringkasan.mapel, {
      guruMengisi: 9, guruTerjadwal: 12, slotTerisi: 300, slotTerjadwal: 1200, persen: 25,
    });
    assert.equal(ringkasan.jumlahTemuan, 2);
    assert.equal(ringkasan.jumlahPertanyaan, 1);
    assert.equal(ringkasan.kosong, false);
  });

  it('bentuk asing menjadi null, bukan angka palsu', () => {
    [null, undefined, '<html>', [], {}, jawaban({ temuan: null }), jawaban({ gerbang: 5 })].forEach((badan) => {
      assert.equal(susunRingkasan(badan), null, JSON.stringify(badan));
    });
  });

  it('peringatan memakai bahasa sehari-hari dengan istilah murid; kode tak dikenal memakai kalimat umum', () => {
    const ringkasan = susunRingkasan(jawaban({
      meta: {
        semester: null,
        peringatan: [
          { kode: 'SEMESTER_TANPA_TANGGAL', teks: 'teks server' },
          { kode: 'SISWA_TANPA_HARI_WAJIB', teks: '3 siswa yang baru masuk tidak punya hari wajib. Siswa itu dikecualikan.' },
          { kode: 'KODE_BARU', teks: 'istilah teknis baru' },
        ],
      },
    }));
    assert.deepEqual(ringkasan.peringatan.map((p) => p.kode), ['SEMESTER_TANPA_TANGGAL', 'SISWA_TANPA_HARI_WAJIB', 'KODE_BARU', 'TANPA_SEMESTER']);
    assert.match(ringkasan.peringatan[0].teks, /Tanggal semester belum diisi/);
    assert.match(ringkasan.peringatan[1].teks, /^3 murid yang baru masuk atau sudah keluar/);
    assert.doesNotMatch(ringkasan.peringatan[1].teks, /siswa/i);
    assert.equal(ringkasan.peringatan[2].teks, PESAN_PERINGATAN_UMUM);
    assert.equal(ringkasan.peringatan[3].teks, PESAN_TANPA_SEMESTER);
  });

  it('catatan pada hari tidak wajib bagi kelas: jumlah catatan dari server, tidak dihitung; tanpa angka memakai "Beberapa"', () => {
    const teksUntuk = (teks) => susunRingkasan(jawaban({
      meta: { semester: { id: 's1' }, peringatan: [{ kode: 'CATATAN_PADA_HARI_TIDAK_WAJIB_KELAS', teks }] },
    })).peringatan[0].teks;
    assert.equal(
      teksUntuk('12 catatan presensi jatuh pada hari yang ditutup agenda bagi tingkat atau kelas siswanya; tidak dihitung.'),
      '12 catatan kehadiran ada pada hari yang tidak wajib bagi kelas muridnya menurut agenda sekolah, '
      + 'jadi tidak dihitung, baik sebagai hadir maupun sebagai hari wajib.',
    );
    assert.match(teksUntuk('teks tanpa angka'), /^Beberapa catatan kehadiran /);
  });

  it('absensi mapel sesudah jam pulang pada hari pulang cepat: jumlah jam pelajaran dari server, bukan kewajiban', () => {
    const teksUntuk = (teks) => susunRingkasan(jawaban({
      meta: { semester: { id: 's1' }, peringatan: [{ kode: 'CATATAN_PADA_SLOT_SESUDAH_JAM_PULANG', teks }] },
    })).peringatan[0].teks;
    assert.equal(
      teksUntuk('14 jam pelajaran sesudah jam pulang pada hari Pulang Cepat terisi absensi mata pelajaran; tidak dihitung pada Bagian B.'),
      '14 jam pelajaran sesudah jam pulang pada hari pulang cepat tetap diisi absensi mata pelajaran. '
      + 'Isiannya tersimpan, tetapi jam itu tidak dihitung sebagai kewajiban guru.',
    );
    assert.match(teksUntuk('teks tanpa angka'), /^Beberapa jam pelajaran sesudah jam pulang /);
  });

  it('kosong hanya bila tidak ada catatan sama sekali; hadir manual atau absensi mapel membuatnya tidak kosong', () => {
    const tanpa = { gerbang: { ...jawaban().gerbang, kesempatan: 0, hadir: 0, persen: null }, mapel: { ...jawaban().mapel, slotTerisi: 0 } };
    assert.equal(susunRingkasan(jawaban(tanpa)).kosong, true);
    assert.equal(susunRingkasan(jawaban({ ...tanpa, mapel: jawaban().mapel })).kosong, false);
    assert.equal(susunRingkasan(jawaban({ ...tanpa, gerbang: { ...tanpa.gerbang, alternatifSemuaHariWajib: { hadir: 2 } } })).kosong, false);
  });
});

const baruLengkap = () => jawaban({
  meta: {
    bulan: '2026-12', label: 'Desember 2026', sementara: true, sampaiTanggal: '2026-12-16', dataSedikit: false,
    namaBerkas: 'Laporan_Desember_2026_SMK-Contoh.pdf', bulanSebelumnya: '2026-11', semester: { id: 's1' }, peringatan: [],
  },
  gerbang: {
    ...jawaban().gerbang, selisihBulanLalu: { poin: -59.375, arah: 'TURUN' },
    hadirPenuh: { jumlah: 7 }, tidakPernahMemindai: { jumlah: 0 }, jarangMemindai: { jumlah: 4 },
  },
  mapel: { ...jawaban().mapel, selisihBulanLalu: { poin: 39.26, arah: 'NAIK' } },
  temuan: [
    { kode: 'A', tingkat: 'info', kalimat: 'Naik dari bulan lalu.', bagian: 'A' },
    { kode: 'B', tingkat: 'perhatian', kalimat: '12 Desember tanpa pemindaian.', bagian: 'A' },
  ],
  pertanyaan: [{ no: 1, pertanyaan: 'Apa status 12 Desember?', pengaruh: 'Menentukan angka gerbang.', kode: 'B' }],
  catatan: [{ kode: 'SEMENTARA', kalimat: 'Bulan masih berjalan.' }],
});

describe('kunci tambahan dari backend (K5)', () => {
  it('meta: sementara, data sedikit, nama berkas resmi, dan bulan pembanding diteruskan', () => {
    const r = susunRingkasan(baruLengkap());
    assert.equal(r.label, 'Desember 2026');
    assert.equal(r.sementara, true);
    assert.equal(r.sampaiTanggal, '2026-12-16');
    assert.equal(r.dataSedikit, false);
    assert.equal(r.namaBerkas, 'Laporan_Desember_2026_SMK-Contoh.pdf');
    assert.equal(r.bulanSebelumnya, '2026-11');
  });

  it('selisih bulan lalu membawa poin dan arah dari server; tanpa pembanding semuanya null', () => {
    const r = susunRingkasan(baruLengkap());
    assert.deepEqual(r.selisih, { gerbang: { poin: -59.375, arah: 'TURUN' }, mapel: { poin: 39.26, arah: 'NAIK' } });
    const awal = susunRingkasan(jawaban({
      meta: { semester: { id: 's' }, peringatan: [], bulanSebelumnya: null },
      gerbang: { ...jawaban().gerbang, selisihBulanLalu: null },
      mapel: { ...jawaban().mapel, selisihBulanLalu: null },
    }));
    assert.deepEqual(awal.selisih, { gerbang: null, mapel: null });
    assert.equal(awal.bulanSebelumnya, null);
  });

  it('arah HAMPIR_SAMA diteruskan; arah asing atau tanpa arah memakai ambang 0,5 poin dari tanda poin', () => {
    const arah = (selisih) => susunRingkasan(jawaban({ gerbang: { ...jawaban().gerbang, selisihBulanLalu: selisih } })).selisih.gerbang;
    assert.deepEqual(arah({ poin: 0.2, arah: 'HAMPIR_SAMA' }), { poin: 0.2, arah: 'HAMPIR_SAMA' });
    // Backend lama: hanya poin.
    assert.deepEqual(arah({ poin: 0.3 }), { poin: 0.3, arah: 'HAMPIR_SAMA' });
    assert.deepEqual(arah({ poin: -0.5 }), { poin: -0.5, arah: 'TURUN' });
    assert.deepEqual(arah({ poin: 1.2 }), { poin: 1.2, arah: 'NAIK' });
    assert.deepEqual(arah({ poin: 2, arah: 'MELONJAK' }), { poin: 2, arah: 'NAIK' });
    assert.equal(arah({ poin: null, arah: 'NAIK' }), null);
    assert.equal(arah('x'), null);
  });

  it('temuan dan pertanyaan memakai kalimat server apa adanya, dengan tingkat info atau perhatian', () => {
    const r = susunRingkasan(baruLengkap());
    assert.deepEqual(r.temuan, [
      { kode: 'A', tingkat: 'info', kalimat: 'Naik dari bulan lalu.' },
      { kode: 'B', tingkat: 'perhatian', kalimat: '12 Desember tanpa pemindaian.' },
    ]);
    assert.equal(r.jumlahPerhatian, 1);
    assert.deepEqual(r.pertanyaan, [{ no: 1, pertanyaan: 'Apa status 12 Desember?', pengaruh: 'Menentukan angka gerbang.' }]);
    assert.equal(r.jumlahTemuan, 2);
    assert.equal(r.jumlahPertanyaan, 1);
  });

  it('temuan tanpa kalimat dibuang; tingkat tak dikenal dianggap informasi; kunci lama tanpa kalimat tetap terhitung jumlahnya', () => {
    const r = susunRingkasan(jawaban({ temuan: [{ kode: 'X', tingkat: 'aneh', kalimat: 'a' }, { kode: 'Y' }, 5], pertanyaan: [{}, { pertanyaan: 'p' }] }));
    assert.deepEqual(r.temuan, [{ kode: 'X', tingkat: 'info', kalimat: 'a' }]);
    assert.equal(r.jumlahTemuan, 3);
    assert.deepEqual(r.pertanyaan, [{ no: 2, pertanyaan: 'p', pengaruh: '' }]);
    assert.equal(r.jumlahPertanyaan, 2);
  });

  it('catatan siap tampil dari server dipakai; tanpa catatan[] (backend lama) jatuh ke peringatan lama', () => {
    assert.deepEqual(susunRingkasan(baruLengkap()).catatan, [{ kode: 'SEMENTARA', kalimat: 'Bulan masih berjalan.' }]);
    const lama = susunRingkasan(jawaban({ meta: { semester: { id: 's' }, peringatan: [{ kode: 'DATA_GANDA', teks: 'x' }] } }));
    assert.deepEqual(lama.catatan.map((c) => c.kode), ['DATA_GANDA']);
    assert.match(lama.catatan[0].kalimat, /^Ada catatan kehadiran ganda/);
    assert.deepEqual(susunRingkasan(jawaban({ catatan: [] })).catatan, []);
    assert.deepEqual(susunRingkasan(jawaban({ catatan: [{ kode: 'K' }, { kalimat: 'tanpa kode' }, { kode: 'Z', kalimat: 'ok' }] })).catatan, [
      { kode: 'Z', kalimat: 'ok' },
    ]);
  });

  it('jumlah lampiran dari gerbang; nol tetap nol, kunci yang tidak ada menjadi null', () => {
    assert.deepEqual(susunRingkasan(baruLengkap()).lampiran, { 1: 7, 2: 0, 3: 4 });
    assert.deepEqual(susunRingkasan(jawaban()).lampiran, { 1: null, 2: null, 3: null });
  });

  it('kalimat server berisi "siswa" tampil sebagai "murid" tanpa mengubah kata lain', () => {
    assert.equal(keMurid('23 siswa punya kurang dari 3 hari. Siswa itu dan siswanya.'), '23 murid punya kurang dari 3 hari. Murid itu dan muridnya.');
    assert.equal(keMurid('Mahasiswa dan siswi'), 'Mahasiswa dan siswi');
    assert.equal(keMurid(null), '');
    const r = susunRingkasan(jawaban({ temuan: [{ kode: 'X', tingkat: 'info', kalimat: '5 siswa tidak memindai.' }] }));
    assert.equal(r.temuan[0].kalimat, '5 murid tidak memindai.');
  });

  it('nama berkas unduhan: resmi dari server, null bila tidak ada atau tidak aman dipakai sebagai nama berkas', () => {
    assert.equal(susunRingkasan(baruLengkap()).namaBerkas, 'Laporan_Desember_2026_SMK-Contoh.pdf');
    assert.equal(susunRingkasan(jawaban()).namaBerkas, null);
    ['../x.pdf', 'a/b.pdf', 'tanpa-ekstensi', 'x.exe', '', '   '].forEach((nama) => {
      const r = susunRingkasan(jawaban({ meta: { semester: { id: 's' }, peringatan: [], namaBerkas: nama } }));
      assert.equal(r.namaBerkas, null, nama);
    });
  });
});

describe('selisih, persen, dan label tampil', () => {
  it('persen tampil satu desimal tanpa pembulatan ke 100 dan tanpa nol palsu', () => {
    assert.equal(persenTampil(40.625), '40,6');
    assert.equal(persenTampil(93), '93');
    assert.equal(persenTampil(100), '100');
    assert.equal(persenTampil(99.96), '99,9');
    assert.equal(persenTampil(0), '0');
    assert.equal(persenTampil(null), '-');
    assert.equal(persenTampil(undefined), '-');
    assert.equal(persenTampil(Number.NaN), '-');
  });

  it('selisih: naik, turun, hampir sama dengan singkatan bulan lalu; null tanpa pembanding', () => {
    assert.deepEqual(selisihTampil({ poin: 2.34, arah: 'NAIK' }, 'November 2026'), { jenis: 'up', teks: 'Naik 2,3 poin dari Nov 2026' });
    assert.deepEqual(selisihTampil({ poin: -59.375, arah: 'TURUN' }, 'November 2026'), { jenis: 'dn', teks: 'Turun 59,4 poin dari Nov 2026' });
    assert.deepEqual(selisihTampil({ poin: 0.2, arah: 'HAMPIR_SAMA' }, 'Agustus 2026'), { jenis: 'eq', teks: 'Hampir sama dengan Agu 2026' });
    assert.equal(selisihTampil(null, 'November 2026'), null);
    assert.equal(selisihTampil({ poin: 1, arah: 'NAIK' }, null), null);
  });

  it('label singkat: tiga huruf pertama nama bulan, tahun tetap', () => {
    assert.equal(labelSingkatBulan('Desember 2026'), 'Des 2026');
    assert.equal(labelSingkatBulan('Mei 2027'), 'Mei 2027');
    assert.equal(labelSingkatBulan(''), '');
  });

  it('status laporan terbuka: data sedikit mengalahkan sementara, sama dengan status kartu tahun', () => {
    assert.equal(statusLaporan({ dataSedikit: true, sementara: true }), 'DATA_SEDIKIT');
    assert.equal(statusLaporan({ dataSedikit: true, sementara: false }), 'DATA_SEDIKIT');
    assert.equal(statusLaporan({ dataSedikit: false, sementara: true }), 'SEMENTARA');
    assert.equal(statusLaporan({ dataSedikit: false, sementara: false }), 'SELESAI');
    assert.equal(statusLaporan(null, true), 'SEMENTARA');
    assert.equal(statusLaporan(null, false), 'SELESAI');
  });

  it('status kartu: sementara, data sedikit, selesai; nilai asing dianggap selesai', () => {
    assert.deepEqual(statusKartu('SEMENTARA'), { jenis: 'w', teks: 'Sementara' });
    assert.deepEqual(statusKartu('DATA_SEDIKIT'), { jenis: 'w', teks: 'Data sedikit' });
    assert.deepEqual(statusKartu('SELESAI'), { jenis: 'i', teks: 'Selesai' });
    assert.deepEqual(statusKartu('BARU'), { jenis: 'i', teks: 'Selesai' });
  });
});

describe('tanggal dan nama bulan untuk kartu', () => {
  it('tanggal panjang tanpa nama hari; tanggal tak dikenal menjadi teks kosong', () => {
    assert.equal(tanggalPanjang('2027-01-25'), '25 Januari 2027');
    assert.equal(tanggalPanjang('2026-12-05'), '5 Desember 2026');
    assert.equal(tanggalPanjang('2026-13-01'), '');
    assert.equal(tanggalPanjang(null), '');
  });
});

describe('daftar bulan dan ringkasan tahun dari server', () => {
  const daftar = () => ({
    bulan_terawal: '2025-10',
    bulan_terbaru: '2026-12',
    tahun: [{ tahun: 2026, jumlah_bulan: 2 }, { tahun: 2025, jumlah_bulan: 3 }],
    bulan: [
      { bulan: '2026-12', label: 'Desember 2026', sementara: true },
      { bulan: '2026-11', label: 'November 2026', sementara: false },
      { bulan: '2025-12', label: 'Desember 2025', sementara: false },
    ],
  });

  it('daftar bulan: urutan server, tahun, dan batas terawal dan terbaru', () => {
    const d = susunDaftarBulan(daftar());
    assert.equal(d.terawal, '2025-10');
    assert.equal(d.terbaru, '2026-12');
    assert.deepEqual(d.tahun, [{ tahun: 2026, jumlahBulan: 2 }, { tahun: 2025, jumlahBulan: 3 }]);
    assert.deepEqual(d.bulan.map((b) => [b.bulan, b.label, b.sementara]), [
      ['2026-12', 'Desember 2026', true], ['2026-11', 'November 2026', false], ['2025-12', 'Desember 2025', false],
    ]);
  });

  it('belum ada data sama sekali: daftar kosong, bukan galat', () => {
    const d = susunDaftarBulan({ bulan_terawal: null, bulan_terbaru: null, tahun: [], bulan: [] });
    assert.deepEqual(d, { terawal: null, terbaru: null, tahun: [], bulan: [] });
  });

  it('bentuk asing atau bulan dengan format salah: null atau dibuang', () => {
    [null, undefined, [], 'x', {}, { bulan: 'x' }].forEach((b) => assert.equal(susunDaftarBulan(b), null));
    const d = susunDaftarBulan({ ...daftar(), bulan: [{ bulan: 'x', label: 'Aneh' }, { bulan: '2026-11', label: 'November 2026' }, null] });
    assert.deepEqual(d.bulan.map((b) => b.bulan), ['2026-11']);
    assert.equal(d.bulan[0].sementara, false);
  });

  it('tahun pilihan: tahun dari server, jika kosong diturunkan dari daftar bulan, unik dan terbaru dulu', () => {
    assert.deepEqual(tahunPilihan(susunDaftarBulan(daftar())).map((t) => t.tahun), [2026, 2025]);
    const tanpaTahun = susunDaftarBulan({ ...daftar(), tahun: undefined });
    assert.deepEqual(tahunPilihan(tanpaTahun), [{ tahun: 2026, jumlahBulan: 2 }, { tahun: 2025, jumlahBulan: 1 }]);
  });

  it('ringkasan tahun: kartu bulan dengan status, persen yang boleh null, dan hitungan temuan', () => {
    const r = susunRingkasanTahun({
      tahun: 2026,
      bulan: [
        {
          bulan: '2026-12', label: 'Desember 2026', status: 'SEMENTARA', gerbang_persen: 40.625, mapel_persen: 39.25,
          jumlah_temuan: 6, jumlah_perlu_perhatian: 3, jumlah_pertanyaan: 2,
        },
        {
          bulan: '2026-11', label: 'November 2026', status: 'DATA_SEDIKIT', gerbang_persen: null, mapel_persen: 0,
          jumlah_temuan: 3, jumlah_perlu_perhatian: 0, jumlah_pertanyaan: 0,
        },
      ],
    });
    assert.equal(r.tahun, 2026);
    assert.deepEqual(r.bulan[0], {
      bulan: '2026-12', label: 'Desember 2026', status: 'SEMENTARA', gerbangPersen: 40.625, mapelPersen: 39.25,
      jumlahTemuan: 6, jumlahPerhatian: 3, jumlahPertanyaan: 2,
    });
    assert.equal(r.bulan[1].gerbangPersen, null);
    assert.equal(r.bulan[1].mapelPersen, 0);
    assert.equal(susunRingkasanTahun({ tahun: 2026 }), null);
    assert.equal(susunRingkasanTahun(null), null);
    assert.deepEqual(susunRingkasanTahun({ tahun: 2026, bulan: [{ bulan: 'x' }] }).bulan, []);
  });
});
