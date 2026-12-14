import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BATAS_PER_KELOMPOK, PILIHAN_AWAL, batasiKelompok, jenisKosong, kalimatPengganti, keteranganKartu, langkahJadwal,
  pilihKartu, susunOpsiGuru, susunOpsiKelas, susunOpsiMapel, susunOpsiStatus, teksKosong, teksLibur, teksTanpaSesi,
} from './aturanDaftar.js';

const sesi = (ubah = {}) => ({
  sesiId: 's1', kelas: { id: 1, nama: 'X RPL 1', jurusan: 'RPL' }, mapel: { id: 3, nama: 'Matematika' },
  guru: { pegawaiId: 9, nama: 'Sri Wahyuni, S.Pd.' }, status: 'belum_diisi', ...ubah,
});

describe('kartu hitungan', () => {
  it('ketuk kartu menyaring; ketuk lagi kembali ke bawaan', () => {
    assert.equal(pilihKartu('butuh', 'belum_diisi'), 'belum_diisi');
    assert.equal(pilihKartu('belum_diisi', 'belum_diisi'), 'butuh');
    assert.equal(pilihKartu('sudah_diisi', 'belum_mulai'), 'belum_mulai');
  });

  it('"menyusul hari ini" hanya untuk hari ini', () => {
    assert.equal(keteranganKartu('belum_mulai', true), 'sesi menyusul hari ini');
    assert.equal(keteranganKartu('belum_mulai', false), 'sesi belum dimulai');
    assert.equal(keteranganKartu('sudah_diisi', false), 'absensi sudah masuk');
  });
});

describe('spanduk pengganti', () => {
  const ringkas = (nonaktif, berhalangan) => ({
    jumlah: nonaktif[0] + berhalangan[0],
    nonaktif: { sesi: nonaktif[0], guru: nonaktif[1] },
    berhalangan: { sesi: berhalangan[0], guru: berhalangan[1] },
  });

  it('menyebut jumlah guru per sebab, tanpa nama', () => {
    assert.deepEqual(kalimatPengganti(ringkas([3, 1], [2, 1])), {
      judul: '5 sesi menunggu pengganti.',
      teks: '1 guru nonaktif, 1 guru berhalangan (izin atau sakit). Pengingat tidak dikirim.',
    });
    assert.equal(
      kalimatPengganti(ringkas([9, 3], [4, 2])).teks,
      '3 guru nonaktif, 2 guru berhalangan (izin atau sakit). Pengingat tidak dikirim.',
    );
  });

  it('bagian yang nol dihilangkan; tanpa sesi, tanpa spanduk', () => {
    assert.equal(kalimatPengganti(ringkas([4, 1], [0, 0])).teks, '1 guru nonaktif. Pengingat tidak dikirim.');
    assert.equal(kalimatPengganti(ringkas([0, 0], [2, 1])).teks, '1 guru berhalangan (izin atau sakit). Pengingat tidak dikirim.');
    assert.equal(kalimatPengganti(ringkas([0, 0], [0, 0])), null);
  });

  it('server tidak menyebut gurunya: tanpa angka guru yang dikarang', () => {
    assert.equal(kalimatPengganti(ringkas([2, 0], [0, 0])).teks, 'Guru nonaktif. Pengingat tidak dikirim.');
  });
});

describe('daftar kosong', () => {
  const lingkup = (...status) => status.map((s, i) => sesi({ sesiId: `s${i}`, status: s }));

  it('membedakan saringan kosong, semua diisi, dan belum ada yang mulai', () => {
    assert.equal(jenisKosong(lingkup('sudah_diisi'), 'belum_diisi', 0), 'takCocok');
    assert.equal(jenisKosong([], 'butuh', 0), 'takCocok');
    assert.equal(jenisKosong(lingkup('sudah_diisi', 'belum_mulai'), 'butuh', 0), 'semuaDiisi');
    assert.equal(jenisKosong(lingkup('belum_mulai', 'belum_mulai'), 'butuh', 0), 'belumMulai');
    assert.equal(jenisKosong(lingkup('belum_diisi'), 'butuh', 1), null);
  });

  it('status yang tidak dikenal tidak diaku sudah diisi', () => {
    assert.equal(jenisKosong(lingkup('sudah_diisi', 'entah'), 'butuh', 0), 'takCocok');
  });

  it('teks menyebut jumlah yang belum mulai hanya bila ada', () => {
    const diisi = teksKosong('semuaDiisi', { lingkup: lingkup('sudah_diisi', 'belum_mulai'), tanggal: '2027-01-25' });
    assert.equal(diisi.judul, 'Semua sesi yang sudah berlangsung sudah diisi');
    assert.equal(diisi.teks, 'Tidak ada sesi yang belum diisi dan tidak ada sesi yang sedang berlangsung. 1 sesi lain belum mulai.');
    assert.equal(diisi.aksi, 'Lihat semua sesi (2)');
    assert.doesNotMatch(
      teksKosong('semuaDiisi', { lingkup: lingkup('sudah_diisi'), tanggal: '2027-01-25' }).teks,
      /belum mulai/,
    );
    const belum = teksKosong('belumMulai', { lingkup: lingkup('belum_mulai'), tanggal: '2027-01-26' });
    assert.equal(belum.judul, 'Belum ada sesi yang mulai');
    assert.equal(belum.teks, '1 sesi belum mulai, jadi belum ada yang perlu diisi.');
    const cocok = teksKosong('takCocok', { lingkup: [], tanggal: '2027-01-25' });
    assert.equal(cocok.teks, 'Tidak ada sesi dengan saringan ini pada Senin, 25 Jan 2027. Longgarkan atau atur ulang saringan.');
    assert.equal(cocok.aksi, 'Atur ulang saringan');
  });
});

describe('batas baris per kelompok', () => {
  const baris = Array.from({ length: 30 }, (_v, i) => sesi({ sesiId: `s${i}` }));

  it('delapan baris hanya pada "Semua status"', () => {
    assert.equal(BATAS_PER_KELOMPOK, 8);
    const terbatas = batasiKelompok(baris, 'semua', false);
    assert.equal(terbatas.tampil.length, 8);
    assert.equal(terbatas.sisa, 22);
    assert.deepEqual([batasiKelompok(baris, 'semua', true).tampil.length, batasiKelompok(baris, 'semua', true).sisa], [30, 0]);
    assert.equal(batasiKelompok(baris, 'butuh', false).tampil.length, 30);
    assert.equal(batasiKelompok(baris.slice(0, 8), 'semua', false).sisa, 0);
  });
});

describe('opsi saringan', () => {
  const daftar = [
    sesi({ kelas: { id: 2, nama: 'XI AKL 1', jurusan: 'AKL' }, guru: { pegawaiId: 5, nama: 'Budi' }, status: 'guru_nonaktif' }),
    sesi(),
    sesi({ kelas: { id: 7, nama: 'VII A', jurusan: null }, mapel: { id: 4, nama: 'IPA' } }),
  ];
  const ringkas = (opsi) => opsi.map((o) => (o.jenis === 'judul' ? `# ${o.teks}` : o.teks));

  it('kelas berkelompok per jurusan, yang tanpa jurusan di akhir', () => {
    const opsi = susunOpsiKelas(daftar, PILIHAN_AWAL.kelas);
    assert.deepEqual(ringkas(opsi), ['Semua kelas', '# Program AKL', 'XI AKL 1', '# Program RPL', 'X RPL 1', '# Lainnya', 'VII A']);
    assert.equal(opsi[0].dipilih, true);
  });

  it('tanpa jurusan sama sekali tidak ada judul kelompok', () => {
    const opsi = susunOpsiKelas([sesi({ kelas: { id: 7, nama: 'VII A', jurusan: null } })], PILIHAN_AWAL.kelas);
    assert.deepEqual(ringkas(opsi), ['Semua kelas', 'VII A']);
  });

  it('pilihan yang tidak ada di tanggal ini tetap tampil bernama', () => {
    const terpilih = { nilai: '99', teks: 'Guru Lama' };
    const opsi = susunOpsiGuru(daftar, terpilih);
    assert.deepEqual(opsi.filter((o) => o.dipilih).map((o) => o.teks), ['Guru Lama']);
    assert.equal(opsi.find((o) => o.teks === 'Budi').kecil, 'nonaktif');
    assert.deepEqual(susunOpsiMapel(daftar, PILIHAN_AWAL.mapel).map((o) => o.teks), ['Semua mata pelajaran', 'IPA', 'Matematika']);
    const status = susunOpsiStatus('butuh');
    assert.equal(status.find((o) => o.dipilih).teks, 'Belum diisi dan berlangsung');
    assert.ok(status.some((o) => o.teks === 'Guru berhalangan'));
  });
});

describe('keadaan hari', () => {
  it('libur menyebut nama liburnya hanya bila server memberinya', () => {
    assert.equal(
      teksLibur({ keteranganLibur: 'Isra Mikraj' }, '2027-01-25'),
      'Senin, 25 Januari 2027 tercatat sebagai hari libur (Isra Mikraj). Sesi tidak dibuat dan tidak ada yang perlu diisi guru.',
    );
    assert.doesNotMatch(teksLibur({ keteranganLibur: null }, '2027-01-25'), /\(/);
  });

  it('tanpa sesi: teksnya juga benar di luar semester aktif', () => {
    const teks = teksTanpaSesi('2026-01-05');
    assert.match(teks, /Senin, 5 Januari 2026/);
    assert.match(teks, /di luar semester aktif/);
    assert.doesNotMatch(teks, /Jadwal ada/);
  });
});

describe('langkah belum ada jadwal', () => {
  const tanda = (penyiapan) => langkahJadwal(penyiapan).map((l) => [l.keadaan, l.tanda]);

  it('"Selesai" hanya bila server menyatakan kelas dan pengampu sudah ada', () => {
    assert.deepEqual(tanda({ selesai: false, langkah: new Set([4, 7]) }), [
      ['selesai', 'Selesai'], ['kini', 'Langkah berikut'], ['terkunci', null],
    ]);
    assert.match(langkahJadwal({ selesai: false, langkah: new Set([4, 7]) })[0].teks, /sudah ada/);
  });

  it('tidak diketahui: tanpa tanda selesai dan tanpa klaim', () => {
    for (const penyiapan of [undefined, { belumTersedia: true }]) {
      assert.deepEqual(tanda(penyiapan), [['biasa', null], ['kini', 'Langkah berikut'], ['terkunci', null]]);
      assert.doesNotMatch(langkahJadwal(penyiapan)[0].teks, /sudah ada\./);
    }
  });

  it('diketahui belum: langkah 1 yang berikutnya, jadwal tetap bisa dibuka', () => {
    const langkah = langkahJadwal({ selesai: false, langkah: new Set([4]) });
    assert.deepEqual(langkah.map((l) => [l.keadaan, l.tanda]), [['kini', 'Langkah berikut'], ['biasa', null], ['terkunci', null]]);
    assert.equal(langkah[1].aksiJadwal, true);
  });
});
