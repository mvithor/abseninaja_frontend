import test from 'node:test';
import assert from 'node:assert/strict';
import {
  barisIsian, judulHapusKelas, kalimatLepas, kalimatMuridSekolah, kalimatPeringatan, kelasDialog, kelasTidakDitemukan, namaCocok,
  pesanKelasDihapus, pesanKelasTidakDitemukan, polaMuncul, selisihHapus, tafsirHapus, tafsirPratinjau,
} from './hapusKelas.js';

// Hitungan contoh pada kalimat kontrak 28.7.1 (operasional.MD, "Kalimat contoh"). `proyek` 0 karena contoh tidak menyebutnya.
const ISIAN_KONTRAK = {
  siswa: 32, lingkup_materi: 4, tp: 12, proyek: 0, nilai_tp: 380, nilai_proyek: 30, pertemuan: 12, kehadiran: 384,
  remedial: 3, keputusan_saran: 5, tautan_penilaian: 2, nilai_sas: 32, pengaturan_nilai: 1,
};
const KOSONG = Object.fromEntries(Object.keys(ISIAN_KONTRAK).map((k) => [k, 0]));
const KONTRAK_BERISI = 'Hapus kelas VII Lepas (Fikih)? Yang akan hilang selamanya: 32 murid, 4 bab, 12 tujuan pembelajaran (TP), 380 nilai TP, 30 nilai proyek, 12 pertemuan, 384 catatan kehadiran, 3 remedial, 5 keputusan saran, 32 nilai SAS, 2 tautan penilaian, dan pengaturan nilai kelas. Data yang sudah dihapus tidak dapat dikembalikan. Ketik VII Lepas untuk melanjutkan.';
const KONTRAK_KOSONG = 'Hapus kelas VII Lepas (Fikih)? Kelas ini belum berisi apa pun, tetapi tetap tidak dapat dikembalikan. Ketik VII Lepas untuk melanjutkan.';
const KELAS = { nama_kelas: 'VII Lepas', mapel: 'Fikih' };

test('kalimat peringatan berisi sama dengan kalimat contoh kontrak kata per kata', () => {
  assert.equal(kalimatPeringatan(KELAS, ISIAN_KONTRAK), KONTRAK_BERISI);
});

test('kalimat peringatan kelas kosong sama dengan kalimat contoh kontrak kata per kata', () => {
  assert.equal(kalimatPeringatan(KELAS, KOSONG), KONTRAK_KOSONG);
  assert.equal(kalimatPeringatan(KELAS, {}), KONTRAK_KOSONG);
});

test('barisIsian: sebutan mengikuti kalimat contoh kontrak 28.7.1 (mis. "bab", bukan "bab (lingkup materi)" pada tabel), hanya yang lebih dari 0, kunci tak dikenal diabaikan, kunci hilang dianggap 0', () => {
  const satu = (kunci, angka = 7) => barisIsian({ ...KOSONG, [kunci]: angka }).map((b) => b.teks);
  assert.deepEqual(satu('siswa'), ['7 murid']);
  assert.deepEqual(satu('lingkup_materi'), ['7 bab']);
  assert.deepEqual(satu('tp'), ['7 tujuan pembelajaran (TP)']);
  assert.deepEqual(satu('proyek'), ['7 proyek']);
  assert.deepEqual(satu('nilai_tp'), ['7 nilai TP']);
  assert.deepEqual(satu('nilai_proyek'), ['7 nilai proyek']);
  assert.deepEqual(satu('pertemuan'), ['7 pertemuan']);
  assert.deepEqual(satu('kehadiran'), ['7 catatan kehadiran']);
  assert.deepEqual(satu('remedial'), ['7 remedial']);
  assert.deepEqual(satu('keputusan_saran'), ['7 keputusan saran']);
  assert.deepEqual(satu('nilai_sas'), ['7 nilai SAS']);
  assert.deepEqual(satu('tautan_penilaian'), ['7 tautan penilaian']);
  assert.deepEqual(satu('pengaturan_nilai', 1), ['pengaturan nilai kelas']);
  assert.deepEqual(barisIsian({ ...KOSONG, kunci_baru_server: 9, jurnal: 4 }), []);
  assert.deepEqual(barisIsian({ siswa: 5 }).map((b) => b.teks), ['5 murid']);
  assert.deepEqual(barisIsian(null), []);
  assert.deepEqual(barisIsian({ siswa: '3', tp: 'x', nilai_tp: -2 }).map((b) => b.teks), ['3 murid']);
});

test('kalimat peringatan: satu dan dua hitungan memakai "dan" tanpa koma', () => {
  assert.match(kalimatPeringatan(KELAS, { siswa: 5 }), /^Hapus kelas VII Lepas \(Fikih\)\? Yang akan hilang selamanya: 5 murid\. Data yang/);
  assert.match(kalimatPeringatan(KELAS, { siswa: 5, tp: 2 }), /selamanya: 5 murid dan 2 tujuan pembelajaran \(TP\)\. Data/);
});

test('kalimat peringatan pada backend lama (tanpa kunci baru) tetap tersusun', () => {
  assert.match(
    kalimatPeringatan(KELAS, { siswa: 24, lingkup_materi: 3, tp: 7, proyek: 2, nilai_tp: 154, nilai_proyek: 40, pertemuan: 12, kehadiran: 253, remedial: 3, keputusan_saran: 0 }),
    /selamanya: 24 murid, 3 bab, 7 tujuan pembelajaran \(TP\), 2 proyek, 154 nilai TP, 40 nilai proyek, 12 pertemuan, 253 catatan kehadiran, dan 3 remedial\. Data/,
  );
});

test('kelasDialog: nama dan mapel dari pratinjau bila ada, jatuh ke kelas di daftar', () => {
  const daftar = { id: 5, nama_kelas: 'lama', mapel: 'Lama' };
  assert.deepEqual(kelasDialog({ id: 5, nama_kelas: 'VII Lepas', mapel: 'Fikih' }, daftar), { nama_kelas: 'VII Lepas', mapel: 'Fikih' });
  assert.deepEqual(kelasDialog(undefined, daftar), { nama_kelas: 'lama', mapel: 'Lama' });
  assert.deepEqual(kelasDialog({ nama_kelas: '  ', mapel: 'Fikih' }, daftar), { nama_kelas: 'lama', mapel: 'Fikih' });
});

test('kalimat tambahan kelas lepas: hanya bila sambungan.lepas_pada terisi', () => {
  const k = 'Bila Bapak atau Ibu kelak kembali mengajar kelas ini, kelas yang muncul lagi dari Abseninaja berisi murid saja, tanpa nilai dan struktur yang dihapus ini.';
  assert.equal(kalimatLepas({ sambungan: { lepas_pada: '2027-01-10T06:00:00+07:00' } }), k);
  assert.equal(kalimatLepas({ sambungan: { lepas_pada: null } }), null);
  assert.equal(kalimatLepas({ sambungan: null }), null);
  assert.equal(kalimatLepas({ sumber: 'ABSENIN' }), null);
  assert.equal(kalimatLepas(null), null);
});

test('kalimat tambahan akun sekolah: hanya bila akun sekolah dan murid lebih dari 0', () => {
  const k = 'Murid di kelas ini juga ikut terhapus dari LAD (data di Abseninaja tidak berubah).';
  assert.equal(kalimatMuridSekolah(true, { siswa: 3 }), k);
  assert.equal(kalimatMuridSekolah(true, { siswa: 0 }), null);
  assert.equal(kalimatMuridSekolah(true, {}), null);
  assert.equal(kalimatMuridSekolah(false, { siswa: 3 }), null);
});

test('pesanKelasDihapus: biasa bila dihapus sama dengan pratinjau atau tidak ada; angka dari 200 bila berbeda', () => {
  const k = { nama_kelas: 'VII Lepas', mapel: 'Fikih' };
  const dasar = 'Kelas VII Lepas · Fikih dihapus.';
  assert.equal(pesanKelasDihapus(k), dasar);
  assert.equal(pesanKelasDihapus(k, undefined, { siswa: 3 }), dasar);
  assert.equal(pesanKelasDihapus(k, { siswa: 3, tp: 0 }, { siswa: 3 }), dasar);
  assert.equal(pesanKelasDihapus(k, { siswa: 3 }, undefined), dasar);
  assert.equal(pesanKelasDihapus(k, { siswa: 2, tp: 1 }, { siswa: 3 }), `${dasar} Angka yang benar-benar terhapus, berbeda dari pratinjau karena kelas berubah di antaranya: 2 murid dan 1 tujuan pembelajaran (TP).`);
  assert.equal(pesanKelasDihapus(k, { siswa: 0 }, { siswa: 3 }), `${dasar} Angka yang benar-benar terhapus, berbeda dari pratinjau karena kelas berubah di antaranya: tidak ada isian.`);
});

test('namaCocok: spasi tepi dan besar-kecil huruf tidak dipersoalkan, kosong tidak pernah cocok', () => {
  assert.equal(namaCocok('8A', '8A'), true);
  assert.equal(namaCocok('  8a ', '8A'), true);
  assert.equal(namaCocok('8', '8A'), false);
  assert.equal(namaCocok('8B', '8A'), false);
  assert.equal(namaCocok('', ''), false);
  assert.equal(namaCocok(undefined, '8A'), false);
});

test('judul dan pesan memakai nama kelas serta mapel', () => {
  const k = { nama_kelas: '8A', mapel: 'Bahasa Arab' };
  assert.equal(judulHapusKelas(k), 'Hapus kelas 8A (Bahasa Arab)?');
  assert.equal(pesanKelasDihapus(k), 'Kelas 8A · Bahasa Arab dihapus.');
});

test('pesanKelasTidakDitemukan tidak mengklaim kelas berhasil dihapus', () => {
  const teks = pesanKelasTidakDitemukan({ nama_kelas: '8A', mapel: 'Bahasa Arab' });
  assert.match(teks, /tidak ditemukan/);
  assert.doesNotMatch(teks, /dihapus\./);
});

test('kelasTidakDitemukan: hanya 404 yang dianggap kelas tidak ada', () => {
  assert.equal(kelasTidakDitemukan({ response: { status: 404 } }), true);
  assert.equal(kelasTidakDitemukan({ response: { status: 409 } }), false);
  assert.equal(kelasTidakDitemukan({ response: { status: 500 } }), false);
  assert.equal(kelasTidakDitemukan(new Error('Network Error')), false);
  assert.equal(kelasTidakDitemukan(null), false);
});

test('polaMuncul: urutan prioritas, nama pendek di Beranda, pola 0 dan pengayaan dibuang', () => {
  const kartu = { perhatian_per_pola_utama: { P1: 3, P2: 2, P3: 2, P4: 2, P5: 4 } };
  assert.deepEqual(polaMuncul(kartu), [
    { kode: 'P2', teks: 'Sering alpa', jumlah: 2 },
    { kode: 'P3', teks: 'Proyek tidak dikumpulkan', jumlah: 2 },
    { kode: 'P1', teks: 'Kesulitan pada TP', jumlah: 3 },
    { kode: 'P4', teks: 'Capaian menurun', jumlah: 2 },
  ]);
  assert.deepEqual(polaMuncul({ perhatian_per_pola_utama: { P1: 0, P2: 0, P3: 0, P4: 0 } }), []);
  assert.deepEqual(polaMuncul(null), []);
});

test('polaMuncul: jumlah semua chip sama dengan angka perhatian kelas contoh di desain (8A: 2+2+3+2 = 9)', () => {
  const kartu = { perhatian: 9, perhatian_per_pola_utama: { P2: 2, P3: 2, P1: 3, P4: 2 } };
  assert.equal(polaMuncul(kartu).reduce((s, p) => s + p.jumlah, 0), kartu.perhatian);
});

const galatHttp = (status, data) => ({ response: { status, data } });

test('tafsirPratinjau: 409 dengan isian_terhapus adalah pratinjau; kelas dari jawaban dibawa', () => {
  const isian = { siswa: 2 };
  const kelas = { id: 5, nama_kelas: 'VII Lepas', mapel: 'Fikih' };
  assert.deepEqual(tafsirPratinjau(galatHttp(409, { msg: 'x', kelas, isian_terhapus: isian })), { jenis: 'isian', isian, kelas });
  assert.deepEqual(tafsirPratinjau(galatHttp(409, { msg: 'x', isian_terhapus: isian })), { jenis: 'isian', isian, kelas: null });
});

test('tafsirPratinjau: terkunci, tidak ada, kelas contoh, dan galat lain dibedakan', () => {
  const terkunci = tafsirPratinjau(galatHttp(409, { kode: 'TERKUNCI_ABSENIN', msg: 'Kelas tersambung.' }));
  assert.equal(terkunci.jenis, 'terkunci');
  assert.equal(terkunci.pesan, 'Kelas tersambung.');
  assert.equal(tafsirPratinjau(galatHttp(404, { msg: 'tidak ada' })).jenis, 'tidak_ada');
  assert.deepEqual(tafsirPratinjau(galatHttp(409, { msg: 'Kelas contoh tidak dapat dihapus.' })), { jenis: 'galat', pesan: 'Kelas contoh tidak dapat dihapus.', tolak: true });
  assert.equal(terkunci.tolak, true);
  assert.equal(tafsirPratinjau(galatHttp(500, {})).tolak, undefined);
  assert.equal(tafsirPratinjau(new Error('Network Error')).tolak, undefined);
  assert.equal(tafsirPratinjau(galatHttp(500, {})).jenis, 'galat');
  assert.equal(tafsirPratinjau(new Error('Network Error')).pesan, 'Tidak dapat terhubung ke server.');
});

test('tafsirHapus: 404, terkunci (muat ulang daftar), kelas contoh, belum pasti, dan galat biasa', () => {
  assert.equal(tafsirHapus(galatHttp(404, {})).jenis, 'tidak_ada');
  const terkunci = tafsirHapus(galatHttp(409, { kode: 'TERKUNCI_ABSENIN', msg: 'Kelas ini tersambung ke Abseninaja.' }));
  assert.equal(terkunci.jenis, 'terkunci');
  assert.equal(terkunci.muatUlang, true);
  assert.match(terkunci.pesan, /^Kelas ini tersambung ke Abseninaja\. Daftar kelas diperbarui\./);
  const contoh = tafsirHapus(galatHttp(409, { msg: 'Kelas contoh tidak dapat dihapus.' }));
  assert.deepEqual(contoh, { jenis: 'galat', pesan: 'Kelas contoh tidak dapat dihapus.', muatUlang: false });
  // msg server tanpa titik akhir (mis. msg kontrak 28.7) tidak boleh menempel pada kalimat berikutnya.
  const tanpaTitik = tafsirHapus(galatHttp(409, { kode: 'TERKUNCI_ABSENIN', msg: 'Kelas ini tidak dapat diubah di sini' }));
  assert.equal(tanpaTitik.pesan, 'Kelas ini tidak dapat diubah di sini. Daftar kelas diperbarui.');
  assert.equal(tafsirHapus(galatHttp(409, { kode: 'TERKUNCI_ABSENIN', msg: 'Kelas terkunci!  ' })).pesan, 'Kelas terkunci! Daftar kelas diperbarui.');
  assert.equal(tafsirHapus(galatHttp(409, {})).pesan, 'Kelas contoh tidak dapat dihapus.');
  for (const e of [new Error('Network Error'), galatHttp(500, {}), galatHttp(502, '<html>'), { code: 'ECONNABORTED' }]) {
    const t = tafsirHapus(e);
    assert.equal(t.jenis, 'belum_pasti');
    assert.equal(t.muatUlang, true);
    assert.match(t.pesan, /belum pasti/);
  }
  const lain = tafsirHapus(galatHttp(403, { msg: 'Akses ditolak.' }));
  assert.deepEqual(lain, { jenis: 'galat', pesan: 'Akses ditolak.', muatUlang: false });
});

// Jaminan "jangan N+1" (1 pratinjau + 1 DELETE konfirmasi + 1 muat ulang daftar) diuji lewat perilaku komponen di
// HapusKelasDialog.test.js dan berandaHapus.test.js, bukan lewat teks sumber.

test('selisihHapus: hanya benar bila angka dihapus berbeda dari pratinjau', () => {
  assert.equal(selisihHapus({ siswa: 3 }, { siswa: 3 }), false);
  assert.equal(selisihHapus({ siswa: 4 }, { siswa: 3 }), true);
  assert.equal(selisihHapus({ siswa: 3, pengaturan_nilai: 1 }, { siswa: 3 }), true);
  assert.equal(selisihHapus(undefined, { siswa: 3 }), false);
  assert.equal(selisihHapus({ siswa: 3 }, null), false);
});
