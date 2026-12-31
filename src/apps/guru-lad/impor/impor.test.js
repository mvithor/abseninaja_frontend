import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAKS_BERKAS, MAKS_BYTE, MAKS_TOTAL_BYTE, tahunAjaranSekarang, periksaPilihan, butirBaru, susunMeta,
  tandaPermintaan, statusBerkas, isiDariLaporan, barisGalat, ringkasHasilSimpan,
  validasiDaftarBlankoImpor, analisisGalatImporBlanko,
} from './impor.js';

const berkas = (name, size = 1000, lastModified = 1) => ({ name, size, lastModified });

test('tahunAjaranSekarang: Juli ke atas tahun ajaran baru, sebelum Juli masih tahun ajaran lama', () => {
  assert.equal(tahunAjaranSekarang(new Date(2026, 9, 27)), '2026/2027');
  assert.equal(tahunAjaranSekarang(new Date(2026, 6, 1)), '2026/2027');
  assert.equal(tahunAjaranSekarang(new Date(2026, 5, 30)), '2025/2026');
  assert.equal(tahunAjaranSekarang(new Date(2027, 0, 5)), '2026/2027');
});

test('periksaPilihan: hanya .xlsx, tidak kosong, tidak lebih dari 2 MB, tanpa duplikat, paling banyak 10', () => {
  const { diterima, ditolak } = periksaPilihan([
    berkas('a.xlsx'), berkas('B.XLSX', 5), berkas('c.xls'), berkas('d.csv'), berkas('kosong.xlsx', 0),
    berkas('besar.xlsx', MAKS_BYTE + 1), berkas('a.xlsx'), berkas('pas.xlsx', MAKS_BYTE),
  ]);
  assert.deepEqual(diterima.map((f) => f.name), ['a.xlsx', 'B.XLSX', 'pas.xlsx']);
  assert.deepEqual(ditolak.map((x) => x.nama), ['c.xls', 'd.csv', 'kosong.xlsx', 'besar.xlsx', 'a.xlsx']);
  assert.match(ditolak[0].alasan, /\.xlsx/);
  assert.equal(ditolak[4].alasan, 'sudah dipilih');
});

test('periksaPilihan: berkas yang sudah dipilih sebelumnya ikut dihitung terhadap batas dan duplikat', () => {
  const ada = Array.from({ length: MAKS_BERKAS - 1 }, (_, i) => berkas(`x${i}.xlsx`));
  const r = periksaPilihan([berkas('x0.xlsx'), berkas('baru.xlsx'), berkas('lagi.xlsx')], ada);
  assert.deepEqual(r.diterima.map((f) => f.name), ['baru.xlsx']);
  assert.equal(r.ditolak.find((x) => x.nama === 'x0.xlsx').alasan, 'sudah dipilih');
  assert.match(r.ditolak.find((x) => x.nama === 'lagi.xlsx').alasan, /paling banyak 10/);
});

test('susunMeta: yang kosong tidak dikirim; mapel berkas menang atas mapel bersama; jenis kosong tetap dikirim sebagai ""', () => {
  const a = butirBaru(berkas('a.xlsx'), 1);
  const b = { ...butirBaru(berkas('b.xlsx'), 2), nama_kelas: ' VIII B ', mapel: 'IPA', jenis: ['INDIVIDU', '', 'KELOMPOK'] };
  const meta = susunMeta([a, b], { semester: 'Ganjil', tahun_ajaran: '2026/2027', mapel: 'Bahasa Arab' });
  assert.deepEqual(meta[0], { semester: 'Ganjil', tahun_ajaran: '2026/2027', mapel: 'Bahasa Arab' });
  assert.deepEqual(meta[1], {
    semester: 'Ganjil', tahun_ajaran: '2026/2027', mapel: 'IPA', nama_kelas: 'VIII B', jenis_proyek: ['INDIVIDU', '', 'KELOMPOK'],
  });
  assert.deepEqual(susunMeta([a], { semester: '', tahun_ajaran: ' ', mapel: '' }), [{}], 'tidak ada tebakan bawaan');
});

test('tandaPermintaan: berubah bila isian atau berkas berubah, sama bila tidak', () => {
  const bersama = { semester: 'Ganjil', tahun_ajaran: '2026/2027', mapel: '' };
  const a = butirBaru(berkas('a.xlsx'), 1);
  const t1 = tandaPermintaan([a], bersama);
  assert.equal(tandaPermintaan([{ ...a }], { ...bersama }), t1);
  assert.notEqual(tandaPermintaan([a], { ...bersama, semester: 'Genap' }), t1);
  assert.notEqual(tandaPermintaan([{ ...a, jenis: ['INDIVIDU'] }], bersama), t1);
  assert.notEqual(tandaPermintaan([{ ...a, file: berkas('a.xlsx', 2000) }], bersama), t1);
});

test('statusBerkas: bentrok > galat > keputusan > siap', () => {
  const dasar = { galat: [], jumlah_galat: 0, perlu_keputusan: [], bentrok: false };
  assert.equal(statusBerkas(dasar), 'siap');
  assert.equal(statusBerkas({ ...dasar, perlu_keputusan: [{ kolom: 'semester' }] }), 'keputusan');
  assert.equal(statusBerkas({ ...dasar, jumlah_galat: 3, perlu_keputusan: [{ kolom: 'semester' }] }), 'galat');
  assert.equal(statusBerkas({ ...dasar, galat: [{ pesan: 'x' }], jumlah_galat: 1, bentrok: true }), 'bentrok');
});

test('isiDariLaporan: nama kelas terbaca jadi isian awal, jenis proyek disiapkan; ubahan guru tidak ditimpa', () => {
  const laporan = [{
    kelas: { nama_kelas: 'VII. A' },
    struktur: { proyek: [{ nama: 'LM1', jenis: null }, { nama: 'LM2', jenis: null }] },
  }];
  const [hasil] = isiDariLaporan([butirBaru(berkas('a.xlsx'), 1)], laporan);
  assert.equal(hasil.nama_kelas, 'VII. A');
  assert.deepEqual(hasil.jenis, ['', '']);
  const ubahan = { ...hasil, nama_kelas: '7A', jenis: ['KELOMPOK', ''] };
  const [lagi] = isiDariLaporan([ubahan], laporan);
  assert.equal(lagi.nama_kelas, '7A');
  assert.deepEqual(lagi.jenis, ['KELOMPOK', '']);
  assert.deepEqual(isiDariLaporan([ubahan], []), [ubahan], 'tanpa laporan tidak berubah');
});

test('barisGalat dan ringkasHasilSimpan', () => {
  assert.equal(barisGalat({ sel: 'D12', pesan: 'bukan bilangan' }), 'D12: bukan bilangan');
  assert.equal(barisGalat({ sel: null, pesan: 'Kelas sudah ada' }), 'Kelas sudah ada');
  assert.equal(
    ringkasHasilSimpan({ kelas: [{ jumlah_siswa: 42, jumlah_nilai: 7 }, { jumlah_siswa: 30, jumlah_nilai: 0 }] }),
    '2 kelas dibuat: 72 murid dan 7 nilai tersimpan.',
  );
  assert.equal(ringkasHasilSimpan({ kelas: [] }), '');
});

test('periksaPilihan: menerima .xlsx dengan beragam MIME peramban (Windows/WPS/zip) dan tetap menolak ekstensi bukan .xlsx', () => {
  const { diterima, ditolak } = periksaPilihan([
    { name: 'win.xlsx', type: 'application/vnd.ms-excel', size: 1024, lastModified: 1 },
    { name: 'wps.xlsx', type: 'application/wps-office.xlsx', size: 1024, lastModified: 2 },
    { name: 'zip.xlsx', type: 'application/zip', size: 1024, lastModified: 3 },
    {
      name: 'palsu.xls',
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      size: 1024,
      lastModified: 4,
    },
    {
      name: 'palsu.xlsx.exe',
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      size: 1024,
      lastModified: 5,
    },
  ]);

  assert.deepEqual(diterima.map((f) => f.name), ['win.xlsx', 'wps.xlsx', 'zip.xlsx']);
  assert.deepEqual(ditolak.map((x) => x.nama), ['palsu.xls', 'palsu.xlsx.exe']);
});

test('validasiDaftarBlankoImpor: menegakkan ekstensi .xlsx, ukuran 2 MiB per berkas, total 20 MiB, dan maks 10 berkas tanpa menolak MIME', () => {
  assert.equal(MAKS_TOTAL_BYTE, 20 * 1024 * 1024);
  assert.equal(validasiDaftarBlankoImpor([berkas('a.xlsx', MAKS_BYTE)]).valid, true);
  assert.equal(
    validasiDaftarBlankoImpor([
      { name: 'win.xlsx', type: 'application/vnd.ms-excel', size: 1000 },
      { name: 'wps.xlsx', type: 'application/wps-office.xlsx', size: 1000 },
      { name: 'zip.xlsx', type: 'application/zip', size: 1000 },
    ]).valid,
    true
  );
  assert.equal(validasiDaftarBlankoImpor([berkas('a.xlsx', MAKS_BYTE + 1)]).valid, false);
  assert.equal(validasiDaftarBlankoImpor([berkas('a.xls', 1000)]).valid, false);
  assert.equal(
    validasiDaftarBlankoImpor([
      {
        name: 'bukan-xlsx.csv',
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        size: 1000,
      },
    ]).valid,
    false
  );
  const sebelas = Array.from({ length: 11 }, (_, i) => berkas(`b${i}.xlsx`, 1000));
  assert.equal(validasiDaftarBlankoImpor(sebelas).valid, false);
});

test('analisisGalatImporBlanko: menjaga rincian galat LAD, hasilTidakPasti simpan, pratinjau boleh langsung diulang (L4), pesan 413 server, dan tanpa kata Anda', () => {
  const tidakPastiSimpan = analisisGalatImporBlanko(new Error('Network Error'), { adalahSimpan: true });
  assert.equal(tidakPastiSimpan.hasilTidakPasti, true);
  assert.match(tidakPastiSimpan.pesan, /daftar kelas/i);
  assert.doesNotMatch(tidakPastiSimpan.pesan, /\bAnda\b/i);
  assert.doesNotMatch(tidakPastiSimpan.pesan, /\bsiswa\b/i);

  const gagalPratinjau = analisisGalatImporBlanko(new Error('Network Error'), { adalahSimpan: false });
  assert.equal(gagalPratinjau.hasilTidakPasti, false);
  assert.equal(gagalPratinjau.dapatDiulangManual, true);
  assert.doesNotMatch(gagalPratinjau.pesan, /\bAnda\b/i);
  assert.doesNotMatch(gagalPratinjau.pesan, /\bsiswa\b/i);

  const err413 = { response: { status: 413, data: { msg: 'Berkas terlalu besar (paling banyak 2 MB per berkas)' } } };
  assert.equal(analisisGalatImporBlanko(err413).pesan, 'Berkas terlalu besar (paling banyak 2 MB per berkas)');

  const err422 = {
    response: {
      status: 422,
      data: { msg: 'Data tidak sah', galat: [{ kolom: 'siswa[0].nis', pesan: 'duplikat' }] },
    },
  };
  assert.match(analisisGalatImporBlanko(err422).pesan, /Baris 1, NISN: duplikat/);
});

test('analisisGalatImporBlanko: pratinjau yang dijawab 503 meneruskan pesan server tanpa klaim hasil belum pasti', () => {
  const err = Object.assign(new Error('503'), {
    response: { status: 503, data: { msg: 'Layanan autentikasi sedang bermasalah. Coba lagi.' }, headers: {} },
  });
  const pratinjau = analisisGalatImporBlanko(err, { adalahSimpan: false });
  assert.equal(pratinjau.hasilTidakPasti, false);
  assert.equal(pratinjau.pesan, 'Layanan autentikasi sedang bermasalah. Coba lagi. Tidak ada data yang disimpan; coba periksa ulang.');
  assert.equal(analisisGalatImporBlanko(err, { adalahSimpan: true }).hasilTidakPasti, true);
});
