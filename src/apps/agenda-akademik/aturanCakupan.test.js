import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  JALUR, ambilAgenda, ambilKalender, ambilSasaran, bacaGalatTulis,
} from './apiAgendaAkademik.js';
import {
  PILIHAN_MAKS, bersinggungan, bidangCakupan, buangSasaranHilang, cakupanAgenda, cakupanIsian, cariBentrok, cariKelas, cocokSaringan,
  isianCakupan, labelCakupan, nilaiTingkat, opsiSaringan, paramsSaringan, petaTingkatKelas, ringkasanPilihan,
  susunSasaran, tandaiHariKhusus, validasiCakupan,
} from './aturanCakupan.js';

const BARIS_TINGKAT = [
  { tingkat_id: 3, nama_tingkat: 'IX', urutan: null },
  { tingkat_id: 1, nama_tingkat: 'VII', urutan: null },
  { tingkat_id: 2, nama_tingkat: 'VIII', urutan: null },
];
const BARIS_KELAS = [
  { kelas_id: 31, nama_kelas: 'IX A', tingkat_id: 3 },
  { kelas_id: 22, nama_kelas: 'VIII B', tingkat_id: 2 },
  { kelas_id: 21, nama_kelas: 'VIII A', tingkat_id: 2 },
  { kelas_id: 11, nama_kelas: 'VII A', tingkat_id: 1 },
];
const sasaran = susunSasaran(BARIS_TINGKAT, BARIS_KELAS);

const agenda = (ubah = {}) => ({
  id: 'a1', judul: 'Ujian madrasah', tanggal_mulai: '2027-05-10', tanggal_selesai: '2027-05-14',
  semua_tingkat: false, tingkat_ids: [3], kelas_ids: [], tanpa_sasaran: false, ...ubah,
});
const semua = agenda({ semua_tingkat: true, tingkat_ids: [] });
const pilih = (mode, tingkat = [], kelas = []) => ({ mode, tingkat_ids: tingkat, kelas_ids: kelas });

describe('susunan sasaran', () => {
  it('mengurutkan tingkat menurut angka Romawi lalu kelas menurut nama', () => {
    assert.deepEqual(sasaran.tingkat.map((t) => t.nama), ['VII', 'VIII', 'IX']);
    assert.deepEqual(sasaran.tingkat[1].kelas.map((k) => k.nama), ['VIII A', 'VIII B']);
  });

  it('urutan yang diatur sekolah mengalahkan nama; kelas tanpa tingkat dikenal masuk Lainnya', () => {
    const s = susunSasaran(
      [{ tingkat_id: 1, nama_tingkat: 'Atas', urutan: 2 }, { tingkat_id: 2, nama_tingkat: 'Bawah', urutan: 1 }],
      [{ kelas_id: 9, nama_kelas: 'Z', tingkat_id: 99 }, { kelas_id: 8, nama_kelas: 'X 10', tingkat_id: 1 }, { kelas_id: 7, nama_kelas: 'X 2', tingkat_id: 1 }],
    );
    assert.deepEqual(s.tingkat.map((t) => t.nama), ['Bawah', 'Atas', 'Lainnya']);
    assert.deepEqual(s.tingkat[1].kelas.map((k) => k.nama), ['X 2', 'X 10']);
    assert.equal(petaTingkatKelas(s).has(9), false);
  });

  it('nilai tingkat dari angka dan Romawi', () => {
    assert.deepEqual(['VII', 'IX', 'XII', '10', 'A'].map(nilaiTingkat), [7, 9, 12, 10, null]);
  });
});

describe('isian dan badan', () => {
  it('mode mengikuti isi agenda; server lama tanpa bidang cakupan berarti semua', () => {
    assert.equal(isianCakupan(null).mode, 'semua');
    assert.equal(isianCakupan({ id: 'x' }).mode, 'semua');
    assert.equal(isianCakupan(semua).mode, 'semua');
    assert.equal(isianCakupan(agenda()).mode, 'tingkat');
    assert.equal(isianCakupan(agenda({ tingkat_ids: [], kelas_ids: [22] })).mode, 'kelas');
    assert.equal(isianCakupan(agenda({ kelas_ids: [22] })).mode, 'gabungan');
  });

  it('tambah semua sekolah tidak mengirim tingkat_ids maupun kelas_ids', () => {
    assert.deepEqual(bidangCakupan(isianCakupan(null), null, sasaran), {});
  });

  it('seluruh tingkat tercentang dikirim sebagai semua sekolah', () => {
    assert.deepEqual(bidangCakupan(pilih('tingkat', [3, 1, 2]), null, sasaran), {});
    assert.equal(cakupanIsian(pilih('gabungan', [1, 2, 3], [22]), sasaran).semua, true);
  });

  it('seluruh KELAS tercentang tetap daftar kelas', () => {
    assert.deepEqual(bidangCakupan(pilih('kelas', [], [31, 22, 21, 11]), null, sasaran), { tingkat_ids: [], kelas_ids: [11, 21, 22, 31] });
  });

  it('cakupan sempit mengirim kedua larik; mode menentukan larik mana yang dipakai', () => {
    assert.deepEqual(bidangCakupan(pilih('tingkat', [3], [22]), null, sasaran), { tingkat_ids: [3], kelas_ids: [] });
    assert.deepEqual(bidangCakupan(pilih('kelas', [3], [22]), null, sasaran), { tingkat_ids: [], kelas_ids: [22] });
    // Gabungan: kelas yang tingkatnya sudah dipilih tidak diulang.
    assert.deepEqual(bidangCakupan(pilih('gabungan', [2], [22, 31]), null, sasaran), { tingkat_ids: [2], kelas_ids: [31] });
  });

  it('ubah tanpa menyentuh cakupan tidak mengirim apa pun, juga pada agenda tanpa sasaran atau berisi seluruh tingkat', () => {
    for (const lama of [semua, agenda(), agenda({ kelas_ids: [22] }), agenda({ tingkat_ids: [], tanpa_sasaran: true }), agenda({ tingkat_ids: [1, 2, 3] })]) {
      assert.deepEqual(bidangCakupan(isianCakupan(lama), lama, sasaran), {}, JSON.stringify(lama.tingkat_ids));
      assert.equal(validasiCakupan(isianCakupan(lama), lama, sasaran), null);
    }
  });

  it('melebarkan agenda sempit menjadi semua sekolah mengirim dua larik kosong', () => {
    assert.deepEqual(bidangCakupan(pilih('semua', [3]), agenda(), sasaran), { tingkat_ids: [], kelas_ids: [] });
    assert.deepEqual(bidangCakupan(pilih('tingkat', [1, 2, 3]), agenda(), sasaran), { tingkat_ids: [], kelas_ids: [] });
  });

  it('agenda semua yang tetap semua tidak mengirim apa pun walau pilihan sempat diganti', () => {
    assert.deepEqual(bidangCakupan(pilih('semua', [3]), semua, sasaran), {});
  });

  it('daftar belum termuat tidak mengubah cakupan yang tidak disentuh', () => {
    const lama = agenda({ kelas_ids: [22] });
    assert.deepEqual(bidangCakupan(isianCakupan(lama), lama, { tingkat: [] }), {});
  });

  it('pilihan kosong dan lebih dari batas ditolak', () => {
    assert.equal(validasiCakupan(pilih('tingkat'), null, sasaran), 'Pilih minimal satu tingkat.');
    assert.equal(validasiCakupan(pilih('kelas'), agenda(), sasaran), 'Pilih minimal satu kelas.');
    assert.equal(validasiCakupan(pilih('gabungan'), null, sasaran), 'Pilih minimal satu tingkat atau kelas.');
    const banyak = Array.from({ length: PILIHAN_MAKS + 1 }, (_, i) => 1000 + i);
    assert.match(validasiCakupan(pilih('kelas', [], banyak), null, sasaran), /Paling banyak 200 kelas/);
    assert.equal(validasiCakupan(pilih('kelas', [], banyak.slice(1)), null, sasaran), null);
  });
});

describe('lencana dan ringkasan', () => {
  it('Semua, satu tingkat, beberapa tingkat, kelas, dan tanpa sasaran', () => {
    assert.equal(labelCakupan(semua, sasaran).pendek, 'Semua');
    assert.equal(labelCakupan(agenda(), sasaran).pendek, 'IX');
    assert.equal(labelCakupan(agenda({ tingkat_ids: [2, 1] }), sasaran).pendek, 'VII, VIII');
    assert.equal(labelCakupan(agenda({ tingkat_ids: [], kelas_ids: [22] }), sasaran).pendek, 'VIII B');
    assert.equal(labelCakupan(agenda({ tingkat_ids: [] }), sasaran).pendek, 'Tanpa sasaran');
  });

  it('daftar panjang diringkas, teks lengkapnya tetap utuh', () => {
    const label = labelCakupan(agenda({ tingkat_ids: [3], kelas_ids: [11, 21, 22] }), sasaran);
    assert.equal(label.pendek, 'IX, VII A, VIII A +1');
    assert.equal(label.lengkap, 'IX, VII A, VIII A, VIII B');
  });

  it('id yang belum dikenal tidak ditebak', () => {
    assert.equal(labelCakupan(agenda(), { tingkat: [] }).pendek, 'Sebagian');
  });

  it('daftar belum termuat atau ada id tak dikenal: ringkasan aman tanpa titik menggantung', () => {
    assert.equal(ringkasanPilihan(pilih('tingkat', [3]), { tingkat: [] }), 'Sasaran tertentu');
    assert.equal(ringkasanPilihan(pilih('kelas', [], [999]), sasaran), 'Sasaran tertentu');
    assert.equal(ringkasanPilihan(pilih('gabungan', [3], [999]), sasaran), 'Sasaran tertentu');
  });

  it('membuang hanya id yang tidak ada di daftar, mode tetap', () => {
    assert.deepEqual(
      buangSasaranHilang(pilih('gabungan', [3, 99], [22, 999]), sasaran),
      pilih('gabungan', [3], [22]),
    );
    assert.deepEqual(buangSasaranHilang(pilih('kelas', [3], [22]), { tingkat: [] }), pilih('kelas'));
  });

  it('ringkasan formulir', () => {
    assert.equal(ringkasanPilihan(pilih('tingkat', [3]), sasaran), 'Hanya untuk IX.');
    assert.equal(ringkasanPilihan(pilih('tingkat', [1, 2, 3]), sasaran), 'Semua tingkat tercentang, jadi dihitung sebagai semua sekolah.');
    assert.equal(ringkasanPilihan(pilih('kelas'), sasaran), 'Belum ada yang dipilih.');
  });
});

describe('bentrok', () => {
  const peta = petaTingkatKelas(sasaran);
  const c = (tingkat = [], kelas = []) => ({ semua: false, tingkat, kelas });

  it('bersinggungan hanya pada tingkat atau kelas yang sama', () => {
    assert.equal(bersinggungan(c([3]), c([1, 2]), peta), false);
    assert.equal(bersinggungan(c([2]), c([], [22]), peta), true);
    assert.equal(bersinggungan(c([], [22]), c([2]), peta), true);
    assert.equal(bersinggungan(c([], [22]), c([], [21]), peta), false);
    assert.equal(bersinggungan(c([], [22]), c([], [22]), peta), true);
    assert.equal(bersinggungan(cakupanAgenda(semua), c([], [11]), peta), true);
    assert.equal(bersinggungan(cakupanAgenda(semua), c(), peta), false);
  });

  it('hanya agenda lain yang tanggalnya tumpang tindih, urut tanggal, termasuk batas tepi', () => {
    const daftar = [
      agenda({ id: 'sendiri' }),
      agenda({ id: 'akhir', tanggal_mulai: '2027-05-14', tanggal_selesai: '2027-05-20' }),
      agenda({ id: 'awal', tanggal_mulai: '2027-05-01', tanggal_selesai: '2027-05-10' }),
      agenda({ id: 'lewat', tanggal_mulai: '2027-05-15', tanggal_selesai: '2027-05-16' }),
      agenda({ id: 'lain', tingkat_ids: [1] }),
    ];
    const hasil = cariBentrok(daftar, { mulai: '2027-05-10', selesai: '2027-05-14', cakupan: c([3]), idSendiri: 'sendiri' }, sasaran);
    assert.deepEqual(hasil.map((a) => a.id), ['awal', 'akhir']);
  });
});

describe('saringan tampilan dan penanda hari', () => {
  it('opsi: Semua, tingkat, lalu kelas per tingkat', () => {
    const opsi = opsiSaringan(sasaran);
    assert.deepEqual(opsi.map((o) => o.label), ['Semua', 'VII', 'VIII', 'IX', 'VII A', 'VIII A', 'VIII B', 'IX A']);
    assert.equal(opsi[6].grup, 'Kelas VIII');
    assert.deepEqual(paramsSaringan(null), {});
    assert.deepEqual(paramsSaringan(opsi[1]), { tingkat_id: 1 });
    assert.deepEqual(paramsSaringan(opsi[6]), { kelas_id: 22 });
  });

  it('cocok saringan meniru server: agenda kelas tidak masuk saringan tingkat', () => {
    const kelas = agenda({ tingkat_ids: [], kelas_ids: [22] });
    assert.equal(cocokSaringan(kelas, { jenis: 'tingkat', id: 2 }, sasaran), false);
    assert.equal(cocokSaringan(kelas, { jenis: 'kelas', id: 22 }, sasaran), true);
    assert.equal(cocokSaringan(agenda({ tingkat_ids: [2] }), { jenis: 'kelas', id: 22 }, sasaran), true);
    assert.equal(cocokSaringan(agenda(), { jenis: 'kelas', id: 22 }, sasaran), false);
    assert.equal(cocokSaringan(semua, { jenis: 'tingkat', id: 2 }, sasaran), true);
  });

  it('hanya hari dengan agenda sempit ditandai, dipotong pada rentang tampil', () => {
    const sel = { '2027-05-10': { libur: true } };
    assert.equal(tandaiHariKhusus(sel, [semua, agenda({ tingkat_ids: [] })], { dari: '2027-05-01', sampai: '2027-05-31' }), sel);
    const hasil = tandaiHariKhusus(sel, [agenda()], { dari: '2027-05-01', sampai: '2027-05-11' });
    assert.deepEqual(hasil, { '2027-05-10': { libur: true, khusus: true }, '2027-05-11': { khusus: true } });
    assert.deepEqual(sel, { '2027-05-10': { libur: true } });
  });

  it('cari kelas pada ratusan kelas hanya menyisakan yang cocok', () => {
    const banyak = susunSasaran(BARIS_TINGKAT, Array.from({ length: 300 }, (_, i) => ({
      kelas_id: i + 1, nama_kelas: `VII ${i + 1}`, tingkat_id: 1,
    })));
    assert.equal(cariKelas(banyak, '')[0].kelas.length, 300);
    assert.deepEqual(cariKelas(banyak, 'vii 299')[0].kelas.map((k) => k.nama), ['VII 299']);
    assert.deepEqual(cariKelas(banyak, 'tidak ada'), []);
  });
});

describe('API cakupan', () => {
  const klien = (jawab) => {
    const panggilan = [];
    return { panggilan, get: async (jalur, opsi) => { panggilan.push({ jalur, params: opsi?.params }); return { data: jawab(jalur) }; } };
  };

  it('daftar sasaran: tepat dua permintaan berapa pun jumlah kelas', async () => {
    const k = klien((jalur) => (jalur === JALUR.tingkat ? { data: BARIS_TINGKAT } : { sekolah: {}, items: BARIS_KELAS }));
    assert.deepEqual(await ambilSasaran(k), sasaran);
    assert.deepEqual(k.panggilan.map((p) => p.jalur), [
      '/api/v1/admin-sekolah/identitas-sekolah/fase-tingkat', '/api/v1/admin-sekolah/wali-siswa/kelas',
    ]);
  });

  it('bentuk asing pada daftar sasaran menjadi galat', async () => {
    await assert.rejects(ambilSasaran(klien(() => ({ data: [] }))), /Jawaban server tidak dikenali/);
  });

  it('saringan diteruskan ke daftar dan kalender; tanpa saringan tidak ada parameter tambahan', async () => {
    const k = klien(() => ({ data: [] }));
    const rentang = { dari: '2027-05-01', sampai: '2027-05-31' };
    await ambilAgenda(k, rentang);
    await ambilAgenda(k, { ...rentang, tingkat_id: 3 });
    await ambilKalender(k, { ...rentang, kelas_id: 22 });
    assert.deepEqual(k.panggilan.map((p) => p.params), [rentang, { ...rentang, tingkat_id: 3 }, { ...rentang, kelas_id: 22 }]);
  });

  it('galat cakupan dari server diganti kalimat sehari-hari tanpa menutup dialog', () => {
    for (const [kode, status] of [['SASARAN_KOSONG', 400], ['DATA_TIDAK_DITEMUKAN', 404]]) {
      const info = bacaGalatTulis({ response: { status, data: { kode, msg: 'kirim tingkat_ids kosong' } } });
      assert.doesNotMatch(info.pesan, /tingkat_ids/);
      assert.equal(info.usang, false);
      assert.equal(info.hasilTidakPasti, false);
    }
  });
});
