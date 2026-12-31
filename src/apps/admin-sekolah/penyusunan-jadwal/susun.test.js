import test from 'node:test';
import assert from 'node:assert/strict';
import {
  barisKisi, galatJam, guruSibuk, jamLanjutan, penandaLangkah, petaJadwal, susunHari,
} from './susun.js';

const hari = susunHari(
  [
    { id: 12, hari_id: 2, jam_mulai: '07:45:00', jam_selesai: '08:30:00', kategori_waktu: 'KBM' },
    { id: 11, hari_id: 2, jam_mulai: '07:00:00', jam_selesai: '07:45:00', kategori_waktu: 'KBM' },
    { id: 1, hari_id: 1, jam_mulai: '07:00', jam_selesai: '07:45', kategori_waktu: 'Upacara' },
  ],
  [{ id: 1, nama_hari: 'Senin' }, { id: 2, nama_hari: 'Selasa' }],
);
const jadwal = [
  { kategori: 'KBM', kelas: 'VII A', hari: 'Selasa', waktu: '07:00:00 - 07:45:00', nama_guru: 'Guru Satu' },
  { kategori: 'KBM', kelas: 'VII B', hari: 'Selasa', waktu: '07:00:00 - 07:45:00', nama_guru: 'Guru Dua' },
];

test('hari dan jam berurutan, format jam diseragamkan', () => {
  assert.deepEqual(hari.map((h) => h.nama), ['Senin', 'Selasa']);
  assert.deepEqual(hari[1].jam.map((w) => w.mulai), ['07.00', '07.45']);
  assert.deepEqual(barisKisi(hari).map((b) => b.mulai), ['07.00', '07.45']);
});

test('jam yang sedang diubah tidak bertabrakan dengan dirinya, juga bila id-nya teks', () => {
  assert.equal(galatJam(hari, ['2'], '07.00', '07.45', '11'), '');
  assert.equal(galatJam(hari, ['2'], '07.00', '07.45', 11), '');
  assert.match(galatJam(hari, ['2'], '07.00', '08.00', '11'), /Bertabrakan dengan jam 07\.45 - 08\.30 hari Selasa/);
  assert.match(galatJam(hari, ['2'], '07.00', '07.45'), /Bertabrakan/);
  assert.match(galatJam(hari, ['2'], '09.00', '08.00'), /sesudah jam mulai/);
});

test('jam baru menyambung jam terakhir hari yang dipilih', () => {
  const lanjut = jamLanjutan(hari, ['2']);
  assert.deepEqual([lanjut.mulai, lanjut.selesai, lanjut.acuan.hari], ['08.30', '09.15', 'Selasa']);
  assert.equal(jamLanjutan(hari, []).acuan, null);
});

test('jadwal dicocokkan lewat kelas, hari, dan jam mulai; guru di kelas lain dianggap sibuk', () => {
  assert.equal(petaJadwal(jadwal).size, 2);
  assert.deepEqual([...guruSibuk(jadwal, 'Selasa', '07.00', 'VII A')], [['Guru Dua', 'VII B']]);
});

test('penanda langkah: angka yang belum diketahui tidak ditulis nol', () => {
  assert.deepEqual(penandaLangkah({}).map((l) => [l.angka, l.ket, l.beres]), Array(4).fill([null, null, false]));
  const langkah = penandaLangkah({
    mapel: [{ jumlah_kelas: 1 }], offering: [{ id: 'a' }, { id: 'b' }], guruMapel: [{ offering_id: 'a' }],
    hari, jadwal, kelas: [{ id: 1 }],
  });
  assert.deepEqual(langkah.map((l) => l.angka), ['1 mapel', '1 dari 2 terisi', '2 jam per minggu', '2 dari 2 jam']);
  assert.equal(langkah[1].ket, '1 belum ada guru');
});

test('data kosong tidak disebut lengkap', () => {
  const langkah = penandaLangkah({ mapel: [], offering: [], guruMapel: [], hari: [], jadwal: [], kelas: [] });
  assert.deepEqual(langkah.map((l) => l.ket), ['Belum ada mapel', 'Belum ada mapel kelas', 'Belum ada jam', 'Belum ada jam']);
  assert.ok(langkah.every((l) => !l.beres));
});
