import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { geserHari } from '../../../agenda-akademik/aturanAgenda.js';
import { hariPekan, petaSel, saringBatang, susunBatang, tampilanSifat } from './susunKalender.js';
import {
  HARI_RENTANG_MAKS, HARI_SINGKAT, JUDUL_AGENDA_CADANGAN, URUTAN_SIFAT, butirHariAgenda, entriDariBatang, jumlahHariRentang,
  kisiTahun, namaHariTahun, petaTahun, rentangTahun, sifatTerberat, warnaSifat,
} from './susunTahun.js';

const agenda = (ubah = {}) => ({
  id: 'a1', jenis: 'KEGIATAN', sifat_hari: 'MASUK_NON_KBM', judul: 'Classmeeting', keterangan: null,
  tanggal_mulai: '2026-12-14', tanggal_selesai: '2026-12-16', diperbarui_pada: '2026-12-01T00:00:00.000Z', ...ubah,
});
const hari = (tanggal, ubah = {}) => ({
  tanggal, sifat: 'MASUK_KBM', sumber: 'BAWAAN', judul: null, pola: 'BELAJAR', agenda_ids: [], ...ubah,
});
const entri = (mulai, selesai, sifat, ref = `${mulai}/${sifat}`) => ({ mulai, selesai, sifat, ref });

describe('rentang setahun', () => {
  it('1 Januari sampai 31 Desember, 365 hari untuk 2026 dan 366 untuk tahun kabisat, di bawah batas server', () => {
    assert.deepEqual(rentangTahun(2026), { dari: '2026-01-01', sampai: '2026-12-31' });
    assert.equal(jumlahHariRentang(rentangTahun(2026)), 365);
    assert.equal(jumlahHariRentang(rentangTahun(2028)), 366);
    assert.equal(jumlahHariRentang(rentangTahun(1900)), 365);
    assert.equal(jumlahHariRentang(rentangTahun(2000)), 366);
    assert.equal(HARI_RENTANG_MAKS, 400);
    for (let t = 2020; t <= 2040; t += 1) assert.ok(jumlahHariRentang(rentangTahun(t)) <= HARI_RENTANG_MAKS, String(t));
  });
});

describe('dua belas kartu bulan', () => {
  const kisi = kisiTahun(2026);

  it('Januari sampai Desember berurutan dengan kunci YYYY-MM', () => {
    assert.deepEqual(kisi.map((b) => b.nama), [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ]);
    assert.deepEqual(kisi.map((b) => b.bulan), Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`));
  });

  it('jumlah hari per bulan: Februari 28 pada 2026 dan 29 pada tahun kabisat; total 365 dan 366', () => {
    assert.deepEqual(kisi.map((b) => b.hari.length), [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
    assert.equal(kisi.reduce((n, b) => n + b.hari.length, 0), 365);
    const kabisat = kisiTahun(2028);
    assert.equal(kabisat[1].hari.length, 29);
    assert.equal(kabisat[1].hari.at(-1), '2028-02-29');
    assert.equal(kabisat.reduce((n, b) => n + b.hari.length, 0), 366);
    assert.equal(kisiTahun(2100)[1].hari.length, 28);
  });

  it('hari berurutan dari tanggal 1 dan hanya milik bulannya (hari di luar bulan tidak ada)', () => {
    for (const b of kisi) {
      assert.equal(b.hari[0], `${b.bulan}-01`);
      assert.ok(b.hari.every((ymd, i) => ymd === `${b.bulan}-${String(i + 1).padStart(2, '0')}`), b.bulan);
    }
  });

  it('awal pekan Senin: 1 Jan 2026 Kamis (kolom 3), 1 Feb Minggu (6), 1 Des Selasa (1)', () => {
    assert.equal(kisi[0].awal, 3);
    assert.equal(kisi[1].awal, 6);
    assert.equal(kisi[11].awal, 1);
    for (const b of kisi) assert.equal(b.awal, hariPekan(`${b.bulan}-01`));
    assert.equal(kisiTahun(2028)[1].awal, 1);
  });

  it('singkatan hari tujuh, Senin lebih dulu, sama dengan keterangan desain', () => {
    assert.deepEqual([...HARI_SINGKAT], ['Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb', 'Mg']);
  });
});

describe('warna sifat paling berat', () => {
  it('urutan: LIBUR, MASUK_NON_KBM, MASUK_KBM, PULANG_CEPAT', () => {
    assert.deepEqual([...URUTAN_SIFAT], ['LIBUR', 'MASUK_NON_KBM', 'MASUK_KBM', 'PULANG_CEPAT']);
    assert.equal(sifatTerberat(['PULANG_CEPAT', 'MASUK_KBM', 'MASUK_NON_KBM', 'LIBUR']), 'LIBUR');
    assert.equal(sifatTerberat(['PULANG_CEPAT', 'MASUK_KBM', 'MASUK_NON_KBM']), 'MASUK_NON_KBM');
    assert.equal(sifatTerberat(['PULANG_CEPAT', 'MASUK_KBM']), 'MASUK_KBM');
    assert.equal(sifatTerberat(['PULANG_CEPAT']), 'PULANG_CEPAT');
  });

  it('tidak bergantung pada urutan masuk', () => {
    const semua = [...URUTAN_SIFAT];
    for (let i = 0; i < semua.length; i += 1) {
      const putar = [...semua.slice(i), ...semua.slice(0, i)];
      assert.equal(sifatTerberat(putar), 'LIBUR');
      assert.equal(sifatTerberat(putar.filter((s) => s !== 'LIBUR')), 'MASUK_NON_KBM');
    }
  });

  it('sifat tak dikenal dianggap pulang cepat (paling ringan), kosong menghasilkan null', () => {
    assert.equal(sifatTerberat(['ENTAH']), 'PULANG_CEPAT');
    assert.equal(sifatTerberat([undefined, 'MASUK_KBM']), 'MASUK_KBM');
    assert.equal(sifatTerberat([]), null);
    assert.equal(sifatTerberat(null), null);
  });

  it('warna palet sama dengan batang tampilan Bulan', () => {
    for (const s of [...URUTAN_SIFAT, 'ENTAH']) assert.equal(warnaSifat(s), tampilanSifat(s).warna);
    assert.deepEqual(URUTAN_SIFAT.map(warnaSifat), ['error', 'warning', 'success', 'info']);
  });
});

describe('penanda per tanggal dan jumlah per bulan', () => {
  it('satu agenda tiga hari: tiga hari bertanda, dihitung satu di bulannya', () => {
    const { hari: h, jumlahBulan } = petaTahun([entri('2026-12-14', '2026-12-16', 'MASUK_NON_KBM')], 2026);
    assert.deepEqual(Object.keys(h), ['2026-12-14', '2026-12-15', '2026-12-16']);
    assert.ok(Object.values(h).every((x) => x.sifat === 'MASUK_NON_KBM' && x.entri.length === 1));
    assert.deepEqual(jumlahBulan, { '2026-12': 1 });
  });

  it('beberapa agenda pada tanggal yang sama: sifat terberat menang dan semua entri terdaftar', () => {
    const { hari: h } = petaTahun([
      entri('2026-03-10', '2026-03-10', 'PULANG_CEPAT', 'p'),
      entri('2026-03-10', '2026-03-12', 'MASUK_KBM', 'k'),
      entri('2026-03-10', '2026-03-10', 'MASUK_NON_KBM', 'n'),
    ], 2026);
    assert.equal(h['2026-03-10'].sifat, 'MASUK_NON_KBM');
    assert.deepEqual(h['2026-03-10'].entri, ['p', 'k', 'n']);
    assert.equal(h['2026-03-11'].sifat, 'MASUK_KBM');
    assert.deepEqual(h['2026-03-12'].entri, ['k']);
    const { hari: libur } = petaTahun([
      entri('2026-03-10', '2026-03-10', 'MASUK_NON_KBM'), entri('2026-03-10', '2026-03-10', 'LIBUR'),
    ], 2026);
    assert.equal(libur['2026-03-10'].sifat, 'LIBUR');
  });

  it('agenda lintas bulan dihitung SEKALI di tiap bulan yang disentuh, bukan per hari', () => {
    const { hari: h, jumlahBulan } = petaTahun([entri('2026-01-30', '2026-03-02', 'LIBUR')], 2026);
    assert.deepEqual(jumlahBulan, { '2026-01': 1, '2026-02': 1, '2026-03': 1 });
    assert.equal(Object.keys(h).length, 2 + 28 + 2);
  });

  it('dua agenda di bulan yang sama dihitung dua, agenda dua hari bertumpuk tetap dua', () => {
    const { jumlahBulan } = petaTahun([
      entri('2026-05-01', '2026-05-02', 'LIBUR'), entri('2026-05-02', '2026-05-02', 'MASUK_KBM'), entri('2026-06-01', '2026-06-01', 'LIBUR'),
    ], 2026);
    assert.deepEqual(jumlahBulan, { '2026-05': 2, '2026-06': 1 });
  });

  it('agenda lintas tahun hanya dihitung di bagian yang masuk tahun itu', () => {
    const lintas = [entri('2026-12-30', '2027-01-02', 'LIBUR')];
    const a = petaTahun(lintas, 2026);
    assert.deepEqual(Object.keys(a.hari), ['2026-12-30', '2026-12-31']);
    assert.deepEqual(a.jumlahBulan, { '2026-12': 1 });
    const b = petaTahun(lintas, 2027);
    assert.deepEqual(Object.keys(b.hari), ['2027-01-01', '2027-01-02']);
    assert.deepEqual(b.jumlahBulan, { '2027-01': 1 });
    assert.deepEqual(petaTahun(lintas, 2028), { hari: {}, jumlahBulan: {} });
  });

  it('entri dengan tanggal tidak sah atau kosong dilewati tanpa galat; tanpa entri hasilnya kosong', () => {
    const { hari: h, jumlahBulan } = petaTahun([null, entri('x', '2026-01-01', 'LIBUR'), entri('2026-01-01', undefined, 'LIBUR'),
      entri('2026-02-01', '2026-02-01', 'LIBUR')], 2026);
    assert.deepEqual(Object.keys(h), ['2026-02-01']);
    assert.deepEqual(jumlahBulan, { '2026-02': 1 });
    assert.deepEqual(petaTahun(undefined, 2026), { hari: {}, jumlahBulan: {} });
  });

  it('entri yang berakhir sebelum mulai (data rusak) dilewati dan rentang lebar dipotong ke tahun itu', () => {
    assert.deepEqual(petaTahun([entri('2026-05-05', '2026-05-01', 'LIBUR')], 2026), { hari: {}, jumlahBulan: {} });
    const { hari: h } = petaTahun([entri('2020-01-01', '2030-12-31', 'LIBUR')], 2026);
    assert.equal(Object.keys(h).length, 365);
  });
});

describe('penanda dari batang kalender admin sekolah (memakai ulang susunBatang)', () => {
  const kalender = [
    hari('2026-12-25', { sifat: 'LIBUR', sumber: 'LIBUR_NASIONAL', judul: 'Hari Natal' }),
    hari('2026-12-14', { sifat: 'MASUK_NON_KBM', sumber: 'AGENDA', agenda_ids: ['a1'] }),
    hari('2026-12-20', { sifat: 'PULANG_CEPAT', sumber: 'HARI_KHUSUS_LAMA', judul: 'Tanggal lama' }),
    hari('2026-12-19', { sifat: 'LIBUR', sumber: 'POLA_MINGGUAN' }),
  ];
  const batang = susunBatang({ agenda: [agenda()], hari: kalender });

  it('agenda, libur nasional terkunci, dan baris lama menjadi penanda; libur mingguan bukan penanda agenda', () => {
    const { hari: h, jumlahBulan } = petaTahun(entriDariBatang(batang), 2026);
    assert.deepEqual(Object.keys(h).sort(), ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-20', '2026-12-25']);
    assert.equal(h['2026-12-25'].sifat, 'LIBUR');
    assert.equal(h['2026-12-14'].sifat, 'MASUK_NON_KBM');
    assert.equal(h['2026-12-20'].sifat, 'PULANG_CEPAT');
    assert.equal(jumlahBulan['2026-12'], 3);
    // Libur mingguan hanya penanda sel (teks sekunder), bukan kotak berwarna.
    assert.equal(h['2026-12-19'], undefined);
    assert.equal(petaSel(kalender)['2026-12-19'].libur, true);
  });

  it('batang yang disaring pencarian: hanya yang cocok bertanda dan dihitung', () => {
    const { hari: h, jumlahBulan } = petaTahun(entriDariBatang(saringBatang(batang, 'class')), 2026);
    assert.deepEqual(Object.keys(h), ['2026-12-14', '2026-12-15', '2026-12-16']);
    assert.deepEqual(jumlahBulan, { '2026-12': 1 });
    assert.deepEqual(petaTahun(entriDariBatang(saringBatang(batang, 'tidak ada')), 2026), { hari: {}, jumlahBulan: {} });
  });

  it('agenda yang menimpa hari libur nasional: kotak mengikuti sifat terberat dari semua batang hari itu', () => {
    const dua = susunBatang({
      agenda: [agenda({ id: 'b', tanggal_mulai: '2026-12-25', tanggal_selesai: '2026-12-25', sifat_hari: 'MASUK_KBM', judul: 'Tetap masuk' })],
      hari: [hari('2026-12-25', { sifat: 'LIBUR', sumber: 'LIBUR_NASIONAL', judul: 'Hari Natal' })],
    });
    const { hari: h } = petaTahun(entriDariBatang(dua), 2026);
    assert.equal(h['2026-12-25'].entri.length, 2);
    assert.equal(h['2026-12-25'].sifat, 'LIBUR');
  });

  it('365 hari per tahun penuh: setiap hari satu entri, tanpa N+1 (satu lintasan, tidak bergantung jumlah bulan)', () => {
    let tanggal = '2026-01-01';
    const banyak = [];
    for (let i = 0; i < 365; i += 1) { banyak.push(entri(tanggal, tanggal, 'MASUK_KBM')); tanggal = geserHari(tanggal, 1); }
    const { hari: h, jumlahBulan } = petaTahun(banyak, 2026);
    assert.equal(Object.keys(h).length, 365);
    assert.equal(Object.values(jumlahBulan).reduce((a, b) => a + b, 0), 365);
  });
});

describe('nama aksesibel hari', () => {
  it('"{hari, tanggal}, {n agenda}" atau "tidak ada agenda"', () => {
    assert.equal(namaHariTahun('2026-12-11', 0), 'Jumat, 11 Des 2026, tidak ada agenda');
    assert.equal(namaHariTahun('2026-12-14', 1), 'Senin, 14 Des 2026, 1 agenda');
    assert.equal(namaHariTahun('2026-12-25', 3), 'Jumat, 25 Des 2026, 3 agenda');
  });

  it('penanda yang hanya berwarna disebut sesudahnya: libur mingguan, di luar semester, pola belum lengkap', () => {
    assert.equal(namaHariTahun('2026-12-13', 0, { libur: true }), 'Minggu, 13 Des 2026, tidak ada agenda. Libur mingguan');
    assert.equal(namaHariTahun('2026-07-01', 0, { luarSemester: true }), 'Rabu, 1 Jul 2026, tidak ada agenda. Di luar semester');
    assert.equal(
      namaHariTahun('2026-12-14', 2, { polaBermasalah: true }),
      'Senin, 14 Des 2026, 2 agenda. Pola belum lengkap',
    );
    assert.equal(namaHariTahun('2026-12-14', 2, { libur: false, luarSemester: false, polaBermasalah: false }), 'Senin, 14 Des 2026, 2 agenda');
    assert.equal(namaHariTahun('2026-12-14', 2, undefined), 'Senin, 14 Des 2026, 2 agenda');
  });

  it('satuan lain (libur) memakai kata yang sama di dua bentuk', () => {
    assert.equal(namaHariTahun('2026-12-25', 1, {}, 'libur'), 'Jumat, 25 Des 2026, 1 libur');
    assert.equal(namaHariTahun('2026-12-26', 0, {}, 'libur'), 'Sabtu, 26 Des 2026, tidak ada libur');
  });
});

describe('butir daftar hari', () => {
  it('keterangan butir Pulang Cepat memuat jam pulang', () => {
    const [butir] = butirHariAgenda(susunBatang({
      agenda: [agenda({ sifat_hari: 'PULANG_CEPAT', jam_pulang: '10.30' })], hari: [],
    }));
    assert.equal(butir.keterangan, '14 Des 2026 sampai 16 Des 2026, pulang 10.30');
    assert.equal(butir.judul, 'Classmeeting');
  });

  it('judul agenda kosong dari server memakai nama cadangan, bukan tombol tanpa tulisan', () => {
    const batang = susunBatang({ agenda: [agenda({ judul: '   ' }), agenda({ id: 'b', judul: null })], hari: [] });
    const butir = butirHariAgenda(batang);
    assert.equal(butir.length, 2);
    assert.ok(butir.every((b) => b.judul === JUDUL_AGENDA_CADANGAN));
    assert.equal(JUDUL_AGENDA_CADANGAN, 'Agenda tanpa judul');
    // Nama aksesibel (aria-label tombol) ikut memuat judul cadangan, bukan koma kosong.
    for (const b of butir) {
      assert.equal(b.nama, 'Kegiatan sekolah, Agenda tanpa judul, 14 Des 2026 sampai 16 Des 2026');
      assert.doesNotMatch(b.nama, /,\s*,|,\s{2,}/);
    }
    // Kontrol positif: agenda berjudul tetap memakai judulnya di judul dan nama.
    const [berisi] = butirHariAgenda(susunBatang({ agenda: [agenda({ judul: 'Rapat guru' })], hari: [] }));
    assert.equal(berisi.judul, 'Rapat guru');
    assert.equal(berisi.nama, 'Kegiatan sekolah, Rapat guru, 14 Des 2026 sampai 16 Des 2026');
  });

  it('memuat nama aksesibel batang, rentang, penanda terkunci, dan merujuk batangnya', () => {
    const batang = susunBatang({
      agenda: [agenda()],
      hari: [hari('2026-12-25', { sifat: 'LIBUR', sumber: 'LIBUR_NASIONAL', judul: 'Hari Natal' })],
    });
    const [satu, nasional] = butirHariAgenda(batang);
    assert.equal(satu.judul, 'Classmeeting');
    assert.equal(satu.keterangan, '14 Des 2026 sampai 16 Des 2026');
    assert.equal(satu.nama, batang[0].resource.nama);
    assert.equal(satu.ref, batang[0]);
    assert.equal(nasional.judul, 'Hari Natal');
    assert.equal(nasional.keterangan, 'Jumat, 25 Des 2026, terkunci');
    assert.equal(nasional.ref.resource.terkunci, true);
  });

  it('bukan larik menghasilkan daftar kosong', () => {
    assert.deepEqual(butirHariAgenda(null), []);
    assert.deepEqual(entriDariBatang(undefined), []);
  });
});
