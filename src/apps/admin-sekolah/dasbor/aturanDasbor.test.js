// Aturan murni dasbor admin dan pemetaan tiap kontrak (A, B, C1, D, agenda, antrean), termasuk jawaban 404.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { judulTanggal, menitDiZona, jamBerzona, tanggalDiZona, teksDiajukan, teksDurasi } from './aturan/waktu.js';
import { BELUM_TERSEDIA, ambilAtauBelumTersedia, angkaAtauNull, selangPenyegaran, ulangiMuat } from './sumber/muat.js';
import { JALUR_RINGKASAN, ambilRingkasan, penyebutHadir, petakanRingkasan, persenHadir, ruasGaris, susunSel, teksSelisih, titikGaris } from './sumber/ringkasan.js';
import { ambilPeta, delapanTeratas, geserSel, petakanPeta, saringKelas, tingkatWarna } from './sumber/peta.js';
import { ambilKehadiran, petakanKehadiran } from './sumber/statistik.js';
import {
  JEDA_INGATKAN_MS, bolehIngatkanPada, catatanSesi, klasifikasiSesi, pesanGalatIngatkan, petakanIngatkan, petakanSesi, pilihSesi, urutkanSesi,
} from './sumber/sesi.js';
import {
  ALASAN_TOLAK, PESAN_STATUS_BELUM_DIPERIKSA, bacaUrungkan, badanKeputusan, jalurIzin, keteranganIzin, kirimKeputusan, pesanGalatUrungkan,
  petakanIzin, teksDisetujui, urutkanIzin, validasiTolak,
} from './sumber/izin.js';
import { agendaMendatang, jendelaAgenda, mengubahAbsensi, teksAgenda } from './sumber/agenda.js';
import { MAKS_TOAST, tambahToast } from './umum/antreanToast.js';

const galat = (status, data = {}) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers: {} } });
const klien = (jawab) => ({ get: async (url, opsi) => jawab(url, opsi) });
const klien404 = klien(() => { throw galat(404, { error: 'Endpoint not found' }); });

// `lengkap` server = tanggal sebelum hari ini; `murid_wajib` adalah penyebut persen hadir.
const hari = (tanggal, lebih) => ({
  tanggal, hari_sekolah: true, lengkap: true, murid_terdaftar: 1100, murid_wajib: 1080, hadir_termasuk_terlambat: 990, terlambat: 28, sakit: 35,
  izin: 20, tanpa_keterangan: 35, belum_tercatat: 0, sesi_wajib: 120, sesi_berakhir: 40, sesi_terisi: 38, sesi_belum_diisi: 2,
  ...lebih,
});
const badanRingkasan = (lebih) => ({
  data: {
    tanggal: '2027-01-25', zona: 'Asia/Jakarta', dihitung_pada: '2027-01-25T04:30:00.000Z',
    hari_ini: hari('2027-01-25'),
    seri: ['2027-01-18', '2027-01-19', '2027-01-25'].map((t) => hari(t)),
    pembanding: hari('2027-01-18', { hadir_termasuk_terlambat: 994, terlambat: 20, tanpa_keterangan: 38, sesi_belum_diisi: 1 }),
    ...lebih,
  },
});

describe('waktu menurut zona sekolah', () => {
  it('tanggal, jam, dan teks turunan', () => {
    const saat = new Date('2027-01-24T17:30:00Z');
    assert.equal(tanggalDiZona('Asia/Jakarta', saat), '2027-01-25');
    assert.equal(menitDiZona('Asia/Jakarta', saat), 30);
    assert.equal(menitDiZona('Asia/Makassar', saat), 90);
    assert.equal(jamBerzona('Asia/Jayapura', saat), '02.30 WIT');
    assert.equal(jamBerzona('Asia/Jakarta', null), '');
    assert.equal(judulTanggal('2027-01-25'), 'Senin, 25 Januari 2027');
    assert.equal(teksDurasi(180), '3 jam');
    assert.equal(teksDurasi(90), '1,5 jam');
    assert.equal(teksDurasi(20), '20 menit');
  });

  it('"diajukan ... lalu" memakai hari kalender sekolah', () => {
    const kini = new Date('2027-01-25T04:30:00Z');
    assert.equal(teksDiajukan('2027-01-25T02:10:00Z', 'Asia/Jakarta', kini), '2 jam lalu');
    assert.equal(teksDiajukan('2027-01-24T16:00:00Z', 'Asia/Jakarta', kini), 'kemarin');
    assert.equal(teksDiajukan('2027-01-23T02:00:00Z', 'Asia/Jakarta', kini), '2 hari lalu');
    assert.equal(teksDiajukan(null, 'Asia/Jakarta', kini), '');
  });
});

describe('pemuatan dan degradasi', () => {
  it('404 menjadi "belum tersedia", galat lain dilempar, dan tidak diulang', async () => {
    assert.equal(await ambilAtauBelumTersedia(klien404, '/x', () => 'isi'), BELUM_TERSEDIA);
    await assert.rejects(() => ambilAtauBelumTersedia(klien(() => { throw galat(500); }), '/x', () => 'isi'));
    assert.equal(ulangiMuat(0, galat(429)), false);
    assert.equal(ulangiMuat(0, galat(500)), true);
    assert.equal(ulangiMuat(2, galat(500)), false);
  });

  it('kosong dan bukan angka menjadi null, bukan 0', () => {
    for (const nilai of [null, undefined, '', 'x']) assert.equal(angkaAtauNull(nilai), null);
    assert.equal(angkaAtauNull('0'), 0);
  });

  it('setiap sumber endpoint baru atau statistik menangani 404', async () => {
    for (const ambil of [ambilRingkasan, ambilPeta, ambilKehadiran]) assert.equal(await ambil(klien404), BELUM_TERSEDIA);
  });
});

describe('A: ringkasan', () => {
  it('memakai jalur kontrak dan memetakan bidang', async () => {
    const diminta = [];
    const hasil = await ambilRingkasan(klien((url) => { diminta.push(url); return { data: badanRingkasan() }; }));
    assert.deepEqual(diminta, [JALUR_RINGKASAN]);
    assert.equal(hasil.hariIni.hadir, 990);
    assert.equal(hasil.dihitungPada, '2027-01-25T04:30:00.000Z');
    assert.equal(hasil.seri.length, 3);
    assert.throws(() => petakanRingkasan({ data: {} }), /tidak dikenali/);
  });

  it('empat sel sesuai desain: persen, satuan, dan selisih dengan kata', () => {
    const sel = susunSel(petakanRingkasan(badanRingkasan()), { selesai: true });
    assert.deepEqual(sel.map((s) => [s.nilai, s.satuan, s.selisih.arah, s.selisih.teks]), [
      ['91,7', '% dari 1.080 murid', 'turun', 'turun 0,4 poin dari Senin lalu'],
      ['35', 'murid', 'turun', 'turun 3 dari Senin lalu'],
      ['28', 'murid', 'naik', 'naik 8 dari Senin lalu'],
      ['2', 'dari 120 sesi', 'naik', 'naik 1 dari Senin lalu'],
    ]);
    assert.equal(sel[0].seri[0].teks, 'Sen 18: 91,7%');
  });

  it('teks selisih: sama, dan keadaan null tanpa panah', () => {
    assert.deepEqual(teksSelisih(3, 3, 'Senin'), { arah: 'sama', teks: 'sama dengan Senin lalu' });
    assert.deepEqual(teksSelisih(null, 3, 'Senin'), { arah: null, teks: 'Belum ada data Senin lalu' });
    assert.deepEqual(teksSelisih(3, null, 'Senin'), { arah: null, teks: 'Belum ada data Senin lalu' });
    assert.equal(persenHadir(null), null);
    assert.equal(persenHadir({ hadir: 0, muridWajib: 0 }), null);
    assert.equal(persenHadir({ hadir: 5, muridWajib: null, muridTerdaftar: 10 }), null);
    assert.equal(penyebutHadir({ muridWajib: 30, muridTerdaftar: 40 }), 30);
  });

  it('hari belum lengkap: teks persis desain untuk keempat angka; catatan hanya di luar teks kartu', () => {
    const sel = susunSel(petakanRingkasan(badanRingkasan({ hari_ini: hari('2027-01-25', { lengkap: false }) })), { selesai: true });
    assert.deepEqual(sel.map((x) => x.selisih.teks), [
      'turun 0,4 poin dari Senin lalu', 'turun 3 dari Senin lalu', 'naik 8 dari Senin lalu', 'naik 1 dari Senin lalu',
    ]);
    assert.deepEqual(sel.map((x) => x.catatan), Array(4).fill('Angka hari ini belum final'));
    // Titik sparkline: hanya hari yang belum lengkap (hari ini) yang membawa catatan.
    const seri = susunSel(petakanRingkasan(badanRingkasan({ seri: [hari('2027-01-18'), hari('2027-01-25', { lengkap: false })] })), { selesai: true })[0].seri;
    assert.deepEqual(seri.map((t) => t.catatan), [null, 'Angka hari ini belum final']);
    assert.equal(seri[1].teks, 'Sen 25: 91,7%');
    // Hari lengkap: tanpa catatan.
    for (const x of susunSel(petakanRingkasan(badanRingkasan()), { selesai: true })) assert.equal(x.catatan, null);
  });

  it('selisih Hadir membandingkan persentase terhadap murid wajib harinya; tanpa murid wajib kosong', () => {
    // Jumlah hadir sama, murid wajib pekan lalu separuhnya: persentasenya yang dibandingkan.
    const sel = susunSel(petakanRingkasan(badanRingkasan({
      hari_ini: hari('2027-01-25', { murid_wajib: 1000, hadir_termasuk_terlambat: 450 }),
      pembanding: hari('2027-01-18', { murid_wajib: 500, hadir_termasuk_terlambat: 450 }),
    })), { selesai: true });
    assert.deepEqual([sel[0].nilai, sel[0].satuan, sel[0].selisih.teks], ['45,0', '% dari 1.000 murid', 'turun 45 poin dari Senin lalu']);
    for (const murid_wajib of [null, 0]) {
      const [hadir] = susunSel(petakanRingkasan(badanRingkasan({ hari_ini: hari('2027-01-25', { murid_wajib }) })), { selesai: true });
      assert.deepEqual([hadir.nilai, hadir.satuan, hadir.selisih.teks], ['-', '', 'Belum ada data hari ini']);
    }
  });

  it('hari libur dan angka null tampil kosong, bukan 0', () => {
    const kosong = Object.fromEntries(Object.keys(hari('x')).map((k) => [k, null]));
    const libur = susunSel(petakanRingkasan(badanRingkasan({
      hari_ini: { ...kosong, tanggal: '2027-01-25', hari_sekolah: false }, seri: [], pembanding: null,
    })), { selesai: true });
    for (const s of libur) assert.deepEqual([s.nilai, s.satuan, s.selisih.arah, s.seri.length], ['-', 'hari libur', null, 0]);
    const tanpaData = susunSel(petakanRingkasan(badanRingkasan({ hari_ini: { ...kosong, tanggal: '2027-01-25', hari_sekolah: true } })), { selesai: true });
    for (const s of tanpaData) assert.deepEqual([s.nilai, s.selisih.teks], ['-', 'Belum ada data hari ini']);
  });

  it('hari Ekstrakurikuler: kehadiran "tidak wajib hadir", sel sesi beserta riwayatnya tetap tampil', () => {
    // Backend: hari_sekolah false dan angka kehadiran null, tetapi sesi_* berisi.
    const ekskul = (tanggal, lebih) => hari(tanggal, {
      hari_sekolah: false, murid_wajib: null, hadir_termasuk_terlambat: null, terlambat: null, sakit: null, izin: null,
      tanpa_keterangan: null, belum_tercatat: null, sesi_wajib: 12, sesi_berakhir: 6, sesi_terisi: 3, sesi_belum_diisi: 3, ...lebih,
    });
    const sel = susunSel(petakanRingkasan(badanRingkasan({
      hari_ini: ekskul('2027-01-25', { lengkap: false }),
      seri: [ekskul('2027-01-23', { sesi_belum_diisi: 1 }), ekskul('2027-01-25')],
      pembanding: ekskul('2027-01-18', { sesi_belum_diisi: 1 }),
    })), { selesai: true });
    for (const s of sel.slice(0, 3)) {
      assert.deepEqual([s.nilai, s.satuan, s.satuanRingkas, s.selisih.teks], ['-', '', '', 'Tidak wajib hadir hari ini'], s.kunci);
      assert.deepEqual(s.seri.map((t) => t.nilai), [null, null], s.kunci);
    }
    const sesi = sel[3];
    assert.deepEqual([sesi.nilai, sesi.satuan, sesi.satuanRingkas], ['3', 'dari 12 sesi', 'sesi']);
    assert.deepEqual(sesi.selisih, { arah: 'naik', teks: 'naik 2 dari Senin lalu' });
    assert.deepEqual(sel.map((x) => Boolean(x.catatan)), [false, false, false, true], 'catatan hanya untuk angka yang tampil');
    assert.deepEqual(sesi.seri.map((t) => t.nilai), [1, 3]);
    assert.equal(sesi.seri[0].teks, 'Sab 23: 1 sesi');
  });

  it('tidak wajib hadir: sel sesi tanpa hitungan "belum diisi" tidak disebut libur', () => {
    const sel = susunSel(petakanRingkasan(badanRingkasan({
      hari_ini: hari('2027-01-25', { hari_sekolah: false, sesi_wajib: 0, sesi_belum_diisi: null }),
    })), { selesai: true });
    assert.deepEqual([sel[3].nilai, sel[3].satuan, sel[3].selisih.teks], ['-', '', 'Belum ada data hari ini']);
  });

  it('garis: hari tanpa data meninggalkan celah, seri kosong tidak digambar', () => {
    assert.equal(titikGaris([], 96, 32), null);
    assert.equal(titikGaris([{ nilai: null }], 96, 32), null);
    const titik = titikGaris([{ nilai: 1 }, { nilai: null }, { nilai: 3 }], 96, 32);
    assert.deepEqual(titik.map((t) => [t.indeks, t.x, t.y]), [[0, 4, 28], [2, 92, 4]]);
    assert.deepEqual(titikGaris([{ nilai: 5 }], 96, 32), [{ indeks: 0, x: 92, y: 16 }]);
    // Temuan 11: celah memutus garis, bukan disambung.
    const ruas = ruasGaris(titikGaris([1, 2, null, 3, null, 4, 5].map((nilai) => ({ nilai })), 96, 32));
    assert.deepEqual(ruas.map((r) => r.map((t) => t.indeks)), [[0, 1], [3], [5, 6]]);
  });
});

describe('B: peta panas', () => {
  const kelas = (id, total, lebih) => ({
    kelas_id: id, nama_kelas: `X ${id}`, tingkat_id: 1, tingkat: 'X', jumlah_murid: 36, total,
    harian: [
      { tanggal: '2027-01-19', kbm: false, sakit: null, izin: null, tanpa_keterangan: null, tidak_hadir: null },
      { tanggal: '2027-01-18', kbm: true, sakit: 1, izin: 0, tanpa_keterangan: 1, tidak_hadir: 2 },
    ],
    ...lebih,
  });
  const badan = (daftar) => ({ data: { hari: [{ tanggal: '2027-01-18', lengkap: true }, { tanggal: '2027-01-19', lengkap: false }], kelas: daftar } });

  it('lima tingkat warna; null bukan 0', () => {
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 40].map(tingkatWarna), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
    assert.equal(tingkatWarna(null), null);
  });

  it('sel mengikuti urutan hari; kbm:false menjadi sel kosong', () => {
    const [k] = petakanPeta(badan([kelas(1, 2)])).kelas;
    assert.deepEqual(k.harian.map((h) => [h.tanggal, h.kbm, h.tidakHadir]), [['2027-01-18', true, 2], ['2027-01-19', false, null]]);
    assert.throws(() => petakanPeta({ data: {} }), /tidak dikenali/);
  });

  it('delapan teratas, saring, cari, dan urut di klien', () => {
    const { kelas: semua } = petakanPeta(badan(Array.from({ length: 10 }, (_v, i) => kelas(i + 1, i))));
    assert.deepEqual(delapanTeratas(semua).map((k) => k.total), [9, 8, 7, 6, 5, 4, 3, 2]);
    assert.deepEqual(saringKelas(semua, { cari: 'x 1', urut: 'nama' }).map((k) => k.nama), ['X 1', 'X 10']);
    assert.equal(saringKelas(semua, { tingkatId: 2 }).length, 0);
  });

  it('temuan 11: total dan baris harian yang tidak ada tidak dianggap 0 atau "tidak ada pelajaran"', () => {
    const [a, b] = petakanPeta(badan([kelas(1, null, { harian: [] }), kelas(2, 0)])).kelas;
    assert.equal(a.total, null);
    assert.deepEqual(a.harian.map((h) => [h.kbm, h.tidakHadir]), [[null, null], [null, null]]);
    assert.deepEqual(delapanTeratas([a, b]).map((k) => k.id), [2, 1]);
  });

  it('panah menggeser sel dan berhenti di tepi', () => {
    assert.deepEqual(geserSel({ baris: 0, kolom: 0 }, 'ArrowLeft', 8, 7), { baris: 0, kolom: 0 });
    assert.deepEqual(geserSel({ baris: 0, kolom: 0 }, 'ArrowDown', 8, 7), { baris: 1, kolom: 0 });
    assert.deepEqual(geserSel({ baris: 2, kolom: 3 }, 'End', 8, 7), { baris: 2, kolom: 6 });
    assert.equal(geserSel({ baris: 0, kolom: 0 }, 'Tab', 8, 7), null);
  });
});

describe('rincian kehadiran', () => {
  it('memakai noCache=1; Hadir memuat Terlambat', async () => {
    const diminta = [];
    const hasil = await ambilKehadiran(klien((url, opsi) => {
      diminta.push([url, opsi.params]);
      return { data: { data: { Hadir: 962, Terlambat: 28, Sakit: 35, Izin: 20, 'Tanpa Keterangan': 35 } } };
    }));
    assert.deepEqual(diminta, [['/api/v1/admin-sekolah/dashboard/statistik-kehadiran', { noCache: 1 }]]);
    assert.deepEqual(hasil.segmen.map((s) => s.jumlah), [990, 35, 20, 35]);
    assert.equal(hasil.total, 1080);
    assert.equal(petakanKehadiran({ data: {} }).total, 0);
  });
});

describe('sesi mengajar', () => {
  // Bentuk monitoring/absensi-mapel-hari-ini (backend rilis 2).
  const baris = (jam_mulai, jam_selesai, status, lebih) => ({
    tipe: 'mapel', jam_mulai, jam_selesai, status, kategori: 'KBM', nama_kelas: 'X RPL 1', nama_mapel: 'Matematika',
    nama_guru: 'Sri', hadir: null, total: 36, guru_nonaktif: false, ...lebih,
  });
  const istirahat = {
    tipe: 'non_mapel', jam_mulai: '09:30', jam_selesai: '09:45', kategori: 'Istirahat', nama_guru: null, nama_mapel: null,
    nama_kelas: null, hadir: null, total: null, status: null, tercatat: null,
  };
  const PUKUL = 11 * 60 + 30;

  it('status menurut server lalu jam sekolah; `hadir` tidak dipetakan', () => {
    const [a] = petakanSesi([baris('07:00', '08:30', 'Lewat, belum diisi', { jadwal_id: 9 })]);
    assert.equal(a.jadwalId, 9);
    assert.equal('hadir' in a, false);
    const status = (mulai, selesai, teks) => klasifikasiSesi(petakanSesi([baris(mulai, selesai, teks)])[0], PUKUL);
    assert.equal(status('07:00', '08:30', 'Belum mulai'), 'belum_diisi');
    assert.equal(status('10:15', '11:45', 'Belum waktu'), 'berlangsung');
    assert.equal(status('13:00', '14:30', 'Belum mulai'), 'belum_mulai');
    assert.equal(status('07.00', '08.30', 'Sudah diisi'), 'terisi');
    assert.equal(status('07:00', '08:30', 'Guru nonaktif'), 'nonaktif');
    // Batas sama dengan server: pada menit jam selesai masih berlangsung, semenit kemudian belum diisi.
    const pas = petakanSesi([baris('10:00', '11:30', 'Sedang berlangsung')])[0];
    assert.equal(klasifikasiSesi(pas, PUKUL), 'berlangsung');
    assert.equal(klasifikasiSesi(pas, PUKUL + 1), 'belum_diisi');
    assert.equal(klasifikasiSesi(petakanSesi([baris('07:00', '08:00', 'Sedang berlangsung', { guru_nonaktif: true })])[0], PUKUL), 'nonaktif');
    assert.equal(klasifikasiSesi(petakanSesi([baris('07:00', '08:00', 'Sedang berlangsung', { tercatat: 3 })])[0], PUKUL), 'terisi');
  });

  it('temuan 2: jam istirahat (non_mapel) bukan sesi mengajar', () => {
    const daftar = petakanSesi([istirahat, baris('07:00', '08:30', 'Lewat, belum diisi')]);
    assert.equal(daftar.length, 1);
    assert.deepEqual(urutkanSesi(daftar, PUKUL).map((s) => [s.mapel, s.status]), [['Matematika', 'belum_diisi']]);
  });

  it('D: kirim ulang menunggu boleh_lagi_pada walau diingatkan_pada belum terisi', () => {
    const kini = Date.parse('2027-01-25T04:30:00Z');
    const nanti = '2027-01-25T05:00:00Z';
    assert.equal(bolehIngatkanPada({ diingatkanPada: null }, nanti, kini), Date.parse(nanti));
    assert.equal(bolehIngatkanPada({ diingatkanPada: '2027-01-25T04:20:00Z' }, undefined, kini), Date.parse('2027-01-25T04:20:00Z') + JEDA_INGATKAN_MS);
    assert.equal(bolehIngatkanPada({ diingatkanPada: null }, '2027-01-25T04:00:00Z', kini), null);
  });

  it('delapan baris: belum diisi, berlangsung, belum mulai; sudah diisi dan nonaktif paling akhir', () => {
    const daftar = petakanSesi([
      ...Array.from({ length: 5 }, () => baris('07:00', '08:00', 'Sudah diisi')),
      baris('07:00', '08:00', 'Guru nonaktif'),
      ...Array.from({ length: 3 }, () => baris('13:00', '14:00', 'Belum mulai')),
      ...Array.from({ length: 3 }, () => baris('10:15', '11:45', 'Berlangsung')),
      baris('08:30', '10:00', 'Lewat, belum diisi'),
      baris('07:00', '08:30', 'Lewat, belum diisi'),
    ]);
    const terurut = urutkanSesi(daftar, PUKUL);
    const delapan = pilihSesi(terurut);
    assert.deepEqual(delapan.map((s) => s.status), [
      'belum_diisi', 'belum_diisi', 'berlangsung', 'berlangsung', 'berlangsung', 'belum_mulai', 'belum_mulai', 'belum_mulai',
    ]);
    assert.deepEqual(delapan.slice(0, 2).map((s) => [s.jamMulai, s.lewatMenit]), [['07:00', 180], ['08:30', 90]]);
    assert.equal(terurut.at(-1).status, 'nonaktif');
    assert.equal(catatanSesi(8, 120), 'Menampilkan 8 dari 120 sesi. Yang belum diisi dan sedang berlangsung ada di atas.');
    assert.equal(catatanSesi(3, 3), 'Menampilkan 3 sesi.');
  });

  it('D: jawaban dan setiap kode galat punya pesan', () => {
    const jawaban = { diantrekan: true, dikirim_pada: 'a', boleh_lagi_pada: 'b' };
    assert.deepEqual(petakanIngatkan(jawaban), { dikirimPada: 'a', bolehLagiPada: 'b' });
    assert.deepEqual(petakanIngatkan({ data: jawaban }), { dikirimPada: 'a', bolehLagiPada: 'b' });
    assert.equal(petakanIngatkan({ msg: 'ok' }), null);
    const pesan = ['SUDAH_DIISI', 'BELUM_MULAI', 'TIDAK_WAJIB', 'GURU_NONAKTIF', 'GURU_TANPA_AKUN'].map((kode) => pesanGalatIngatkan(galat(409, { kode })));
    assert.equal(new Set(pesan).size, 5);
    assert.match(pesanGalatIngatkan(galat(429, { kode: 'TERLALU_SERING' })), /Batas pengingat/);
    assert.match(pesanGalatIngatkan(galat(503)), /tidak tersedia/);
    assert.match(pesanGalatIngatkan(galat(503, { kode: 'PENGINGAT_DIMATIKAN' })), /dimatikan/);
    assert.match(pesanGalatIngatkan(galat(503, { kode: 'LAYANAN_SEMENTARA' })), /sebentar lagi/);
    assert.match(pesanGalatIngatkan(galat(422, { kode: 'ISIAN_TIDAK_SAH' })), /Muat ulang/);
    assert.match(pesanGalatIngatkan(galat(404, { error: 'Endpoint not found' })), /belum tersedia/);
    assert.match(pesanGalatIngatkan(galat(404, { kode: 'TIDAK_DITEMUKAN' })), /tidak ditemukan/);
    assert.match(pesanGalatIngatkan(new Error('putus')), /belum dapat dipastikan/);
  });
});

describe('antrean izin', () => {
  const mentah = [
    { id: 1, status: 'Menunggu', nama_siswa: 'Bunga', kelas: 'X RPL 1', jenis_izin: 'Izin', tanggal_izin: 'hari ini', diajukan_at: '2027-01-25T02:30:00Z' },
    { id: 2, status: 'Disetujui', nama_siswa: 'Lain' },
  ];

  it('hanya yang Menunggu, terbaru di atas, dengan keterangan baris', () => {
    const butir = petakanIzin('murid', mentah);
    assert.equal(butir.length, 1);
    assert.equal(butir[0].kunci, 'murid:1');
    assert.equal(keteranganIzin(butir[0], 'Asia/Jakarta', new Date('2027-01-25T04:30:00Z')), 'X RPL 1 · Izin hari ini · diajukan 2 jam lalu');
    const pegawai = petakanIzin('pegawai', [{ id: 7, status: 'Menunggu', nama_pegawai: 'Sri', jenis_izin: 'Sakit', tanggal_izin: '26 Jan', createdAt: 'kemarin', diajukan_at: '2027-01-25T03:00:00Z' }]);
    assert.deepEqual(urutkanIzin([...butir, ...pegawai]).map((b) => b.id), [7, 1]);
    assert.deepEqual(petakanIzin('murid', undefined), []);
    assert.equal(jalurIzin('pegawai', 7), '/api/v1/admin-sekolah/perizinan-pegawai/7');
  });

  it('temuan 10: tanpa diajukan_at, tanggal dd-MM-yyyy kedua daftar dibandingkan', () => {
    const murid = petakanIzin('murid', [{ id: 'm', status: 'Menunggu', diajukan: '10-12-2026' }]);
    const pegawai = petakanIzin('pegawai', [{ id: 'p', status: 'Menunggu', createdAt: '13-12-2026' }]);
    assert.deepEqual(urutkanIzin([...murid, ...pegawai]).map((b) => b.id), ['p', 'm']);
  });

  const tiruan = ({ status = 'Menunggu', jawabPut, galatBaca, galatPut }) => {
    const kirim = [];
    return {
      kirim,
      get: async (url) => { kirim.push(['get', url]); if (galatBaca) throw galatBaca; return { data: { data: { id: 7, status } } }; },
      put: async (url, badan) => { kirim.push(['put', url, badan]); if (galatPut) throw galatPut; return { data: jawabPut ?? { data: { id: 7, status: badan.status } } }; },
    };
  };
  const butir7 = { jenis: 'murid', id: 7, nama: 'Bunga' };

  it('temuan 1: status dibaca ulang, prasyarat dikirim, izin yang sudah diputuskan tidak ditulis', async () => {
    assert.deepEqual(badanKeputusan('Ditolak', 'x'), { status: 'Ditolak', catatan_admin: 'x', status_sebelumnya: 'Menunggu' });
    const sah = tiruan({});
    await kirimKeputusan(sah, butir7, 'Disetujui', '');
    assert.deepEqual(sah.kirim.map(([cara]) => cara), ['get', 'put']);
    assert.equal(sah.kirim[1][2].status_sebelumnya, 'Menunggu');
    const usang = tiruan({ status: 'Disetujui' });
    await assert.rejects(() => kirimKeputusan(usang, butir7, 'Ditolak', 'x'), { sudahDiputuskan: true, statusSekarang: 'Disetujui' });
    assert.deepEqual(usang.kirim.map(([cara]) => cara), ['get'], 'tidak ada PUT');
    const server = tiruan({ galatPut: galat(409, { kode: 'SUDAH_DIPUTUSKAN', status_sekarang: 'Ditolak' }) });
    await assert.rejects(() => kirimKeputusan(server, butir7, 'Disetujui', ''), { sudahDiputuskan: true, statusSekarang: 'Ditolak' });
  });

  it('temuan 1: status tidak bisa dibaca berarti keputusan tidak dikirim; 429 diteruskan apa adanya', async () => {
    const mati = tiruan({ galatBaca: new Error('Network Error') });
    await assert.rejects(() => kirimKeputusan(mati, butir7, 'Disetujui', ''), { pesanAntrean: PESAN_STATUS_BELUM_DIPERIKSA, tanpaKirim: true });
    assert.equal(mati.kirim.length, 1);
    const sibuk = galat(429);
    await assert.rejects(() => kirimKeputusan(tiruan({ galatBaca: sibuk }), butir7, 'Disetujui', ''), (e) => e === sibuk);
    await assert.rejects(() => kirimKeputusan(tiruan({ galatBaca: galat(404) }), butir7, 'Disetujui', ''), { usang: true });
  });

  it('temuan 4: 2xx tanpa id dan status yang cocok bukan sukses', async () => {
    for (const jawabPut of [{ msg: 'ok' }, '<html>', { data: { id: 8, status: 'Disetujui' } }, { data: { id: 7 } }]) {
      await assert.rejects(() => kirimKeputusan(tiruan({ jawabPut }), butir7, 'Disetujui', ''), /tidak dikenali/, JSON.stringify(jawabPut));
    }
    // Server membaca ulang sesudah commit: status lain berarti sudah ditimpa keputusan lain.
    await assert.rejects(() => kirimKeputusan(tiruan({ jawabPut: { data: { id: 7, status: 'Ditolak' } } }), butir7, 'Disetujui', ''), { statusSekarang: 'Ditolak' });
  });

  it('temuan 4: "tercatat pada absensi" untuk pegawai hanya bila ada baris yang ditulis', () => {
    const pegawai = { jenis: 'pegawai', nama: 'Sri' };
    assert.match(teksDisetujui(butir7, {}), /tercatat pada absensi/);
    assert.match(teksDisetujui(pegawai, { materialize_stats: { inserted: 1, updated: 0, skipped: 0 } }), /tercatat pada absensi/);
    for (const materialize_stats of [null, undefined, { inserted: 0, updated: 0, skipped: 3 }]) {
      assert.doesNotMatch(teksDisetujui(pegawai, { materialize_stats }), /tercatat pada absensi/);
    }
  });

  it('alasan tolak wajib; "Lainnya" wajib ditulis, maksimal 500', () => {
    assert.equal(validasiTolak({ alasan: '', tulisan: '' }).galat.alasan, 'Pilih satu alasan.');
    assert.deepEqual(validasiTolak({ alasan: ALASAN_TOLAK[0], tulisan: 'x' }), { sah: true, galat: {}, catatan: 'Surat atau bukti belum dilampirkan' });
    assert.equal(validasiTolak({ alasan: 'Lainnya', tulisan: '   ' }).sah, false);
    assert.equal(validasiTolak({ alasan: 'Lainnya', tulisan: 'a'.repeat(500) }).sah, true);
    assert.equal(validasiTolak({ alasan: 'Lainnya', tulisan: 'a'.repeat(501) }).sah, false);
    assert.deepEqual(validasiTolak({ alasan: 'Lainnya', tulisan: ' surat tidak terbaca ' }).catatan, 'surat tidak terbaca');
  });

  it('C1: "Urungkan" hanya bila jawaban memuat token dan batas waktu', () => {
    const urungkan = { token: 't', sampai: '2027-01-25T04:30:30Z' };
    assert.deepEqual(bacaUrungkan({ data: { urungkan } }), urungkan);
    assert.deepEqual(bacaUrungkan({ urungkan }), urungkan);
    for (const badan of [undefined, {}, { msg: 'ok', data: {} }, { data: { urungkan: null } }, { data: { urungkan: { token: '' } } }, { data: { urungkan: { token: 't' } } }]) {
      assert.equal(bacaUrungkan(badan), null, JSON.stringify(badan));
    }
  });

  it('C1: pesan 409, 429, 404, dan hasil belum pasti', () => {
    for (const kode of ['WAKTU_URUNGKAN_HABIS', 'KEPUTUSAN_SUDAH_BERUBAH', 'SEMESTER_TERKUNCI']) {
      assert.notEqual(pesanGalatUrungkan(galat(409, { kode })), pesanGalatUrungkan(galat(409)), kode);
    }
    assert.match(pesanGalatUrungkan(galat(429)), /Terlalu banyak/);
    assert.match(pesanGalatUrungkan(galat(404)), /tidak bisa diurungkan/);
    assert.match(pesanGalatUrungkan(galat(502)), /belum dapat dipastikan/);
  });
});

describe('agenda bersyarat', () => {
  // Bentuk `tampil()` di src/kalender/layanan-agenda.js (backend rilis 2).
  const agenda = (lebih) => ({
    id: 'a1', jenis: 'ASESMEN_SUMATIF', sifat_hari: 'MASUK_NON_KBM', judul: 'Ujian praktik', keterangan: null,
    tanggal_mulai: '2027-01-27', tanggal_selesai: '2027-01-27', jam_pulang: null, semua_tingkat: true, tingkat_ids: [],
    kelas_ids: [], tanpa_sasaran: false, diperbarui_pada: '2027-01-20T01:00:00.000Z', ...lebih,
  });

  it('hanya agenda yang mengubah absensi', () => {
    assert.equal(mengubahAbsensi(agenda({ sifat_hari: 'MASUK_KBM' })), false);
    for (const sifat_hari of ['LIBUR', 'MASUK_NON_KBM', 'PULANG_CEPAT']) assert.equal(mengubahAbsensi(agenda({ sifat_hari })), true, sifat_hari);
    assert.equal(mengubahAbsensi(agenda({ jenis: 'TETAP_MASUK', sifat_hari: 'MASUK_KBM' })), true);
  });

  it('temuan 3: agenda tanpa sasaran diabaikan; "Tetap masuk" pulang cepat menyebut jamnya', () => {
    assert.equal(mengubahAbsensi(agenda({ jenis: 'TETAP_MASUK', sifat_hari: 'MASUK_KBM', semua_tingkat: false, tanpa_sasaran: true })), false);
    const tetap = agenda({ jenis: 'TETAP_MASUK', sifat_hari: 'PULANG_CEPAT', jam_pulang: '11.00', judul: 'Kelas pengganti' });
    assert.equal(teksAgenda(tetap, null).isi, 'Kelas pengganti. Sekolah tetap masuk, pulang cepat pukul 11.00.');
  });

  it('jendela hari ini sampai tiga hari ke depan', () => {
    assert.deepEqual(jendelaAgenda('2027-01-30'), { dari: '2027-01-30', sampai: '2027-02-02' });
    const pada = (mulai, selesai = mulai) => agendaMendatang([agenda({ tanggal_mulai: mulai, tanggal_selesai: selesai })], '2027-01-25').length;
    assert.equal(pada('2027-01-24'), 0);
    assert.equal(pada('2027-01-25'), 1);
    assert.equal(pada('2027-01-28'), 1);
    assert.equal(pada('2027-01-29'), 0);
    assert.equal(pada('2027-01-20', '2027-01-26'), 1);
    assert.deepEqual(agendaMendatang(undefined, '2027-01-25'), []);
  });

  it('kalimat: seluruh sekolah dan cakupan tingkat', () => {
    assert.deepEqual(teksAgenda(agenda(), null), { tanggal: 'Rabu, 27 Jan.', isi: 'Ujian praktik. Semua sesi reguler ditiadakan.' });
    const sasaran = { tingkat: [{ id: 3, nama: 'XII', kelas: [{ id: 1, nama: 'XII A' }, { id: 2, nama: 'XII B' }] }] };
    const sempit = agenda({ semua_tingkat: false, tingkat_ids: [3], kelas_ids: [] });
    assert.equal(teksAgenda(sempit, sasaran).isi, 'Ujian praktik (2 kelas). Sesi reguler kelas XII ditiadakan.');
    assert.match(teksAgenda(sempit, null).isi, /sebagian kelas/);
  });
});

describe('toast dan teks', () => {
  it('paling banyak tiga bertumpuk', () => {
    const daftar = [1, 2, 3, 4].reduce((d, id) => tambahToast(d, { id }), []);
    assert.equal(MAKS_TOAST, 3);
    assert.deepEqual(daftar.map((t) => t.id), [2, 3, 4]);
  });

  it('tanpa warna mentah, "Anda", em dash, atau localStorage di folder dasbor', () => {
    const akar = new URL('./', import.meta.url);
    const berkas = readdirSync(akar, { recursive: true }).filter((n) => /\.jsx?$/.test(n) && !/\.test\./.test(n));
    assert.ok(berkas.length >= 25, `hanya ${berkas.length} berkas`);
    for (const nama of berkas) {
      const isi = readFileSync(new URL(nama, akar), 'utf8');
      assert.doesNotMatch(isi, /#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?)\(/, nama);
      assert.doesNotMatch(isi, /—|\bAnda\b/, nama);
      // Satu pengecualian: nomor langkah pada banner penyiapan yang ditutup (keputusan pemilik).
      if (nama !== 'sumber/sembunyiPengingat.js') assert.doesNotMatch(isi, /localStorage/, nama);
    }
  });
});

describe('temuan 5: jeda penyegaran berkala', () => {
  it('berhenti pada galat menetap dan endpoint belum ada, menghormati 429', () => {
    assert.equal(selangPenyegaran(BELUM_TERSEDIA, null), false);
    for (const status of [400, 403, 422]) assert.equal(selangPenyegaran(undefined, galat(status)), false, String(status));
    assert.equal(selangPenyegaran(undefined, galat(429, { kode: 'TERLALU_BANYAK_PERMINTAAN' })), 60_000);
    assert.equal(selangPenyegaran({}, galat(500)), 60_000);
    assert.equal(selangPenyegaran({}, null), 60_000);
  });
});
