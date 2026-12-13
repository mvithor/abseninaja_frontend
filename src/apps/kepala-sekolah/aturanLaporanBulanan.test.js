import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BULAN_LAMPAU_MAKS, LAMPIRAN, PESAN_PERINGATAN_UMUM, PESAN_TANPA_SEMESTER, bulanBawaan, geserBulanTeks,
  labelBulanPanjang, namaBerkasLaporan, paramLampiran, peringatanBulan, pilihanBulan, statusBulan, susunAngkaUtama,
  susunRingkasan,
} from './aturanLaporanBulanan.js';
import { hariIniDiZona } from '../agenda-akademik/aturanAgenda.js';

const jawaban = (ubah = {}) => ({
  meta: { bulan: '2026-11', semester: { id: 's1' }, peringatan: [] },
  hari: { hariWajib: 20, hariSekolahKalender: 24 },
  gerbang: { populasi: 40, kesempatan: 800, hadir: 600, persen: 75, alternatifSemuaHariWajib: null },
  mapel: { guruTerjadwal: 12, guruTerjadwalMengisi: 9, slotTerjadwal: 1200, slotTerisi: 300, persen: 25 },
  temuan: [{ kode: 'MAPEL_PENOPANG', kalimat: 'Guru Uji Satu menopang 30%.' }, { kode: 'X', kalimat: 'y' }],
  pertanyaan: [{ no: 1 }],
  ...ubah,
});

describe('pilihan bulan', () => {
  it('bawaan adalah bulan lalu, termasuk lintas tahun', () => {
    assert.equal(bulanBawaan('2026-12-13'), '2026-11');
    assert.equal(bulanBawaan('2027-01-01'), '2026-12');
    assert.equal(geserBulanTeks('2026-01', -13), '2024-12');
    assert.equal(geserBulanTeks('2026-12', 1), '2027-01');
  });

  it('bulan bawaan mengikuti zona sekolah, bukan jam server: pergantian bulan berbeda di WIB, WITA, dan WIT', () => {
    // 30 November 2026 16.30 UTC: masih November di WIB (23.30), sudah Desember di WITA (00.30) dan WIT (01.30).
    const saat = new Date('2026-11-30T16:30:00.000Z');
    assert.equal(bulanBawaan(hariIniDiZona('Asia/Jakarta', saat)), '2026-10');
    assert.equal(bulanBawaan(hariIniDiZona('Asia/Makassar', saat)), '2026-11');
    assert.equal(bulanBawaan(hariIniDiZona('Asia/Jayapura', saat)), '2026-11');
  });

  it('daftar: bulan depan, bulan berjalan, lalu 24 bulan lampau berurutan tanpa kembar', () => {
    const pilihan = pilihanBulan('2026-12-13');
    assert.equal(pilihan.length, BULAN_LAMPAU_MAKS + 2);
    assert.deepEqual(pilihan.slice(0, 3), [
      { nilai: '2027-01', label: 'Januari 2027' },
      { nilai: '2026-12', label: 'Desember 2026' },
      { nilai: '2026-11', label: 'November 2026' },
    ]);
    assert.equal(pilihan.at(-1).nilai, '2024-12');
    assert.equal(new Set(pilihan.map((p) => p.nilai)).size, pilihan.length);
  });

  it('peringatan "data belum lengkap" hanya untuk bulan berjalan dan bulan depan', () => {
    const hariIni = '2026-12-13';
    assert.equal(statusBulan('2026-11', hariIni), 'lampau');
    assert.equal(statusBulan('2026-12', hariIni), 'berjalan');
    assert.equal(statusBulan('2027-01', hariIni), 'depan');
    assert.equal(peringatanBulan('2026-11', hariIni), null);
    assert.match(peringatanBulan('2026-12', hariIni), /^Data belum lengkap: Desember 2026 masih berjalan/);
    assert.match(peringatanBulan('2027-01', hariIni), /^Data belum lengkap: Januari 2027 belum berjalan/);
    assert.equal(labelBulanPanjang('2026-02'), 'Februari 2026');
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

describe('ringkasan layar', () => {
  it('hanya angka dan hitungan; tidak satu pun nama dari jawaban server ikut', () => {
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
      persen: 75, hadir: 600, kesempatan: 800, murid: 40, hariWajib: 20, hariSekolah: 24,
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

  it('angka utama ditulis dengan pemisah Indonesia; persen kosong tidak ditulis nol', () => {
    const baris = susunAngkaUtama(susunRingkasan(jawaban({ gerbang: { ...jawaban().gerbang, persen: 73.83, hadir: 14795 } })));
    assert.equal(baris[0].nilai, '73,83 persen');
    assert.equal(baris[0].bantu, '14.795 hadir dari 800 kesempatan, 40 murid');
    assert.equal(baris[2].nilai, '9 dari 12');
    assert.equal(baris[3].bantu, '300 dari 1.200 jam pelajaran terjadwal');
    assert.deepEqual(baris.slice(4).map((b) => b.nilai), ['2', '1']);
    const tanpaPindai = susunAngkaUtama(susunRingkasan(jawaban({ gerbang: { ...jawaban().gerbang, persen: null } })));
    assert.equal(tanpaPindai[0].nilai, '-');
    assert.equal(tanpaPindai[0].bantu, 'Belum ada pemindaian di gerbang.');
  });
});
