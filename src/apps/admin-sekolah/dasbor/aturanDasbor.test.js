// Aturan murni dasbor admin dan pemetaan tiap kontrak (A, B, C1, D, agenda, antrean), termasuk jawaban 404.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { judulTanggal, menitDiZona, jamBerzona, tanggalDiZona, teksDiajukan, teksDurasi } from './aturan/waktu.js';
import { BELUM_TERSEDIA, ambilAtauBelumTersedia, angkaAtauNull, ulangiMuat } from './sumber/muat.js';
import { JALUR_RINGKASAN, ambilRingkasan, petakanRingkasan, persenHadir, susunSel, teksSelisih, titikGaris } from './sumber/ringkasan.js';
import { ambilPeta, delapanTeratas, geserSel, petakanPeta, saringKelas, tingkatWarna } from './sumber/peta.js';
import { ambilKehadiran, petakanKehadiran } from './sumber/statistik.js';
import {
  catatanSesi, klasifikasiSesi, pesanGalatIngatkan, petakanIngatkan, petakanSesi, pilihSesi, urutkanSesi,
} from './sumber/sesi.js';
import {
  ALASAN_TOLAK, bacaUrungkan, jalurIzin, keteranganIzin, pesanGalatUrungkan, petakanIzin, urutkanIzin, validasiTolak,
} from './sumber/izin.js';
import { agendaMendatang, jendelaAgenda, mengubahAbsensi, teksAgenda } from './sumber/agenda.js';
import { MAKS_TOAST, tambahToast } from './umum/antreanToast.js';

const galat = (status, data = {}) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers: {} } });
const klien = (jawab) => ({ get: async (url, opsi) => jawab(url, opsi) });
const klien404 = klien(() => { throw galat(404, { error: 'Endpoint not found' }); });

const hari = (tanggal, lebih) => ({
  tanggal, hari_sekolah: true, lengkap: true, murid_terdaftar: 1080, hadir_termasuk_terlambat: 990, terlambat: 28, sakit: 35,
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
    const sel = susunSel(petakanRingkasan(badanRingkasan()));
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
    assert.equal(persenHadir({ hadir: 0, muridTerdaftar: 0 }), null);
  });

  it('hari belum lengkap: "Tanpa keterangan" tidak dibandingkan', () => {
    const sel = susunSel(petakanRingkasan(badanRingkasan({ hari_ini: hari('2027-01-25', { lengkap: false }) })));
    assert.deepEqual(sel[1].selisih, { arah: null, teks: 'belum lengkap' });
    assert.equal(sel[2].selisih.arah, 'naik');
  });

  it('hari libur dan angka null tampil kosong, bukan 0', () => {
    const kosong = Object.fromEntries(Object.keys(hari('x')).map((k) => [k, null]));
    const libur = susunSel(petakanRingkasan(badanRingkasan({
      hari_ini: { ...kosong, tanggal: '2027-01-25', hari_sekolah: false }, seri: [], pembanding: null,
    })));
    for (const s of libur) assert.deepEqual([s.nilai, s.satuan, s.selisih.arah, s.seri.length], ['-', 'hari libur', null, 0]);
    const tanpaData = susunSel(petakanRingkasan(badanRingkasan({ hari_ini: { ...kosong, tanggal: '2027-01-25', hari_sekolah: true } })));
    for (const s of tanpaData) assert.deepEqual([s.nilai, s.selisih.teks], ['-', 'Belum ada data hari ini']);
  });

  it('garis: hari tanpa data meninggalkan celah, seri kosong tidak digambar', () => {
    assert.equal(titikGaris([], 96, 32), null);
    assert.equal(titikGaris([{ nilai: null }], 96, 32), null);
    const titik = titikGaris([{ nilai: 1 }, { nilai: null }, { nilai: 3 }], 96, 32);
    assert.deepEqual(titik.map((t) => [t.indeks, t.x, t.y]), [[0, 4, 28], [2, 92, 4]]);
    assert.deepEqual(titikGaris([{ nilai: 5 }], 96, 32), [{ indeks: 0, x: 92, y: 16 }]);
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
  const baris = (jam_mulai, jam_selesai, status, lebih) => ({
    jam_mulai, jam_selesai, status, nama_kelas: 'X RPL 1', nama_mapel: 'Matematika', nama_guru: 'Sri', hadir: 30, total: 36, ...lebih,
  });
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
    assert.match(pesanGalatIngatkan(galat(429, { kode: 'TERLALU_SERING' })), /baru saja dikirim/);
    assert.match(pesanGalatIngatkan(galat(503)), /tidak tersedia/);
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

  it('alasan tolak wajib; "Lainnya" wajib ditulis, maksimal 500', () => {
    assert.equal(validasiTolak({ alasan: '', tulisan: '' }).galat.alasan, 'Pilih satu alasan.');
    assert.deepEqual(validasiTolak({ alasan: ALASAN_TOLAK[0], tulisan: 'x' }), { sah: true, galat: {}, catatan: 'Bukti belum lengkap' });
    assert.equal(validasiTolak({ alasan: 'Lainnya', tulisan: '   ' }).sah, false);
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
  const agenda = (lebih) => ({
    id: 1, judul: 'Ujian praktik', jenis: 'ASESMEN_SUMATIF', sifat: 'MASUK_NON_KBM',
    tanggal_mulai: '2027-01-27', tanggal_selesai: '2027-01-27', semua_tingkat: true, ...lebih,
  });

  it('hanya agenda yang mengubah absensi', () => {
    assert.equal(mengubahAbsensi(agenda({ sifat: 'MASUK_KBM' })), false);
    for (const sifat of ['LIBUR', 'MASUK_NON_KBM', 'PULANG_CEPAT']) assert.equal(mengubahAbsensi(agenda({ sifat })), true, sifat);
    assert.equal(mengubahAbsensi(agenda({ jenis: 'TETAP_MASUK', sifat: 'MASUK_KBM' })), true);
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
      assert.doesNotMatch(isi, /—|\bAnda\b|localStorage/, nama);
    }
  });
});
