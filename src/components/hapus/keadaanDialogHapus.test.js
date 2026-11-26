import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALASAN_NAMA_KOSONG,
  KEADAAN_AWAL_DIALOG_HAPUS,
  bolehKirimDenganEnter,
  evaluasiDialogHapus,
  judulDialogHapus,
  reducerDialogHapus,
  siapkanTampilanPenolakan,
} from './keadaanDialogHapus.js';

test('judulDialogHapus: memakai label entitas atau judul kustom, tanpa kata ganti orang kedua', () => {
  assert.equal(judulDialogHapus('murid'), 'Hapus murid?');
  assert.equal(judulDialogHapus('tautan wali'), 'Hapus tautan wali?');
  assert.equal(judulDialogHapus(''), 'Hapus data?');
  assert.equal(judulDialogHapus('murid', 'Konfirmasi hapus akun'), 'Konfirmasi hapus akun');
  assert.doesNotMatch(judulDialogHapus('murid'), /\banda\b/i);
});

test('evaluasiDialogHapus: tombol hapus mati sampai cocokNama benar, dan aktif bila normalisasi cocok', () => {
  const awal = evaluasiDialogHapus({ nama: 'Budi Santoso', isian: '', memproses: false });
  assert.equal(awal.namaKosong, false);
  assert.equal(awal.cocok, false);
  assert.equal(awal.bisaKirim, false);
  assert.equal(awal.bisaTutup, true);

  const sebagian = evaluasiDialogHapus({ nama: 'Budi Santoso', isian: 'Budi', memproses: false });
  assert.equal(sebagian.cocok, false);
  assert.equal(sebagian.bisaKirim, false);

  const zwsp = String.fromCodePoint(0x200B);
  const cocok = evaluasiDialogHapus({
    nama: 'Budi Santoso',
    isian: `  budi${zwsp}\tsantoso  `,
    memproses: false,
  });
  assert.equal(cocok.cocok, true);
  assert.equal(cocok.bisaKirim, true);
  assert.match(cocok.pesanStatus, /Nama cocok/);
});

test('evaluasiDialogHapus: saat memproses, tidak dapat mengirim ulang maupun ditutup', () => {
  const sibuk = evaluasiDialogHapus({ nama: 'Budi Santoso', isian: 'Budi Santoso', memproses: true });
  assert.equal(sibuk.cocok, true);
  assert.equal(sibuk.bisaKirim, false);
  assert.equal(sibuk.bisaTutup, false);
});

test('evaluasiDialogHapus: nama kosong membuat tombol tetap mati dan menjelaskan alasannya tanpa kata "Anda"', () => {
  const zwsp = String.fromCodePoint(0x200B);
  for (const namaKosong of ['', '   ', null, undefined, zwsp]) {
    const hasil = evaluasiDialogHapus({ nama: namaKosong, isian: '', memproses: false });
    assert.equal(hasil.namaKosong, true);
    assert.equal(hasil.cocok, false);
    assert.equal(hasil.bisaKirim, false);
    assert.equal(hasil.alasanNamaKosong, ALASAN_NAMA_KOSONG);
    assert.doesNotMatch(hasil.alasanNamaKosong, /\banda\b/i);
  }
});

test('bolehKirimDenganEnter: hanya mengizinkan Enter bila bisaKirim true dan bukan komposisi IME', () => {
  assert.equal(bolehKirimDenganEnter({ key: 'Enter', isComposing: false, bisaKirim: true }), true);
  assert.equal(bolehKirimDenganEnter({ key: 'Enter', isComposing: false, bisaKirim: false }), false);
  assert.equal(bolehKirimDenganEnter({ key: 'Enter', isComposing: true, bisaKirim: true }), false);
  assert.equal(bolehKirimDenganEnter({ key: 'Escape', isComposing: false, bisaKirim: true }), false);
});

test('siapkanTampilanPenolakan: menampilkan pesan, kategori valid, teks saran, dan tombol aksi opsional', () => {
  assert.equal(siapkanTampilanPenolakan(null), null);

  const err = {
    response: {
      status: 409,
      data: {
        msg: 'Murid tidak dapat dihapus karena sudah punya riwayat.',
        kode: 'PUNYA_JEJAK',
        saran: 'KELUARKAN_DARI_SEKOLAH',
        kategori: ['KEHADIRAN', 'TAK_DIKENAL', 'PRESTASI'],
      },
    },
  };

  const tanpaCallback = siapkanTampilanPenolakan(err);
  assert.equal(tanpaCallback.pesan, 'Murid tidak dapat dihapus karena sudah punya riwayat.');
  assert.deepEqual(tanpaCallback.kategori, [
    { kode: 'KEHADIRAN', label: 'Kehadiran' },
    { kode: 'PRESTASI', label: 'Prestasi' },
  ]);
  assert.equal(tanpaCallback.kodeSaran, 'KELUARKAN_DARI_SEKOLAH');
  assert.match(tanpaCallback.teksSaran, /Keluarkan murid/);
  assert.equal(tanpaCallback.tampilkanTombolSaran, false);
  assert.equal(tanpaCallback.labelTombolSaran, null);

  const denganCallback = siapkanTampilanPenolakan(err, { onAksiSaran: () => {} });
  assert.equal(denganCallback.tampilkanTombolSaran, true);
  assert.equal(denganCallback.labelTombolSaran, 'Keluarkan dari sekolah');

  const labelKustom = siapkanTampilanPenolakan(err, {
    onAksiSaran: () => {},
    labelAksiSaran: 'Pindahkan status murid',
  });
  assert.equal(labelKustom.labelTombolSaran, 'Pindahkan status murid');
});

test('reducerDialogHapus: mengelola siklus buka, galat, tutup, dan peringatan menetap setelah sukses', () => {
  const s1 = reducerDialogHapus(KEADAAN_AWAL_DIALOG_HAPUS, {
    type: 'BUKA',
    target: { id: 1, nama: 'Budi Santoso' },
  });
  assert.deepEqual(s1.target, { id: 1, nama: 'Budi Santoso' });
  assert.equal(s1.galat, null);

  const s2 = reducerDialogHapus(s1, {
    type: 'GALAT',
    galat: { response: { status: 409, data: { msg: 'Sudah punya riwayat', kode: 'PUNYA_JEJAK' } } },
  });
  assert.equal(s2.galat.pesan, 'Sudah punya riwayat');
  assert.equal(s2.galat.kode, 'PUNYA_JEJAK');

  // Membuka target lain membersihkan galat lama
  const s3 = reducerDialogHapus(s2, {
    type: 'BUKA',
    target: { id: 2, nama: 'Siti Rahma' },
  });
  assert.equal(s3.target.id, 2);
  assert.equal(s3.galat, null);

  // Sukses menutup dialog dan menyimpan peringatan secara menetap
  const s4 = reducerDialogHapus(s3, {
    type: 'BERHASIL',
    respons: {
      data: {
        msg: 'Akun dihapus',
        peringatan: 'Data sudah dihapus, tetapi sesi perangkat belum seluruhnya dicabut.',
        data: { efek: { sesi_gagal: 1 } },
      },
    },
  });
  assert.equal(s4.target, null);
  assert.equal(s4.galat, null);
  assert.equal(s4.peringatan, 'Data sudah dihapus, tetapi sesi perangkat belum seluruhnya dicabut.');

  const s5 = reducerDialogHapus(s4, { type: 'BERSIHKAN_PERINGATAN' });
  assert.equal(s5.peringatan, null);
});
