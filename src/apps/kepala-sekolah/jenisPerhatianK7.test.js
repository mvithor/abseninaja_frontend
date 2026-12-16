// K7 butir A: daftar Murid Perlu Perhatian punya LIMA jenis (beruntun, tinggi, terlambat, tugas, nilai). Teks deskripsi diambil
// dari meta.ambang server, bukan angka tetap di kode. Tidak ada rute gabungan, jadi tidak ada tab "Semua indikator".
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  JENIS_PERHATIAN, indikatorPerhatian, jenisPerhatianAman, keteranganJumlah, paramPerhatian, susunDaftarPerhatian, uraianPerhatian,
} from './aturanKepalaSekolah.js';
import { susunHitungan } from './ringkasan/aturanK1.js';

const AMBANG = {
  tugas_tidak_dikumpulkan_min: 4,
  nilai_di_bawah_kktp_mapel_min: 3,
  tanpa_keterangan_beruntun_min: 3,
  tanpa_keterangan_jendela_hari_sekolah: 7,
  tanpa_keterangan_persen_min: 25,
  terlambat_min: 5,
};

describe('jenis daftar perlu perhatian', () => {
  it('lima jenis berurutan, dua terakhir Tugas tidak dikumpulkan dan Nilai di bawah KKTP', () => {
    assert.deepEqual(JENIS_PERHATIAN.map((j) => j.nilai), ['beruntun', 'tinggi', 'terlambat', 'tugas', 'nilai']);
    assert.deepEqual(JENIS_PERHATIAN.slice(3).map((j) => j.label), ['Tugas tidak dikumpulkan', 'Nilai di bawah KKTP']);
  });

  it('tidak ada jenis "semua" (tidak ada rute gabungan di backend)', () => {
    assert.equal(JENIS_PERHATIAN.some((j) => j.nilai === 'semua'), false);
    assert.equal(jenisPerhatianAman('semua'), 'beruntun');
  });

  it('parameter daftar meneruskan tugas dan nilai; jenis asing kembali ke beruntun', () => {
    assert.equal(paramPerhatian({ jenis: 'tugas' }).jenis, 'tugas');
    assert.equal(paramPerhatian({ jenis: 'nilai', halaman: 2 }).jenis, 'nilai');
    assert.equal(paramPerhatian({ jenis: 'peringkat' }).jenis, 'beruntun');
  });

  it('ringkasan membawa lima kunci per_jenis apa adanya', () => {
    const h = susunHitungan({ total_murid: 9, per_jenis: { beruntun: 1, tinggi: 2, terlambat: 0, tugas: 5, nilai: 4 } });
    assert.deepEqual(h.perJenis, { beruntun: 1, tinggi: 2, terlambat: 0, tugas: 5, nilai: 4 });
  });
});

describe('uraian jenis dari meta.ambang', () => {
  it('tugas dan nilai memakai angka dari server', () => {
    assert.match(uraianPerhatian('tugas', undefined, AMBANG), /^4 tugas atau lebih tidak dikumpulkan dari tugas yang jatuh tempo dalam periode\.$/);
    assert.match(uraianPerhatian('nilai', undefined, AMBANG), /^Nilai di bawah KKTP pada 3 mata pelajaran atau lebih/);
  });

  it('tiga jenis lama juga mengikuti ambang sekolah', () => {
    assert.match(uraianPerhatian('beruntun', 5, AMBANG), /3 kali atau lebih dalam 7 hari sekolah/);
    assert.match(uraianPerhatian('tinggi', undefined, AMBANG), /25 persen atau lebih/);
    assert.match(uraianPerhatian('terlambat', undefined, AMBANG), /5 kali atau lebih/);
  });

  it('tanpa ambang: jenis lama memakai teks lama, jenis baru tanpa angka karangan', () => {
    assert.match(uraianPerhatian('beruntun', 6), /2 kali atau lebih dalam 6 hari sekolah/);
    assert.match(uraianPerhatian('tinggi'), /10 persen atau lebih/);
    assert.doesNotMatch(uraianPerhatian('tugas'), /\d/);
    assert.doesNotMatch(uraianPerhatian('nilai'), /\d/);
  });

  it('ambang rusak (bukan angka positif) tidak dipakai', () => {
    assert.doesNotMatch(uraianPerhatian('tugas', undefined, { tugas_tidak_dikumpulkan_min: 'x' }), /x/);
    assert.match(uraianPerhatian('terlambat', undefined, { terlambat_min: 0 }), /3 kali atau lebih/);
  });
});

describe('baris jenis tugas dan nilai', () => {
  const data = [{
    siswa_id: 1, nama: 'Ani', kelas: 'X-A', jumlah: 3, hari_sekolah: null, bulan: null, persen_alpa: null,
    status_tindak_lanjut: 'BELUM', tindak_lanjut_pada: null,
  }];
  const baris = (jenis) => susunDaftarPerhatian({ data, meta: { jenis } }).baris[0];

  it('susunDaftarPerhatian mengenali jenis tugas dan nilai', () => {
    assert.equal(susunDaftarPerhatian({ data, meta: { jenis: 'tugas' } }).jenis, 'tugas');
    assert.equal(susunDaftarPerhatian({ data, meta: { jenis: 'nilai' } }).jenis, 'nilai');
  });

  it('keterangan jumlah menyebut tugas dan mapel, bukan "kali dalam hari sekolah"', () => {
    assert.equal(keteranganJumlah('tugas', { jumlah: 3 }), '3 tugas tidak dikumpulkan');
    assert.equal(keteranganJumlah('nilai', { jumlah: 2 }), '2 mata pelajaran di bawah KKTP');
  });

  it('sel "Tanpa keterangan" tidak memakai jumlah milik daftar tugas atau nilai', () => {
    ['tugas', 'nilai'].forEach((jenis) => {
      const [a] = indikatorPerhatian(jenis, baris(jenis));
      assert.deepEqual([a.label, a.nilai, a.satuan, a.aktif], ['Tanpa keterangan', '-', '', false]);
    });
  });
});
