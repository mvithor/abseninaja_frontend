// Aturan murni halaman Sesi Mengajar: kelompok per jam, jeda, pengingat, waktu sekolah, dan kepala halaman.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  adalahHariIni, geserTanggal, inisialNama, jamDiZona, jamTitik, judulTanggal, keadaanIngatkan, kelompokkanPerJam,
  lewatMenit, namaTanpaGelar, petakanDaftar, petakanSesi, subjudulSesi, tanggalRingkas, tanggalSah, teksJamKe, teksLama,
  urutkanSesi,
} from './aturan.js';

const RPL = { id: 1, nama: 'X RPL 1', jurusan: 'RPL' };
const SRI = { pegawai_id: 9, nama: 'Sri Wahyuni, S.Pd.' };

const baris = (ubah = {}) => ({
  sesi_id: 's1', jadwal_ids: ['s1', 's2'], jam_mulai: '07:00', jam_selesai: '08:30', jam_ke_awal: 1, jam_ke_akhir: 2,
  kelas: RPL, mapel: { id: 3, nama: 'Matematika' }, guru: SRI, status: 'belum_diisi', hadir: null, total: null,
  jurnal_terisi: false, wajib_isi: true, diingatkan_pada: null, bisa_diingatkan: true, boleh_lagi_pada: null,
  ...ubah,
});

const meta = (ubah = {}) => ({
  tanggal: '2027-01-25', hari_ini: '2027-01-25', zona: 'Asia/Jakarta', zona_label: 'WIB', jam_server: '11:30',
  keadaan: 'ada', keterangan_libur: null, sumber: 'jadwal', diperbarui_pada: '2027-01-25T04:30:00.000Z',
  jeda: [{ nama: 'Istirahat', jam_mulai: '10:00', jam_selesai: '10:15' }],
  ...ubah,
});

const daftar = (data, ubahMeta) => petakanDaftar({ status: 'success', data, meta: meta(ubahMeta) });

const ids = (l) => l.map((s) => s.sesiId);

describe('kelompok per jam', () => {
  const blok = (id, mulai, selesai, awal, akhir, ubah = {}) => baris({
    sesi_id: id, jam_mulai: mulai, jam_selesai: selesai, jam_ke_awal: awal, jam_ke_akhir: akhir, ...ubah,
  });
  const jeda = [
    { nama: 'Istirahat', jam_mulai: '10:00', jam_selesai: '10:15' },
    { nama: 'Salat zuhur', jam_mulai: '11:45', jam_selesai: '13:00' },
  ];

  it('blok 2 jam dan 3 jam antar kelas tidak tercampur; urut mulai lalu selesai', () => {
    const hasil = daftar([
      blok('tiga', '07:00', '09:15', 1, 3, { kelas: { id: 2, nama: 'XI RPL 1', jurusan: 'RPL' } }),
      blok('dua', '07:00', '08:30', 1, 2),
      blok('dua-b', '07:00', '08:30', 1, 2, { kelas: { id: 3, nama: 'XII AKL 1', jurusan: 'AKL' } }),
      blok('satu', '08:30', '09:15', 3, 3),
    ]);
    const kelompok = kelompokkanPerJam(hasil.daftar, hasil.meta);
    assert.deepEqual(kelompok.map((k) => [k.jamMulai, k.jamSelesai, k.teksJamKe, ids(k.baris)]), [
      ['07:00', '08:30', 'Jam ke-1 sampai 2', ['dua', 'dua-b']],
      ['07:00', '09:15', 'Jam ke-1 sampai 3', ['tiga']],
      ['08:30', '09:15', 'Jam ke-3', ['satu']],
    ]);
    assert.equal(new Set(kelompok.map((k) => k.kunci)).size, 3);
  });

  it('jeda sebelum kelompok pertama yang mulai pada atau sesudah jeda selesai, tidak di paling atas atau bawah', () => {
    const hasil = daftar([
      blok('a', '07:00', '08:30', 1, 2), blok('b', '10:15', '11:45', 5, 6), blok('c', '13:00', '14:30', 7, 8),
    ], { jeda });
    assert.deepEqual(kelompokkanPerJam(hasil.daftar, hasil.meta).map((k) => (k.jenis === 'jeda' ? k.nama : k.jamMulai)), [
      '07:00', 'Istirahat', '10:15', 'Salat zuhur', '13:00',
    ]);
    const sesudah = daftar([blok('b', '10:15', '11:45', 5, 6)], { jeda });
    assert.deepEqual(kelompokkanPerJam(sesudah.daftar, sesudah.meta).map((k) => k.jenis), ['jam']);
  });

  it('dua jeda di antara dua kelompok tampil berurutan menurut waktu', () => {
    const hasil = daftar([blok('a', '07:00', '08:30', 1, 2), blok('c', '13:00', '14:30', 7, 8)], { jeda: [jeda[1], jeda[0]] });
    assert.deepEqual(kelompokkanPerJam(hasil.daftar, hasil.meta).map((k) => k.nama ?? k.jamMulai), [
      '07:00', 'Istirahat', 'Salat zuhur', '13:00',
    ]);
  });

  it('urutan baris: belum diisi, guru nonaktif atau berhalangan, berlangsung, sudah diisi, belum mulai, lalu kelas', () => {
    const l = daftar([
      baris({ sesi_id: 'mulai', status: 'belum_mulai' }),
      baris({ sesi_id: 'isi', status: 'sudah_diisi' }),
      baris({ sesi_id: 'langsung', status: 'berlangsung' }),
      baris({ sesi_id: 'sakit', status: 'guru_berhalangan' }),
      baris({ sesi_id: 'na', status: 'guru_nonaktif', kelas: { id: 2, nama: 'XI RPL 1', jurusan: 'RPL' } }),
      baris({ sesi_id: 'lewat2', status: 'belum_diisi', kelas: { id: 5, nama: 'XII RPL 1', jurusan: 'RPL' } }),
      baris({ sesi_id: 'lewat1', status: 'belum_diisi' }),
    ]).daftar;
    assert.deepEqual(ids(urutkanSesi(l)), ['lewat1', 'lewat2', 'sakit', 'na', 'langsung', 'isi', 'mulai']);
  });

  it('ringkasan per kelompok', () => {
    const hasil = daftar([
      baris({ sesi_id: 'a', status: 'belum_diisi' }), baris({ sesi_id: 'b', status: 'guru_nonaktif' }),
      baris({ sesi_id: 'c', status: 'guru_berhalangan' }), baris({ sesi_id: 'd', status: 'berlangsung' }),
      baris({ sesi_id: 'e', status: 'sudah_diisi', jam_mulai: '08:30', jam_selesai: '10:00' }),
    ]);
    const [satu, dua] = kelompokkanPerJam(hasil.daftar, hasil.meta);
    assert.equal(satu.ringkasan.teks, '4 sesi · 1 belum diisi, 1 berlangsung, 1 guru nonaktif, 1 guru izin atau sakit');
    assert.deepEqual(
      [satu.ringkasan.jumlah, satu.ringkasan.belumDiisi, satu.ringkasan.berlangsung, satu.ringkasan.guruNonaktif, satu.ringkasan.guruBerhalangan],
      [4, 1, 1, 1, 1],
    );
    assert.equal(dua.ringkasan.teks, '1 sesi');
  });

  it('"sekarang" memakai tanggal dan jam server, bukan jam perangkat', () => {
    const isi = [blok('a', '07:00', '08:30', 1, 2), blok('b', '10:15', '11:45', 5, 6)];
    const tandai = (ubah) => {
      const h = daftar(isi, { jeda: [], ...ubah });
      return kelompokkanPerJam(h.daftar, h.meta).map((k) => k.sekarang);
    };
    assert.deepEqual(tandai(), [false, true]);
    assert.deepEqual(tandai({ jam_server: '11:45' }), [false, false], 'menit selesai bukan "sekarang" (mengikuti rancangan)');
    assert.deepEqual(tandai({ jam_server: '10:15' }), [false, true]);
    assert.deepEqual(tandai({ tanggal: '2027-01-24' }), [false, false], 'tanggal lampau');
    assert.deepEqual(tandai({ tanggal: '2027-01-26' }), [false, false], 'tanggal depan');
  });

  it('teks jam ke', () => {
    assert.equal(teksJamKe(1, 2), 'Jam ke-1 sampai 2');
    assert.equal(teksJamKe(4, 4), 'Jam ke-4');
    assert.equal(teksJamKe(null, null), '');
    assert.equal(teksJamKe(3, null), 'Jam ke-3');
  });
});

describe('pengingat', () => {
  const kini = Date.parse('2027-01-25T04:30:00.000Z');
  const sesi = (ubah) => petakanSesi(baris(ubah));

  it('boleh, menunggu, atau tanpa tombol', () => {
    assert.equal(keadaanIngatkan(sesi(), kini).jenis, 'boleh');
    assert.deepEqual(
      keadaanIngatkan(sesi({ boleh_lagi_pada: '2027-01-25T04:42:00.000Z', diingatkan_pada: '2027-01-25T04:12:00.000Z', bisa_diingatkan: false }), kini),
      { jenis: 'tunggu', diingatkanPada: '2027-01-25T04:12:00.000Z', bolehLagiPada: '2027-01-25T04:42:00.000Z' },
    );
    assert.equal(keadaanIngatkan(sesi({ bisa_diingatkan: false }), kini).jenis, 'tanpa');
    assert.equal(keadaanIngatkan(sesi({ bisa_diingatkan: false, boleh_lagi_pada: '2027-01-25T04:00:00.000Z' }), kini).jenis, 'tanpa', 'tenggat lewat, server belum membolehkan');
  });

  it('sudah diisi, guru nonaktif, dan guru berhalangan tidak pernah punya tombol', () => {
    for (const status of ['sudah_diisi', 'guru_nonaktif', 'guru_berhalangan']) {
      assert.equal(keadaanIngatkan(sesi({ status, boleh_lagi_pada: '2027-01-25T05:00:00.000Z' }), kini).jenis, 'tanpa', status);
    }
  });

  it('blok sebagian digantikan yang sudah diisi mengikuti bisa_diingatkan server', () => {
    // Server: jam pengganti sudah terisi (status blok "sudah_diisi"), jam guru asal masih kosong.
    const sebagian = (lebih) => sesi({
      status: 'sudah_diisi', penggantian: { lengkap: false, pengganti: [{ pegawai_id: 41, nama: 'Budi', jadwal_ids: ['s1'] }] }, ...lebih,
    });
    assert.equal(keadaanIngatkan(sebagian(), kini).jenis, 'boleh');
    assert.equal(keadaanIngatkan(sebagian({ bisa_diingatkan: false }), kini).jenis, 'tanpa');
    assert.equal(keadaanIngatkan(sebagian({ bisa_diingatkan: false, boleh_lagi_pada: '2027-01-25T04:42:00.000Z' }), kini).jenis, 'tunggu');
  });
});

describe('waktu', () => {
  it('jam menurut zona sekolah, bukan zona perangkat', () => {
    assert.equal(jamDiZona('Asia/Jakarta', '2027-01-25T04:12:00.000Z'), '11:12');
    assert.equal(jamDiZona('Asia/Makassar', '2027-01-25T04:12:00.000Z'), '12:12');
    assert.equal(jamDiZona('Asia/Jayapura', '2027-01-25T04:12:00.000Z', '.'), '13.12');
    assert.equal(jamDiZona('Asia/Jakarta', null), '');
    assert.equal(jamDiZona('Asia/Jakarta', 'bukan waktu'), '');
    assert.equal(jamTitik('08:30'), '08.30');
  });

  it('tanggal: sah, geser lewat batas bulan dan tahun, dan format', () => {
    assert.equal(tanggalSah('2027-01-25'), '2027-01-25');
    for (const salah of [null, '', '2027-02-30', '25-01-2027', '2027-1-5', 'besok']) assert.equal(tanggalSah(salah), null, String(salah));
    assert.equal(geserTanggal('2027-01-01', -1), '2026-12-31');
    assert.equal(geserTanggal('2027-02-28', 1), '2027-03-01');
    assert.equal(geserTanggal('2028-02-28', 1), '2028-02-29');
    assert.equal(judulTanggal('2027-01-25'), 'Senin, 25 Januari 2027');
    assert.equal(tanggalRingkas('2027-01-25'), 'Senin, 25 Jan 2027');
    assert.equal(tanggalRingkas(''), '');
  });

  it('hari ini ditentukan server', () => {
    assert.equal(adalahHariIni({ tanggal: '2027-01-25', hariIni: '2027-01-25' }), true);
    assert.equal(adalahHariIni({ tanggal: '2027-01-24', hariIni: '2027-01-25' }), false);
    assert.equal(adalahHariIni(null), false);
  });

  it('lama sesudah sesi berakhir, hanya untuk hari ini', () => {
    const s = petakanSesi(baris());
    assert.equal(lewatMenit(s, daftar([]).meta), 180);
    assert.equal(lewatMenit(s, daftar([], { tanggal: '2027-01-24' }).meta), null);
    assert.equal(lewatMenit(s, daftar([], { jam_server: '08:00' }).meta), null);
    assert.equal(lewatMenit(s, null), null);
    assert.equal(teksLama(180), '3 jam');
    assert.equal(teksLama(65), '1 jam 5 menit');
    assert.equal(teksLama(12), '12 menit');
    assert.equal(teksLama(0), 'kurang dari 1 menit');
  });
});

describe('nama dan kepala halaman', () => {
  it('nama tanpa gelar dan inisial', () => {
    assert.equal(namaTanpaGelar('Sri Wahyuni, S.Pd.'), 'Sri Wahyuni');
    assert.equal(inisialNama('Élise Maharani, M.Pd.'), 'ÉM');
    assert.equal(inisialNama('Sukarno'), 'S');
    assert.equal(inisialNama(''), '');
  });

  it('subjudul menurut keadaan', () => {
    const h = daftar([baris(), baris({ sesi_id: 'b' }), baris({ sesi_id: 'c', kelas: { id: 2, nama: 'XI RPL 1', jurusan: 'RPL' } })]);
    const namaSekolah = 'SMK Contoh';
    assert.equal(subjudulSesi({ namaSekolah, meta: h.meta, daftar: h.daftar }), 'SMK Contoh · 2 kelas · 3 sesi · Diperbarui 11.30 WIB');
    const lampau = daftar([baris()], { tanggal: '2027-01-22' });
    assert.equal(subjudulSesi({ namaSekolah, meta: lampau.meta, daftar: lampau.daftar }), 'SMK Contoh · 1 kelas · 1 sesi');
    for (const [keadaan, teks] of [
      ['libur', 'Hari libur'], ['belum_ada_jadwal', 'Jadwal pelajaran belum disusun'], ['tanpa_sesi', 'Tidak ada sesi'],
    ]) assert.equal(subjudulSesi({ namaSekolah, meta: daftar([], { keadaan }).meta }), `SMK Contoh · ${teks}`);
    assert.equal(subjudulSesi({ namaSekolah, meta: null }), 'SMK Contoh · Memuat sesi');
    assert.equal(subjudulSesi({ namaSekolah: '', meta: null, galat: true }), 'Sesi belum bisa dimuat');
  });
});
