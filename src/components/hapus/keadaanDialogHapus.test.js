import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALASAN_NAMA_KOSONG,
  KEADAAN_AWAL_DIALOG_HAPUS,
  adalahSibukDialog,
  bolehKirimDenganEnter,
  evaluasiDialogHapus,
  judulDialogHapus,
  pilihPropsTampilDialog,
  putuskanKirimDialog,
  reducerDialogHapus,
  siapkanTampilanPenolakan,
  sinkronkanSasaranDialog,
} from './keadaanDialogHapus.js';

test('judulDialogHapus: memakai label entitas atau judul kustom, tanpa kata ganti orang kedua', () => {
  assert.equal(judulDialogHapus('murid'), 'Hapus murid?');
  assert.equal(judulDialogHapus('tautan wali'), 'Hapus tautan wali?');
  assert.equal(judulDialogHapus(''), 'Hapus data?');
  assert.equal(judulDialogHapus('murid', 'Konfirmasi hapus akun'), 'Konfirmasi hapus akun');
  assert.doesNotMatch(judulDialogHapus('murid'), /\banda\b/i);
});

test('adalahSibukDialog: mencakup memproses dan memprosesSaran', () => {
  assert.equal(adalahSibukDialog({ memproses: false, memprosesSaran: false }), false);
  assert.equal(adalahSibukDialog({ memproses: true, memprosesSaran: false }), true);
  assert.equal(adalahSibukDialog({ memproses: false, memprosesSaran: true }), true);
  assert.equal(adalahSibukDialog({ memproses: true, memprosesSaran: true }), true);
});

test('evaluasiDialogHapus: tombol hapus mati sampai cocokNama benar, dan aktif bila normalisasi cocok', () => {
  const awal = evaluasiDialogHapus({ nama: 'Budi Santoso', isian: '', memproses: false });
  assert.equal(awal.namaKosong, false);
  assert.equal(awal.cocok, false);
  assert.equal(awal.sibuk, false);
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

test('evaluasiDialogHapus: memproses maupun memprosesSaran sama-sama mengunci kirim dan tutup', () => {
  const saatHapus = evaluasiDialogHapus({ nama: 'Budi Santoso', isian: 'Budi Santoso', memproses: true });
  assert.equal(saatHapus.cocok, true);
  assert.equal(saatHapus.sibuk, true);
  assert.equal(saatHapus.bisaKirim, false);
  assert.equal(saatHapus.bisaTutup, false);

  const saatSaran = evaluasiDialogHapus({
    nama: 'Budi Santoso',
    isian: 'Budi Santoso',
    memproses: false,
    memprosesSaran: true,
  });
  assert.equal(saatSaran.cocok, true);
  assert.equal(saatSaran.sibuk, true);
  assert.equal(saatSaran.bisaKirim, false);
  assert.equal(saatSaran.bisaTutup, false);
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

test('putuskanKirimDialog: menolak kirim saat tidak cocok, sibuk, atau terkunci kirim ganda (membunuh mutan M10)', () => {
  assert.deepEqual(
    putuskanKirimDialog({ nama: 'Budi Santoso', isian: 'Budi', memproses: false, terkunci: false }),
    { kirim: false, nilai: null },
  );
  assert.deepEqual(
    putuskanKirimDialog({ nama: '', isian: '', memproses: false, terkunci: false }),
    { kirim: false, nilai: null },
  );
  assert.deepEqual(
    putuskanKirimDialog({ nama: 'Budi Santoso', isian: 'Budi Santoso', memproses: true, terkunci: false }),
    { kirim: false, nilai: null },
  );
  assert.deepEqual(
    putuskanKirimDialog({ nama: 'Budi Santoso', isian: 'Budi Santoso', memprosesSaran: true, terkunci: false }),
    { kirim: false, nilai: null },
  );
  assert.deepEqual(
    putuskanKirimDialog({ nama: 'Budi Santoso', isian: 'Budi Santoso', memproses: false, terkunci: true }),
    { kirim: false, nilai: null },
  );
  assert.deepEqual(
    putuskanKirimDialog({ nama: 'Budi Santoso', isian: 'budi santoso', memproses: false, terkunci: false }),
    { kirim: true, nilai: 'budi santoso' },
  );
});

test('pilihPropsTampilDialog: mempertahankan cuplikan terakhir saat transisi keluar agar tidak berkedip nama kosong', () => {
  const cuplikan = { nama: 'Budi Santoso', entitas: 'murid', galat: null };
  const kosong = { nama: '', entitas: 'murid', galat: null };
  const baru = { nama: 'Siti Rahma', entitas: 'murid', galat: null };

  assert.equal(pilihPropsTampilDialog(true, baru, cuplikan), baru);
  assert.equal(pilihPropsTampilDialog(false, kosong, cuplikan), cuplikan);
  assert.equal(pilihPropsTampilDialog(false, kosong, null), kosong);
});

test('bolehKirimDenganEnter: menolak komposisi IME, keyCode 229 (Safari), tombol lain, dan saat tidak bisaKirim', () => {
  assert.equal(bolehKirimDenganEnter({ key: 'Enter', isComposing: false, keyCode: 13, bisaKirim: true }), true);
  assert.equal(bolehKirimDenganEnter({ key: 'Enter', isComposing: false, keyCode: 13, bisaKirim: false }), false);
  assert.equal(bolehKirimDenganEnter({ key: 'Enter', isComposing: true, keyCode: 13, bisaKirim: true }), false);
  assert.equal(bolehKirimDenganEnter({ key: 'Enter', isComposing: false, keyCode: 229, bisaKirim: true }), false);
  assert.equal(bolehKirimDenganEnter({ key: 'Escape', isComposing: false, keyCode: 27, bisaKirim: true }), false);
});

test('siapkanTampilanPenolakan: teks saran hanya tampil bila ada tombol aksi agar pesan server tidak terulang', () => {
  assert.equal(siapkanTampilanPenolakan(null), null);

  const err = {
    response: {
      status: 409,
      data: {
        msg: 'Murid tidak dapat dihapus karena sudah punya riwayat. Keluarkan murid dari sekolah; riwayatnya tetap tersimpan.',
        kode: 'PUNYA_JEJAK',
        saran: 'KELUARKAN_DARI_SEKOLAH',
        kategori: ['KEHADIRAN', 'TAK_DIKENAL', 'PRESTASI'],
      },
    },
  };

  const tanpaCallback = siapkanTampilanPenolakan(err);
  assert.equal(
    tanpaCallback.pesan,
    'Murid tidak dapat dihapus karena sudah punya riwayat. Keluarkan murid dari sekolah; riwayatnya tetap tersimpan.',
  );
  assert.deepEqual(tanpaCallback.kategori, [
    { kode: 'KEHADIRAN', label: 'Kehadiran' },
    { kode: 'PRESTASI', label: 'Prestasi' },
  ]);
  assert.equal(tanpaCallback.kodeSaran, 'KELUARKAN_DARI_SEKOLAH');
  assert.equal(tanpaCallback.tampilkanTombolSaran, false);
  assert.equal(tanpaCallback.teksSaran, null);
  assert.equal(tanpaCallback.labelTombolSaran, null);

  const denganCallback = siapkanTampilanPenolakan(err, { onAksiSaran: () => {} });
  assert.equal(denganCallback.tampilkanTombolSaran, true);
  assert.match(denganCallback.teksSaran, /Keluarkan murid/);
  assert.equal(denganCallback.labelTombolSaran, 'Keluarkan dari sekolah');

  const labelKustom = siapkanTampilanPenolakan(err, {
    onAksiSaran: () => {},
    labelAksiSaran: 'Pindahkan status murid',
  });
  assert.equal(labelKustom.labelTombolSaran, 'Pindahkan status murid');
});

test('reducerDialogHapus: daftar peringatan menetap tidak terhapus oleh sukses berikutnya dan menyimpan nama sasaran', () => {
  let state = reducerDialogHapus(KEADAAN_AWAL_DIALOG_HAPUS, {
    type: 'BUKA',
    target: { id: 'x', nama: 'Budi Santoso' },
  });
  state = reducerDialogHapus(state, {
    type: 'BERHASIL',
    respons: {
      data: {
        msg: 'Akun dihapus',
        peringatan: 'Sesi loginnya belum berhasil dicabut.',
        data: { efek: { sesi_gagal: 1 } },
      },
    },
  });
  assert.equal(state.target, null);
  assert.deepEqual(state.daftarPeringatan, [
    { id: 1, nama: 'Budi Santoso', teks: 'Sesi loginnya belum berhasil dicabut.' },
  ]);

  // Penghapusan akun Y yang bersih (peringatan: null) TIDAK boleh menghapus peringatan X
  state = reducerDialogHapus(state, {
    type: 'BUKA',
    target: { id: 'y', nama: 'Siti Rahma' },
  });
  state = reducerDialogHapus(state, {
    type: 'BERHASIL',
    respons: { data: { msg: 'Akun dihapus', peringatan: null, data: { efek: { sesi_gagal: 0 } } } },
  });
  assert.deepEqual(state.daftarPeringatan, [
    { id: 1, nama: 'Budi Santoso', teks: 'Sesi loginnya belum berhasil dicabut.' },
  ]);

  // Penghapusan akun Z dengan peringatan baru menambah daftar tanpa menimpa X
  state = reducerDialogHapus(state, {
    type: 'BUKA',
    target: { id: 'z', nama: 'Andi Wijaya' },
  });
  state = reducerDialogHapus(state, {
    type: 'BERHASIL',
    respons: {
      data: { msg: 'Akun dihapus', peringatan: 'Akses wali belum berhasil diperbarui.' },
    },
  });
  assert.deepEqual(state.daftarPeringatan, [
    { id: 1, nama: 'Budi Santoso', teks: 'Sesi loginnya belum berhasil dicabut.' },
    { id: 2, nama: 'Andi Wijaya', teks: 'Akses wali belum berhasil diperbarui.' },
  ]);

  // Menghapus satu item peringatan menurut id
  state = reducerDialogHapus(state, { type: 'BERSIHKAN_PERINGATAN', id: 1 });
  assert.deepEqual(state.daftarPeringatan, [
    { id: 2, nama: 'Andi Wijaya', teks: 'Akses wali belum berhasil diperbarui.' },
  ]);

  // Menghapus semua peringatan tanpa id
  state = reducerDialogHapus(state, { type: 'BERSIHKAN_PERINGATAN' });
  assert.deepEqual(state.daftarPeringatan, []);
});

test('reducerDialogHapus: GALAT dan BERHASIL mengabaikan idSasaran yang tidak cocok dan tetap jalan tanpa idSasaran', () => {
  const bukaY = reducerDialogHapus(KEADAAN_AWAL_DIALOG_HAPUS, {
    type: 'BUKA',
    target: { id: 'Y', nama: 'Siti Rahma' },
  });

  // Respons lama untuk X saat dialog aktif untuk Y -> diabaikan
  const galatX = reducerDialogHapus(bukaY, {
    type: 'GALAT',
    idSasaran: 'X',
    galat: { response: { status: 409, data: { msg: 'Galat X', kode: 'PUNYA_JEJAK' } } },
  });
  assert.equal(galatX, bukaY);
  assert.equal(galatX.galat, null);

  const suksesXTanpaPeringatan = reducerDialogHapus(bukaY, {
    type: 'BERHASIL',
    idSasaran: 'X',
    respons: { data: { msg: 'X dihapus', peringatan: null } },
  });
  assert.equal(suksesXTanpaPeringatan, bukaY);
  assert.deepEqual(suksesXTanpaPeringatan.target, { id: 'Y', nama: 'Siti Rahma' });
  assert.deepEqual(suksesXTanpaPeringatan.daftarPeringatan, []);

  // Respons dengan idSasaran cocok (Y) -> diterapkan
  const galatY = reducerDialogHapus(bukaY, {
    type: 'GALAT',
    idSasaran: 'Y',
    galat: { response: { status: 409, data: { msg: 'Galat Y', kode: 'PUNYA_JEJAK' } } },
  });
  assert.equal(galatY.galat.pesan, 'Galat Y');

  // BERHASIL lama untuk X yang membawa peringatan saat dialog aktif di Y dan Y punya galat:
  // dialog tetap terbuka di Y, galat Y tetap utuh, tetapi peringatan X tetap dicatat dengan nama X.
  const suksesXDenganPeringatanDanNama = reducerDialogHapus(galatY, {
    type: 'BERHASIL',
    idSasaran: 'X',
    nama: 'Budi Santoso',
    respons: { data: { msg: 'X dihapus', peringatan: 'Sesi login X belum dicabut.' } },
  });
  assert.deepEqual(suksesXDenganPeringatanDanNama.target, { id: 'Y', nama: 'Siti Rahma' });
  assert.equal(suksesXDenganPeringatanDanNama.galat.pesan, 'Galat Y');
  assert.deepEqual(suksesXDenganPeringatanDanNama.daftarPeringatan, [
    { id: 1, nama: 'Budi Santoso', teks: 'Sesi login X belum dicabut.' },
  ]);

  // Bila action.nama tidak diberikan, nama sasaran aktif (Siti Rahma) TIDAK boleh tertempel pada peringatan X
  const suksesXTanpaNama = reducerDialogHapus(suksesXDenganPeringatanDanNama, {
    type: 'BERHASIL',
    idSasaran: 'X',
    respons: { data: { msg: 'X dihapus', peringatan: 'Akses wali X belum diperbarui.' } },
  });
  assert.deepEqual(suksesXTanpaNama.target, { id: 'Y', nama: 'Siti Rahma' });
  assert.equal(suksesXTanpaNama.galat.pesan, 'Galat Y');
  assert.deepEqual(suksesXTanpaNama.daftarPeringatan, [
    { id: 1, nama: 'Budi Santoso', teks: 'Sesi login X belum dicabut.' },
    { id: 2, nama: null, teks: 'Akses wali X belum diperbarui.' },
  ]);

  // Respons tanpa idSasaran -> tetap bekerja untuk pemanggil sederhana
  const suksesTanpaId = reducerDialogHapus(suksesXTanpaNama, {
    type: 'BERHASIL',
    respons: { data: { msg: 'Y dihapus' } },
  });
  assert.equal(suksesTanpaId.target, null);
  assert.equal(suksesTanpaId.galat, null);
  assert.equal(suksesTanpaId.daftarPeringatan.length, 2);

  // Respons GALAT dengan idSasaran saat dialog sudah tertutup -> diabaikan
  const galatSaatTutup = reducerDialogHapus(suksesTanpaId, {
    type: 'GALAT',
    idSasaran: 'Y',
    galat: { response: { status: 500, data: { msg: 'Telat' } } },
  });
  assert.equal(galatSaatTutup, suksesTanpaId);

  // Respons BERHASIL dengan peringatan saat dialog sudah tertutup -> dialog tetap tertutup, peringatan tetap dicatat
  const suksesSaatTutupDenganPeringatan = reducerDialogHapus(suksesTanpaId, {
    type: 'BERHASIL',
    idSasaran: 'Z',
    nama: 'Andi Wijaya',
    respons: { data: { msg: 'Z dihapus', peringatan: 'Sesi Z belum dicabut.' } },
  });
  assert.equal(suksesSaatTutupDenganPeringatan.target, null);
  assert.equal(suksesSaatTutupDenganPeringatan.daftarPeringatan.length, 3);
  assert.deepEqual(suksesSaatTutupDenganPeringatan.daftarPeringatan[2], {
    id: 3,
    nama: 'Andi Wijaya',
    teks: 'Sesi Z belum dicabut.',
  });
});

test('reducerDialogHapus (PERBARUI_SASARAN) dan sinkronkanSasaranDialog: memperbarui nama sasaran setelah muat ulang tanpa menghapus galat', () => {
  let state = reducerDialogHapus(KEADAAN_AWAL_DIALOG_HAPUS, {
    type: 'BUKA',
    target: { id: 'w-1', nama: 'Budi Lama', petunjuk: null },
  });
  state = reducerDialogHapus(state, {
    type: 'GALAT',
    idSasaran: 'w-1',
    galat: {
      response: {
        status: 400,
        data: { kode: 'KONFIRMASI_NAMA_SALAH', msg: 'Nama yang diketik tidak cocok.' },
      },
    },
  });

  const ekstrak = (row) => ({ id: row.id, nama: row.nama, petunjuk: row.petunjuk ?? null });

  // Daftar belum berubah -> null (tidak memicu update sia-sia)
  assert.equal(
    sinkronkanSasaranDialog(state.target, [{ id: 'w-1', nama: 'Budi Lama' }], ekstrak),
    null,
  );

  // Nama di daftar berubah -> mengembalikan sasaran terbaru
  const baru = sinkronkanSasaranDialog(
    state.target,
    [{ id: 'w-1', nama: 'Budi Baru' }],
    ekstrak,
  );
  assert.deepEqual(baru, { id: 'w-1', nama: 'Budi Baru', petunjuk: null });

  // PERBARUI_SASARAN memperbarui target sekaligus menjaga galat tetap tampil
  const diperbarui = reducerDialogHapus(state, { type: 'PERBARUI_SASARAN', target: baru });
  assert.deepEqual(diperbarui.target, { id: 'w-1', nama: 'Budi Baru', petunjuk: null });
  assert.equal(diperbarui.galat.adalahKonfirmasiNamaSalah, true);

  // PERBARUI_SASARAN dengan id berbeda diabaikan
  const idBeda = reducerDialogHapus(diperbarui, {
    type: 'PERBARUI_SASARAN',
    target: { id: 'w-2', nama: 'Orang Lain', petunjuk: null },
  });
  assert.equal(idBeda, diperbarui);

  // Baris sudah hilang dari daftar (mis. 404) -> null
  assert.equal(sinkronkanSasaranDialog(state.target, [{ id: 'w-2', nama: 'Lain' }], ekstrak), null);
});
