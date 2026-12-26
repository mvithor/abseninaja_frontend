// Rincian kehadiran pada layar persetujuan sambung kembali (operasional.MD 28.5.1, backend f6eada7). Data uji adalah contoh pada
// kontrak (tiruan), jadi angka dan urutannya tidak diturunkan dari kode yang diuji.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BARIS_PER_HALAMAN, labelPersetujuan, potongHalaman, ringkasKehadiran,
} from './kehadiranSambung.js';
import { CONTOH_SAMBUNGAN, CONTOH_TANPA_BEDA } from './contohKontrak.js';

const KONTRAK = CONTOH_SAMBUNGAN.perbedaan.kehadiran;
const NOL = CONTOH_TANPA_BEDA.perbedaan.kehadiran;
const teksHitungan = (r) => r.hitungan.map((k) => `${k.judul}: ${k.butir.join(', ')}`);

export const CONTOH_KEHADIRAN = {
  diubah: 2,
  diisi: 2,
  jumlah: {
    ditimpa: 1, disamakan: 1, dipertahankan: 2, ditambah: 2, salinan_diubah: 1, salinan_dihapus: 0, tanggal_dipulihkan: 0,
  },
  murid: [
    { siswa_id: 501, nama: 'Rina Contoh', nis: '0001' },
    { siswa_id: 502, nama: 'Budi Contoh', nis: '0002' },
    { siswa_id: null, nama: 'Citra Contoh', nis: '0003' },
  ],
  pertemuan: [
    { pertemuan_id: 77, nomor: 1, tanggal: '2026-08-03', tanggal_baru: null, jam_mulai: '07:00', jam_selesai: '08:20', buatan_guru: false },
    { pertemuan_id: 78, nomor: 2, tanggal: '2026-08-10', tanggal_baru: null, jam_mulai: '07:00', jam_selesai: '08:20', buatan_guru: false },
    { pertemuan_id: 80, nomor: 3, tanggal: '2026-08-12', tanggal_baru: null, jam_mulai: null, jam_selesai: null, buatan_guru: true },
    { pertemuan_id: null, nomor: null, tanggal: '2026-08-17', tanggal_baru: null, jam_mulai: '07:00', jam_selesai: '08:20', buatan_guru: false },
  ],
  isian_guru: [
    { murid: 0, pertemuan: 0, jenis: 'ditimpa', lad: 'I', absenin: 'H', alasan: null, dapat_diganti_kelak: false },
    { murid: 1, pertemuan: 0, jenis: 'disamakan', lad: 'S', absenin: 'S', alasan: null, dapat_diganti_kelak: false },
    { murid: 0, pertemuan: 1, jenis: 'dipertahankan', lad: 'I', absenin: null, alasan: 'BELUM_ADA_DI_ABSENIN', dapat_diganti_kelak: true },
    { murid: 1, pertemuan: 2, jenis: 'dipertahankan', lad: 'S', absenin: null, alasan: 'PERTEMUAN_BUATAN_GURU', dapat_diganti_kelak: false },
  ],
  perubahan: [
    { murid: 1, pertemuan: 1, jenis: 'salinan_diubah', lad: 'H', absenin: 'A' },
    { murid: 1, pertemuan: 3, jenis: 'ditambah', lad: null, absenin: 'H' },
    { murid: 2, pertemuan: 3, jenis: 'ditambah', lad: null, absenin: 'H' },
  ],
};

const kelompok = (r) => Object.fromEntries(r.kelompok.map((k) => [k.kunci, k]));

test('isian guru dipisah: diganti, mulai mengikuti, disimpan sementara, dan disimpan tetap', () => {
  const r = ringkasKehadiran(CONTOH_KEHADIRAN);
  assert.deepEqual(r.kelompok.map((k) => [k.kunci, k.baris.length]), [['ditimpa', 1], ['disamakan', 1], ['tertunda', 1], ['tetap', 1]]);
  const k = kelompok(r);
  assert.equal(k.ditimpa.baris[0].teks, 'Rina Contoh (NISN 0001) · P1, Senin, 3 Agustus 2026, 07.00 sampai 08.20: Izin menjadi Hadir');
  assert.equal(k.disamakan.baris[0].teks, 'Budi Contoh (NISN 0002) · P1, Senin, 3 Agustus 2026, 07.00 sampai 08.20: tetap Sakit');
  assert.equal(
    k.tertunda.baris[0].teks,
    'Rina Contoh (NISN 0001) · P2, Senin, 10 Agustus 2026, 07.00 sampai 08.20: Izin disimpan (belum ada absensi mapelnya)',
  );
  assert.equal(k.tetap.baris[0].teks, 'Budi Contoh (NISN 0002) · P3 buatan guru, Rabu, 12 Agustus 2026: Sakit disimpan (pertemuan buatan guru)');
  assert.equal(k.ditimpa.severity, 'warning');
  assert.match(k.ditimpa.keterangan, /tidak dapat dikembalikan/);
  assert.match(k.disamakan.keterangan, /ikut terhapus kelak bila absensinya dihapus atau diliburkan/);
  assert.equal(k.tertunda.severity, 'warning');
  assert.match(k.tertunda.keterangan, /diganti tanpa persetujuan lagi/);
  assert.match(k.tertunda.keterangan, /tidak dapat diubah, tetapi dapat dihapus per sel/);
  assert.equal(r.tertahan, null);
  assert.equal(r.kosong, false);
});

test('perubahan lain memakai hitungan penuh `jumlah`, bukan `diubah` dan `diisi`', () => {
  const r = ringkasKehadiran({ ...CONTOH_KEHADIRAN, diubah: 99 });
  assert.equal(r.lain.ringkasan, '2 isian ditambahkan, 1 salinan Abseninaja diperbarui.');
  assert.deepEqual(r.lain.baris.map((b) => b.teks), [
    'Budi Contoh (NISN 0002) · P2, Senin, 10 Agustus 2026, 07.00 sampai 08.20: Hadir menjadi Alpa',
    'Budi Contoh (NISN 0002) · pertemuan baru, Senin, 17 Agustus 2026, 07.00 sampai 08.20: Hadir ditambahkan',
    'Citra Contoh (NISN 0003) · pertemuan baru, Senin, 17 Agustus 2026, 07.00 sampai 08.20: Hadir ditambahkan',
  ]);
  assert.equal(r.lain.terpotong, null);
});

test('perubahan paling banyak 200 baris; potongannya disebut', () => {
  const perubahan = Array.from({ length: 200 }, () => ({ murid: 0, pertemuan: 0, jenis: 'salinan_dihapus', lad: 'H', absenin: null }));
  const r = ringkasKehadiran({
    ...CONTOH_KEHADIRAN, jumlah: { ...CONTOH_KEHADIRAN.jumlah, ditambah: 300, salinan_diubah: 0, salinan_dihapus: 240 }, perubahan,
  });
  assert.equal(r.lain.baris.length, 200);
  assert.equal(r.lain.terpotong, 'Menampilkan 200 dari 540 perubahan; menyetujui berarti menerapkan semuanya.');
  assert.equal(r.lain.ringkasan, '300 isian ditambahkan, 240 salinan dihapus karena tidak ada di Abseninaja.');
});

test('isian guru tidak pernah dipotong', () => {
  const isian = Array.from({ length: 1234 }, () => ({ murid: 0, pertemuan: 0, jenis: 'ditimpa', lad: 'I', absenin: 'H', alasan: null, dapat_diganti_kelak: false }));
  const r = ringkasKehadiran({
    ...CONTOH_KEHADIRAN, jumlah: { ...CONTOH_KEHADIRAN.jumlah, ditimpa: 1234, disamakan: 0, dipertahankan: 0 }, isian_guru: isian,
  });
  assert.equal(kelompok(r).ditimpa.baris.length, 1234);
  assert.equal(r.tertahan, null);
});

test('halaman: setiap baris terjangkau tepat sekali, dan nomor di luar rentang dijepit', () => {
  assert.equal(BARIS_PER_HALAMAN, 100);
  for (const total of [0, 1, 100, 101, 1234, 30000]) {
    const { jumlahHalaman } = potongHalaman(total, 1);
    let lanjut = 0;
    for (let n = 1; n <= jumlahHalaman; n += 1) {
      const h = potongHalaman(total, n);
      assert.equal(h.awal, lanjut, `${total} halaman ${n}`);
      assert.ok(h.akhir - h.awal <= 100);
      lanjut = h.akhir;
    }
    assert.equal(lanjut, total);
  }
  assert.deepEqual(potongHalaman(230, 99), { nomor: 3, jumlahHalaman: 3, awal: 200, akhir: 230 });
  assert.deepEqual(potongHalaman(230, 0), { nomor: 1, jumlahHalaman: 3, awal: 0, akhir: 100 });
  assert.deepEqual(potongHalaman(230, 2.7), { nomor: 2, jumlahHalaman: 3, awal: 100, akhir: 200 });
  assert.deepEqual(potongHalaman(230, Number.NaN), { nomor: 1, jumlahHalaman: 3, awal: 0, akhir: 100 });
  assert.deepEqual(potongHalaman(0, 1), { nomor: 1, jumlahHalaman: 1, awal: 0, akhir: 0 });
});

test('hitungan setiap kelompok tampil dari `jumlah`, termasuk pertemuan dibuat dan bentrok', () => {
  assert.deepEqual(teksHitungan(ringkasKehadiran(KONTRAK)), [
    'Isian guru: Diganti: 1, Mulai mengikuti Abseninaja: 1, Dihapus: 1, Disimpan: 4',
    'Catatan Abseninaja: Ditambahkan: 3, Salinan diperbarui: 1, Salinan dihapus: 1',
    'Pertemuan: Tanggal dipulihkan: 1, Dibuat: 1, Bentrok tanggal: 1',
  ]);
});

test('layar memakai `jumlah`: `diubah` dan `diisi` tidak memengaruhi apa pun', () => {
  const r = ringkasKehadiran({ ...NOL, diubah: 99, diisi: 98 });
  assert.equal(r.kosong, true);
  assert.equal(r.tertahan, null);
  assert.equal(r.ringkasAngka, null);
  assert.deepEqual(teksHitungan(r), [
    'Isian guru: Diganti: 0, Mulai mengikuti Abseninaja: 0, Dihapus: 0, Disimpan: 0',
    'Catatan Abseninaja: Ditambahkan: 0, Salinan diperbarui: 0, Salinan dihapus: 0',
    'Pertemuan: Tanggal dipulihkan: 0, Dibuat: 0, Bentrok tanggal: 0',
  ]);
  assert.doesNotMatch(JSON.stringify(r), /9[89]/);
});

test('isian yang dihapus karena Libur: kelompok sendiri dengan peringatan tegas, dan disebut pada persetujuan', () => {
  const r = ringkasKehadiran(KONTRAK);
  assert.deepEqual(r.kelompok.map((k) => [k.kunci, k.baris.length]), [
    ['ditimpa', 1], ['disamakan', 1], ['dihapus', 1], ['tertunda', 2], ['tetap', 2],
  ]);
  const { dihapus } = kelompok(r);
  assert.equal(dihapus.judul, 'Dihapus karena Libur di Abseninaja');
  assert.equal(dihapus.severity, 'error');
  assert.match(dihapus.keterangan, /hilang saat disetujui karena hari itu Libur di Abseninaja.*tidak dapat dikembalikan/);
  assert.equal(dihapus.baris[0].teks, 'Rina Contoh (NISN 0001) · P2, Senin, 10 Agustus 2026, 07.00 sampai 08.20: Izin dihapus');
  assert.match(labelPersetujuan(r), /diganti: 1, tidak dapat dikembalikan\. Isian kehadiran guru yang dihapus karena hari itu Libur di Abseninaja: 1, tidak dapat dikembalikan\./);
  assert.doesNotMatch(labelPersetujuan(ringkasKehadiran(NOL)), /dihapus/);
  assert.equal(r.tertahan, null);
});

test('baris yang dihapus kurang dari `jumlah.dihapus` menahan persetujuan', () => {
  const r = ringkasKehadiran({ ...KONTRAK, isian_guru: KONTRAK.isian_guru.filter((b) => b.jenis !== 'dihapus') });
  assert.match(r.tertahan, /tidak lengkap/);
});

test('pertemuan yang dibuat disaring dari `pertemuan[]`, juga yang tidak dirujuk baris mana pun', () => {
  const r = ringkasKehadiran({ ...NOL, jumlah: { ...NOL.jumlah, pertemuan_dibuat: 2 }, pertemuan: [
    { pertemuan_id: null, nomor: null, tanggal: '2026-08-31', tanggal_baru: null, jam_mulai: null, jam_selesai: null, buatan_guru: false, bentrok_tanggal: false },
    KONTRAK.pertemuan[0],
    KONTRAK.pertemuan[4],
  ] });
  assert.deepEqual(r.pertemuanDibuat.map((b) => b.teks), [
    'Senin, 24 Agustus 2026, 07.00 sampai 08.20', 'Senin, 31 Agustus 2026',
  ]);
  assert.equal(r.kosong, false);
});

test('bentrok tanggal: kedua pertemuan disebut pada satu baris per tanggal', () => {
  const r = ringkasKehadiran(KONTRAK);
  assert.deepEqual(r.bentrok.map((b) => b.teks), [
    'Senin, 10 Agustus 2026: P2 dari Abseninaja, 07.00 sampai 08.20; P4 buatan guru',
  ]);
});

test('pasangan bentrok dikenali dari tanggal yang berlaku sesudah disetujui', () => {
  const p = (ubah) => ({ jam_mulai: null, jam_selesai: null, tanggal_baru: null, buatan_guru: false, bentrok_tanggal: true, ...ubah });
  const r = ringkasKehadiran({ ...NOL, pertemuan: [
    p({ pertemuan_id: 9, nomor: 6, tanggal: '2026-09-07', buatan_guru: true }),
    p({ pertemuan_id: 3, nomor: 3, tanggal: '2026-08-18', tanggal_baru: '2026-08-17' }),
    p({ pertemuan_id: null, nomor: null, tanggal: '2026-09-07', jam_mulai: '07:00', jam_selesai: '07:40' }),
    p({ pertemuan_id: 8, nomor: 5, tanggal: '2026-08-17', buatan_guru: true }),
  ] });
  assert.deepEqual(r.bentrok.map((b) => b.teks), [
    'Senin, 17 Agustus 2026: P3 dari Abseninaja (tanggal sekarang Selasa, 18 Agustus 2026); P5 buatan guru',
    'Senin, 7 September 2026: pertemuan baru dari Abseninaja, 07.00 sampai 07.40; P6 buatan guru',
  ]);
});

test('daftar pertemuan tidak pernah dipotong', () => {
  const pertemuan = Array.from({ length: 900 }, (_x, i) => {
    const tanggal = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    return [
      { pertemuan_id: null, nomor: null, tanggal, tanggal_baru: null, buatan_guru: false, bentrok_tanggal: true },
      { pertemuan_id: i + 1, nomor: i + 1, tanggal, tanggal_baru: null, buatan_guru: true, bentrok_tanggal: true },
      { pertemuan_id: 5000 + i, nomor: 5000 + i, tanggal, tanggal_baru: tanggal, buatan_guru: false, bentrok_tanggal: false },
    ];
  }).flat();
  const r = ringkasKehadiran({ ...NOL, pertemuan });
  assert.deepEqual([r.pertemuanDibuat.length, r.bentrok.length, r.tanggalDipulihkan.length], [900, 900, 900]);
  assert.equal(new Set(r.bentrok.map((b) => b.kunci)).size, 900);
});

test('isian tersimpan milik murid yang keluar ditandai tidak ikut rekap; yang diganti atau dihapus tidak', () => {
  const r = ringkasKehadiran(KONTRAK, { keluar: new Set([502, 501]) });
  const k = kelompok(r);
  const tanda = /; murid keluar, tidak ikut rekap dan evaluasi$/;
  assert.match(k.tetap.baris[0].teks, /^Titipan Contoh · P2.*Alpa disimpan \(murid buatan guru\); murid keluar, tidak ikut rekap dan evaluasi$/);
  assert.match(k.tetap.baris[1].teks, /^Budi Contoh.*; murid keluar, tidak ikut rekap dan evaluasi$/);
  assert.match(k.tertunda.baris[1].teks, tanda);
  assert.doesNotMatch(k.tertunda.baris[0].teks, tanda);
  for (const baris of [...k.ditimpa.baris, ...k.disamakan.baris, ...k.dihapus.baris]) assert.doesNotMatch(baris.teks, tanda);
  assert.match(r.muridKeluar, /^3 isian milik murid yang keluar tetap disimpan, tetapi murid itu tidak ikut rekap dan evaluasi\./);
});

test('murid buatan guru selalu terhitung keluar, juga tanpa daftar murid; tanpa murid keluar tidak ada keterangan', () => {
  assert.match(ringkasKehadiran(KONTRAK).muridKeluar, /^1 isian milik murid yang keluar/);
  assert.equal(ringkasKehadiran(CONTOH_KEHADIRAN).muridKeluar, null);
});

test('contoh kontrak lengkap, jadi tidak ditahan', () => {
  assert.equal(ringkasKehadiran(KONTRAK).tertahan, null);
  assert.equal(ringkasKehadiran(NOL).tertahan, null);
});

for (const kunci of ['ditimpa', 'disamakan', 'dihapus', 'dipertahankan', 'tanggal_dipulihkan', 'pertemuan_dibuat', 'pertemuan_bentrok']) {
  test(`daftar yang kurang dari jumlah.${kunci} menahan persetujuan`, () => {
    const r = ringkasKehadiran({ ...KONTRAK, jumlah: { ...KONTRAK.jumlah, [kunci]: KONTRAK.jumlah[kunci] + 1 } });
    assert.match(r.tertahan, /tidak lengkap/);
  });
}

test('kelompok yang kurang menahan persetujuan walau jumlah seluruh barisnya cukup', () => {
  for (const [kurang, lebih] of [['disamakan', 'dipertahankan'], ['dipertahankan', 'disamakan']]) {
    const jumlah = { ...KONTRAK.jumlah, [kurang]: KONTRAK.jumlah[kurang] + 1, [lebih]: KONTRAK.jumlah[lebih] - 1 };
    assert.match(ringkasKehadiran({ ...KONTRAK, jumlah }).tertahan, /tidak lengkap/, kurang);
  }
});

test('bentrok dihitung dari pertemuan buatan guru, dan daftar pertemuan yang tidak ada menahan persetujuan', () => {
  const tanpaBuatanGuru = KONTRAK.pertemuan.map((p) => (p.buatan_guru ? { ...p, bentrok_tanggal: false } : p));
  assert.match(ringkasKehadiran({ ...KONTRAK, pertemuan: tanpaBuatanGuru }).tertahan, /tidak lengkap/);
  assert.match(ringkasKehadiran({ ...NOL, jumlah: { ...NOL.jumlah, pertemuan_dibuat: 1 }, pertemuan: undefined }).tertahan, /tidak lengkap/);
});

test('isian yang disimpan: dapat dihapus sesudah tersambung, tidak dapat diubah, tanpa janji hapus otomatis', () => {
  const { tetap, tertunda } = kelompok(ringkasKehadiran(KONTRAK));
  for (const k of [tetap, tertunda]) {
    assert.match(k.keterangan, /tidak dapat diubah, tetapi dapat dihapus per sel di tab Kehadiran/);
    assert.doesNotMatch(k.keterangan, /tidak dapat diubah atau dihapus|otomatis/);
  }
  assert.match(tetap.keterangan, /pertemuan buatan guru.*ikut terhapus bila pertemuannya dihapus/);
});

test('tanggal dipulihkan pada blok tanpa absensi: tanpa jam dan tanpa baris yang merujuknya tetap tampil dan lengkap', () => {
  const r = ringkasKehadiran({
    ...NOL,
    jumlah: { ...NOL.jumlah, tanggal_dipulihkan: 1 },
    pertemuan: [{
      pertemuan_id: 79, nomor: 3, tanggal: '2026-08-18', tanggal_baru: '2026-08-17', jam_mulai: null, jam_selesai: null,
      buatan_guru: false, bentrok_tanggal: false,
    }],
  });
  assert.deepEqual(r.tanggalDipulihkan.map((b) => b.teks), ['P3: Selasa, 18 Agustus 2026 kembali menjadi Senin, 17 Agustus 2026']);
  assert.equal(r.tertahan, null);
  assert.equal(r.kosong, false);
});

test('server tanpa `jumlah` tidak punya daftar hitungan', () => {
  assert.equal(ringkasKehadiran({ diubah: 0, diisi: 3 }).hitungan, null);
});

test('kalimat persetujuan menyebut yang diganti dan yang masih dapat berubah', () => {
  const r = ringkasKehadiran(CONTOH_KEHADIRAN);
  assert.equal(
    labelPersetujuan(r),
    'Saya sudah membaca perbedaan di atas dan setuju kelas ini mengikuti Abseninaja. Isian kehadiran guru yang diganti: 1, tidak dapat '
      + 'dikembalikan. Disimpan tetapi dapat diganti kelak tanpa persetujuan lagi: 1.',
  );
});

test('tanpa penggantian kalimat persetujuan menyebut nol; isian yang belum dikenal ikut disebut', () => {
  assert.equal(
    labelPersetujuan(ringkasKehadiran({ diubah: 0, diisi: 3 })),
    'Saya sudah membaca perbedaan di atas dan setuju kelas ini mengikuti Abseninaja. Isian kehadiran guru yang diganti: 0.',
  );
  const r = ringkasKehadiran({
    ...CONTOH_KEHADIRAN,
    jumlah: { ...CONTOH_KEHADIRAN.jumlah, ditimpa: 0, disamakan: 0, dipertahankan: 0 },
    isian_guru: [{ murid: 0, pertemuan: 1, jenis: 'jenis_baru', lad: 'H', absenin: 'S', alasan: null, dapat_diganti_kelak: false }],
  });
  assert.match(labelPersetujuan(r), /yang diganti: 0\. Isian guru lain yang akan berubah saat disetujui: 1\.$/);
});

test('persetujuan yang ditahan tidak menyebut angka dari daftar yang tidak lengkap', () => {
  assert.equal(
    labelPersetujuan(ringkasKehadiran({ diubah: 4, diisi: 12 })),
    'Saya sudah membaca perbedaan di atas dan setuju kelas ini mengikuti Abseninaja.',
  );
});

test('baris yang diganti kurang dari hitungannya menahan persetujuan walau jumlah barisnya cukup', () => {
  const r = ringkasKehadiran({
    ...CONTOH_KEHADIRAN, jumlah: { ...CONTOH_KEHADIRAN.jumlah, ditimpa: 2, disamakan: 0, dipertahankan: 2 },
  });
  assert.match(r.tertahan, /tidak lengkap/);
});

test('tanggal yang dipulihkan ditampilkan semuanya', () => {
  const pertemuan = CONTOH_KEHADIRAN.pertemuan.map((p, i) => (i === 1 ? { ...p, tanggal: '2026-08-11', tanggal_baru: '2026-08-10' } : p));
  const r = ringkasKehadiran({
    ...CONTOH_KEHADIRAN, pertemuan, jumlah: { ...CONTOH_KEHADIRAN.jumlah, tanggal_dipulihkan: 1 },
  });
  assert.deepEqual(r.tanggalDipulihkan.map((b) => b.teks), ['P2: Selasa, 11 Agustus 2026 kembali menjadi Senin, 10 Agustus 2026']);
});

test('tanpa beda angka tetapi ada isian guru tetap ditampilkan', () => {
  const r = ringkasKehadiran({
    ...CONTOH_KEHADIRAN,
    diubah: 0,
    diisi: 0,
    jumlah: {
      ditimpa: 0, disamakan: 0, dipertahankan: 1, ditambah: 0, salinan_diubah: 0, salinan_dihapus: 0, tanggal_dipulihkan: 0,
    },
    isian_guru: [CONTOH_KEHADIRAN.isian_guru[2]],
    perubahan: [],
  });
  assert.equal(r.kosong, false);
  assert.deepEqual(r.kelompok.map((k) => k.kunci), ['tertunda']);
  assert.equal(r.lain, null);
});

const isian = (ubah) => ({
  murid: 0, pertemuan: 0, jenis: 'dipertahankan', lad: 'H', absenin: null, alasan: null, dapat_diganti_kelak: false, ...ubah,
});

test('jenis yang belum dikenal: "akan berubah saat disetujui", tidak pernah terhitung tidak diganti', () => {
  const r = ringkasKehadiran({
    ...CONTOH_KEHADIRAN,
    jumlah: { ditimpa: 0, disamakan: 0, dihapus: 0, dipertahankan: 0 },
    isian_guru: [isian({ jenis: 'jenis_baru', absenin: 'S' }), isian({ jenis: 'constructor' }), isian({ jenis: undefined })],
  });
  assert.deepEqual(r.kelompok.map((k) => [k.kunci, k.judul, k.baris.length]), [['lainnya', 'Akan berubah saat disetujui', 3]]);
  assert.match(r.kelompok[0].baris[0].teks, /: Hadir akan berubah saat disetujui \(menurut Abseninaja Sakit\)$/);
  assert.match(r.kelompok[0].baris[1].teks, /: Hadir akan berubah saat disetujui$/);
  assert.match(labelPersetujuan(r), /yang diganti: 0\. Isian guru lain yang akan berubah saat disetujui: 3\.$/);
  assert.equal(r.tertahan, null);
});

test('alasan yang belum dikenal memakai kalimat umum menurut dapat_diganti_kelak', () => {
  const r = ringkasKehadiran({
    ...CONTOH_KEHADIRAN,
    jumlah: { dipertahankan: 3 },
    isian_guru: [
      isian({ alasan: 'ALASAN_BARU', dapat_diganti_kelak: true }),
      isian({ alasan: 'ALASAN_BARU' }),
      isian({ alasan: 'toString' }),
    ],
  });
  const k = kelompok(r);
  assert.match(k.tertunda.baris[0].teks, /: Hadir disimpan \(sekarang disimpan, dapat diganti kelak\)$/);
  assert.match(k.tetap.baris[0].teks, /: Hadir disimpan \(tidak diganti\)$/);
  assert.match(k.tetap.baris[1].teks, /: Hadir disimpan \(tidak diganti\)$/);
});

test('kunci jumlah yang belum dikenal diabaikan; jenis perubahan baru dan baris rusak tidak menggagalkan tampilan', () => {
  const kontrak = ringkasKehadiran(KONTRAK);
  const tambah = ringkasKehadiran({ ...KONTRAK, jumlah: { ...KONTRAK.jumlah, kunci_baru: 9 } });
  assert.deepEqual(tambah.hitungan, kontrak.hitungan);
  assert.equal(tambah.lain.terpotong, kontrak.lain.terpotong);
  assert.equal(tambah.tertahan, null);
  const rusak = ringkasKehadiran({
    ...KONTRAK,
    isian_guru: [null, ...KONTRAK.isian_guru],
    perubahan: [null, { murid: 0, pertemuan: 0, jenis: 'perubahan_baru', lad: 'H', absenin: 'A' }],
    pertemuan: [...KONTRAK.pertemuan, null],
  });
  assert.match(rusak.lain.baris[0].teks, /: akan berubah saat disetujui$/);
  assert.equal(rusak.lain.baris.length, 1);
  assert.match(rusak.tertahan, /tidak lengkap/, 'baris yang tidak terbaca tidak boleh diam-diam hilang');
});

test('rincian yang tidak lengkap menahan persetujuan: tidak ada isian guru yang diganti tanpa tampil', () => {
  const kurang = ringkasKehadiran({ ...CONTOH_KEHADIRAN, isian_guru: CONTOH_KEHADIRAN.isian_guru.slice(1) });
  assert.match(kurang.tertahan, /tidak lengkap/);
  const rujukan = ringkasKehadiran({
    ...CONTOH_KEHADIRAN, isian_guru: [...CONTOH_KEHADIRAN.isian_guru.slice(1), { ...CONTOH_KEHADIRAN.isian_guru[0], murid: 9 }],
  });
  assert.match(rujukan.tertahan, /tidak lengkap/);
  const lama = ringkasKehadiran({ diubah: 4, diisi: 12 });
  assert.match(lama.tertahan, /belum mengirim rincian/);
  assert.equal(lama.ringkasAngka, '12 isian kehadiran ditambahkan dari Abseninaja dan 4 diganti.');
});

test('server tanpa rincian dan tanpa penggantian tidak ditahan', () => {
  const nol = ringkasKehadiran({ diubah: 0, diisi: 0 });
  assert.equal(nol.kosong, true);
  assert.equal(nol.tertahan, null);
  assert.equal(ringkasKehadiran(undefined).kosong, true);
  const tambah = ringkasKehadiran({ diubah: 0, diisi: 3 });
  assert.equal(tambah.tertahan, null);
  assert.equal(tambah.ringkasAngka, '3 isian kehadiran ditambahkan dari Abseninaja.');
});

test('baris perubahan ber-jenis baru tetap tampil walau ketiga hitungan lama nol', () => {
  const baru = {
    ...CONTOH_KEHADIRAN,
    jumlah: { ...CONTOH_KEHADIRAN.jumlah, ditambah: 0, salinan_diubah: 0, salinan_dihapus: 0, jenis_baru: 2 },
    perubahan: [
      { murid: 0, pertemuan: 0, jenis: 'jenis_baru', lad: 'H', absenin: 'A' },
      { murid: 1, pertemuan: 1, jenis: 'jenis_lain_lagi', lad: null, absenin: null },
    ],
  };
  const r = ringkasKehadiran(baru);
  assert.ok(r.lain, 'kelompok lainnya ada');
  assert.equal(r.kosong, false);
  assert.equal(r.lain.baris.length, 2);
  assert.match(r.lain.baris[0].teks, /akan berubah saat disetujui/);
  assert.match(r.lain.ringkasan, /akan berubah saat disetujui/);
  assert.equal(r.lain.dikosongkan, null);
  assert.equal(r.lain.terpotong, null);
  // Tanpa baris, hitungan nol tetap tidak menampilkan kelompok lainnya.
  const tanpa = ringkasKehadiran({ ...baru, perubahan: [] });
  assert.equal(tanpa.lain, null);
});

test('lebih banyak baris perubahan baru daripada yang ditampilkan disebut terpotong', () => {
  const banyak = Array.from({ length: 250 }, () => ({ murid: 0, pertemuan: 0, jenis: 'jenis_baru', lad: null, absenin: null }));
  const r = ringkasKehadiran({
    ...CONTOH_KEHADIRAN,
    jumlah: { ...CONTOH_KEHADIRAN.jumlah, ditambah: 0, salinan_diubah: 0, salinan_dihapus: 0 },
    perubahan: banyak,
  });
  assert.equal(r.lain.baris.length, 200);
  assert.match(r.lain.terpotong, /Menampilkan 200 dari 250 perubahan/);
});
