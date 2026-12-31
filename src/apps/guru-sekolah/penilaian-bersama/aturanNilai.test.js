// Aturan kiriman nilai (kontrak bagian 4), penerjemah galat, dan penautan TP (bagian 8). Semua nama karangan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  bacaAngka, buangDraf, dilewati, nilaiTerkirim, pakaiDasarKonflik, susunKiriman, tulisDraf,
} from './aturanNilai.js';
import { uraiGalatNilai } from './galatPenilaian.js';
import { cocokkanTp, PEMAKAIAN_AWAL, peranTautan, ubahTp } from './aturanPemakaian.js';
import { tautkanPenilaian } from './tautkan.js';

const BIDANG = { angka: 'score', catatan: 'feedback' };
const galat = (status, data = {}, headers = {}) => ({ response: { status, data, headers } });
const murid = (id, angka = null, catatan = null) => ({ id, nama: `Murid ${id}`, angka, catatan });
const draf = (...ketik) => ketik.reduce((d, [m, bidang, teks]) => tulisDraf(d, m, bidang, teks), {});

describe('isian angka', () => {
  it('hanya bilangan bulat 0 sampai batas; kosong berarti dikosongkan', () => {
    assert.deepEqual(bacaAngka('', 100), { angka: null, galat: '' });
    assert.deepEqual(bacaAngka(' 0 ', 100), { angka: 0, galat: '' });
    assert.equal(bacaAngka('75', 50).galat, 'Paling tinggi 50.');
    assert.ok(bacaAngka('7,5', 100).galat);
    assert.ok(bacaAngka('-1', 100).galat);
    assert.ok(bacaAngka('1e2', 100).galat);
  });
});

describe('susunKiriman', () => {
  it('hanya murid dan bidang yang berubah, dengan sebelumnya berisi nilai yang dilihat', () => {
    const d = draf([murid('a', 70), 'angka', '75'], [murid('b', 80, 'baik'), 'catatan', 'bagus'], [murid('c', 60), 'angka', '60']);
    const k = susunKiriman(d, BIDANG, 100);
    assert.deepEqual(k.entries, [{ siswa_id: 'a', score: 75 }, { siswa_id: 'b', feedback: 'bagus' }]);
    assert.deepEqual(k.sebelumnya, [{ siswa_id: 'a', score: 70 }, { siswa_id: 'b', feedback: 'baik' }]);
    assert.deepEqual(k.berubah, ['a', 'b']);
  });

  it('angka kosong mengirim null dan berbeda dari 0; komentar dikosongkan dengan teks kosong', () => {
    const d = draf([murid('a', 0), 'angka', ''], [murid('b', null, 'x'), 'catatan', '  '], [murid('c', null), 'angka', '0']);
    assert.deepEqual(susunKiriman(d, BIDANG).entries, [
      { siswa_id: 'a', score: null }, { siswa_id: 'b', feedback: '' }, { siswa_id: 'c', score: 0 },
    ]);
    // Komentar kosong dan null sama: bukan perubahan.
    assert.equal(susunKiriman(draf([murid('d'), 'catatan', '']), BIDANG).entries.length, 0);
  });

  it('angka tidak sah ditahan, bukan dikirim', () => {
    const k = susunKiriman(draf([murid('a'), 'angka', '150']), BIDANG, 100);
    assert.deepEqual([k.salah, k.entries], [['a'], []]);
  });

  it('paling banyak 200 murid per kiriman', () => {
    const d = draf(...Array.from({ length: 205 }, (_, i) => [murid(`m${i}`), 'angka', '1']));
    const k = susunKiriman(d, BIDANG);
    assert.deepEqual([k.entries.length, k.sebelumnya.length, k.sisa], [200, 200, 5]);
  });

  it('dasar dipotret saat mulai mengubah, bukan diambil dari muatan berikutnya', () => {
    let d = tulisDraf({}, murid('a', 70), 'angka', '7');
    d = tulisDraf(d, murid('a', 85), 'angka', '75');
    assert.deepEqual(susunKiriman(d, BIDANG).sebelumnya, [{ siswa_id: 'a', score: 70 }]);
  });
});

describe('409 NILAI_BERBEDA: pakai isian saya', () => {
  it('sebelumnya diganti keadaan tersimpan dan bidang yang tidak diubah tidak ikut terkirim', () => {
    let d = draf([murid('a', 70, 'lama'), 'angka', '75']);
    // Catatan diketik lalu dikembalikan: tidak boleh menimpa catatan baru dari tempat lain.
    d = tulisDraf(d, murid('a', 70, 'lama'), 'catatan', 'lama');
    const baru = pakaiDasarKonflik(d, [{ siswa_id: 'a', score: 85, feedback: 'dari ponsel' }], BIDANG);
    const k = susunKiriman(baru, BIDANG);
    assert.deepEqual(k.entries, [{ siswa_id: 'a', score: 75 }]);
    assert.deepEqual(k.sebelumnya, [{ siswa_id: 'a', score: 85 }]);
  });
});

describe('jawaban simpan', () => {
  it('summary.invalid menyebut murid yang dilewati walau status 200', () => {
    assert.deepEqual(dilewati({ summary: { updated: 1, invalid: 1 }, results: [{ siswa_id: 'b', status: 'invalid' }] }), { jumlah: 1, ids: ['b'] });
    assert.deepEqual(dilewati({ summary: { invalid: 2 } }), { jumlah: 2, ids: [] });
    assert.deepEqual(dilewati({}), { jumlah: 0, ids: [] });
  });

  it('larik dilewati dari POST nilai/submit dibaca apa adanya', () => {
    const jawaban = { message: 'Sebagian nilai tidak disimpan', kode: 'SEBAGIAN_NILAI_DILEWATI', dilewati: ['a', 'b', 'a'] };
    assert.deepEqual(dilewati(jawaban), { jumlah: 2, ids: ['a', 'b'] });
    assert.deepEqual(dilewati({ message: 'Nilai berhasil disimpan' }), { jumlah: 0, ids: [] });
  });

  it('nilai terkirim dipakai sebagai tampilan sampai muatan berikutnya', () => {
    assert.deepEqual(nilaiTerkirim([{ siswa_id: 'a', score: null }, { siswa_id: 'b', feedback: '' }], BIDANG), { a: { angka: null }, b: { catatan: null } });
    assert.deepEqual(buangDraf({ a: {}, b: {} }, ['a']), { b: {} });
  });
});

describe('uraiGalatNilai', () => {
  it('pesan msg lalu message, "siswa" menjadi "murid", bercabang menurut kode', () => {
    assert.equal(uraiGalatNilai(galat(409, { msg: 'Siswa tidak aktif', message: 'lain' })).pesan, 'murid tidak aktif');
    assert.deepEqual(uraiGalatNilai(galat(409, { kode: 'NILAI_BERBEDA', konflik: [1], message: 'x' })).konflik, [1]);
    assert.equal(uraiGalatNilai(galat(409, { kode: 'NILAI_MANUAL_ADA', jumlah: 3 })).jumlah, 3);
    assert.equal(uraiGalatNilai(galat(429, {}, { 'retry-after': '17' })).detik, 17);
    assert.equal(uraiGalatNilai(galat(404, { error: 'Endpoint not found' })).jenis, 'belum_ada');
    assert.equal(uraiGalatNilai(galat(404, { msg: 'Tugas tidak ditemukan' })).jenis, 'hilang');
    assert.equal(uraiGalatNilai(galat(403)).jenis, 'akses');
    assert.equal(uraiGalatNilai(galat(500, { msg: 'Internal Server Error' })).jenis, 'server');
    assert.equal(uraiGalatNilai({}).jenis, 'jaringan');
  });

  it('pesan 403 aplikasi ponsel yang memakai kata ganti diganti teks web', () => {
    const u = uraiGalatNilai(galat(403, { message: 'Anda tidak mengajar offering ini pada semester berjalan' }));
    assert.equal(u.jenis, 'akses');
    assert.equal(u.pesan, 'Akun ini tidak memiliki akses ke data ini.');
    assert.equal(uraiGalatNilai(galat(422, { msg: 'Data anda belum lengkap' })).pesan, 'Permintaan ditolak server.');
    assert.equal(uraiGalatNilai(galat(403, { msg: 'Semester sudah dikunci' })).pesan, 'Semester sudah dikunci');
  });
});

const PILIHAN = (mulai) => ({
  tersedia: true, kelas_mapel_id: mulai,
  lm: [{ id: 1, nama: 'Bab', tp: [{ id: mulai * 10 + 1, kode: 'TP 1', rumusan: 'Satu' }, { id: mulai * 10 + 2, kode: 'TP 2', rumusan: 'Dua' }] }],
});

describe('pemakaian penilaian', () => {
  const tp = (id, kode, rumusan) => ({ id, kode, rumusan });
  const duaTp = ubahTp(ubahTp({ ...PEMAKAIAN_AWAL, pilihan: 'TP' }, tp(11, 'TP 1', 'Satu')), tp(12, 'TP 2', 'Dua'));

  it('pilihan menjadi peran sesuai tabel kontrak', () => {
    assert.equal(peranTautan(PEMAKAIAN_AWAL), null);
    assert.deepEqual(peranTautan({ ...PEMAKAIAN_AWAL, pilihan: 'LATIHAN' }), { peran: 'FORMATIF' });
    assert.deepEqual(peranTautan({ ...PEMAKAIAN_AWAL, pilihan: 'PAS' }), { peran: 'SAS' });
    assert.deepEqual(peranTautan(ubahTp({ ...PEMAKAIAN_AWAL, pilihan: 'TP' }, tp(11, 'TP 1', 'Satu'))), { peran: 'SUMATIF_TP', tp: [{ tp_id: 11 }] });
    assert.deepEqual(peranTautan(duaTp), { peran: 'TIDAK_DIHITUNG' });
    assert.deepEqual(peranTautan({ ...duaTp, cara: 'GABUNGAN' }), { peran: 'SUMATIF_TP', tp: [{ tp_id: 11 }, { tp_id: 12 }] });
  });

  it('TP kelas lain dicocokkan kode dan rumusan; tidak ketemu berarti guru memilih lagi', () => {
    assert.deepEqual(cocokkanTp(PILIHAN(2), duaTp.tp), [21, 22]);
    assert.equal(cocokkanTp(PILIHAN(2), [tp(11, 'TP 1', 'Lain')]), null);
  });

  const api = (pilihanTp, gagal) => {
    const kirim = [];
    return {
      kirim,
      pilihanTp: async () => pilihanTp,
      tautkanTp: async (kelas, data) => { kirim.push([kelas, data]); if (gagal?.(data)) throw gagal(data); },
    };
  };
  const opsi = { offeringId: 'o1', asal: 'TUGAS_MAPEL', asalRef: 't1' };

  it('menautkan ke kelas LAD offering itu dengan id TP kelas itu', async () => {
    const a = api(PILIHAN(2));
    const hasil = await tautkanPenilaian({ api: a, ...opsi, pemakaian: { ...duaTp, cara: 'GABUNGAN' } });
    assert.equal(hasil.status, 'tertaut');
    assert.deepEqual(a.kirim, [[2, { tautan: [{ asal: 'TUGAS_MAPEL', asal_ref: 't1', peran: 'SUMATIF_TP', tp: [{ tp_id: 21 }, { tp_id: 22 }] }] }]]);
  });

  it('nanti saja tidak memanggil apa pun; kelas tanpa LAD dibiarkan', async () => {
    const a = api({ tersedia: false, kelas_mapel_id: null, lm: [] });
    assert.equal((await tautkanPenilaian({ api: a, ...opsi, pemakaian: PEMAKAIAN_AWAL })).status, 'tidak_perlu');
    assert.equal((await tautkanPenilaian({ api: a, ...opsi, pemakaian: duaTp })).status, 'tanpa_kelas');
    assert.equal(a.kirim.length, 0);
  });

  it('isian tangan yang ada hanya ditimpa sesudah disetujui', async () => {
    const a = api(PILIHAN(1), (data) => (data.konfirmasi_timpa ? null : galat(409, { kode: 'NILAI_MANUAL_ADA', jumlah: 4 })));
    assert.deepEqual(await tautkanPenilaian({ api: a, ...opsi, pemakaian: duaTp }), { status: 'konfirmasi', jumlah: 4 });
    assert.equal(a.kirim[0][1].konfirmasi_timpa, undefined);
    assert.equal((await tautkanPenilaian({ api: a, ...opsi, pemakaian: duaTp, konfirmasiTimpa: true })).status, 'tertaut');
    assert.equal(a.kirim[1][1].konfirmasi_timpa, true);
  });

  it('TP yang tidak ketemu di kelas lain diminta dipilih', async () => {
    const lain = { tersedia: true, kelas_mapel_id: 3, lm: [{ id: 1, nama: 'Bab', tp: [{ id: 31, kode: 'TP 9', rumusan: 'Beda' }] }] };
    const a = api(lain);
    const hasil = await tautkanPenilaian({ api: a, ...opsi, pemakaian: { ...duaTp, cara: 'GABUNGAN' } });
    assert.equal(hasil.status, 'pilih_tp');
    assert.equal(a.kirim.length, 0);
  });
});
