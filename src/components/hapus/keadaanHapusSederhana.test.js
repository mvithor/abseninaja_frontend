import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DURASI_PANEL_PENOLAKAN_HAPUS,
  DURASI_PESAN_SUKSES_HAPUS,
  KEADAAN_AWAL_HAPUS_SEDERHANA,
  penolakanHarusMenetap,
  pesanBawaanGalatHapus,
  putuskanHapusSederhana,
  reducerHapusSederhana,
} from './keadaanHapusSederhana.js';

test('reducerHapusSederhana: panel penolakan 409 tetap menetap sesudah PEWAKTU_SUKSES_HABIS dan hanya hilang lewat tutup/hapus baru/sukses (membunuh mutan M9)', () => {
  assert.equal(DURASI_PANEL_PENOLAKAN_HAPUS, 0);
  assert.equal(DURASI_PESAN_SUKSES_HAPUS, 3000);

  let state = reducerHapusSederhana(KEADAAN_AWAL_HAPUS_SEDERHANA, {
    type: 'BUKA_DIALOG',
    id: 12,
  });
  assert.equal(state.dialogTerbuka, true);
  assert.equal(state.idSasaran, 12);

  state = reducerHapusSederhana(state, {
    type: 'HAPUS_GALAT',
    galat: {
      response: {
        status: 409,
        data: {
          kode: 'PUNYA_JEJAK',
          msg: 'Tingkat kelas masih dipakai oleh kelas aktif.',
        },
      },
    },
    opsi: { pesanBawaan: 'Terjadi kesalahan saat menghapus tingkat kelas' },
  });

  assert.equal(state.dialogTerbuka, false);
  assert.equal(state.idSasaran, null);
  assert.equal(state.pesanSukses, '');
  assert.equal(state.penolakan?.status, 409);
  assert.equal(state.penolakan?.pesan, 'Tingkat kelas masih dipakai oleh kelas aktif.');
  assert.equal(penolakanHarusMenetap(state.penolakan), true);

  // Pewaktu pesan sukses selesai TIDAK boleh menghapus panel penolakan 409
  const setelahPewaktu = reducerHapusSederhana(state, { type: 'PEWAKTU_SUKSES_HABIS' });
  assert.equal(setelahPewaktu.pesanSukses, '');
  assert.equal(setelahPewaktu.penolakan?.pesan, 'Tingkat kelas masih dipakai oleh kelas aktif.');
  assert.equal(setelahPewaktu.penolakan?.status, 409);

  // Membuka atau menutup dialog konfirmasi tanpa jadi menghapus TIDAK menghapus panel penolakan
  const setelahBukaLagi = reducerHapusSederhana(setelahPewaktu, { type: 'BUKA_DIALOG', id: 13 });
  assert.equal(setelahBukaLagi.penolakan?.pesan, 'Tingkat kelas masih dipakai oleh kelas aktif.');
  const setelahTutupDialog = reducerHapusSederhana(setelahBukaLagi, { type: 'TUTUP_DIALOG' });
  assert.equal(setelahTutupDialog.penolakan?.pesan, 'Tingkat kelas masih dipakai oleh kelas aktif.');

  // SET_SUKSES (mis. kelulusan di KelasList) dan pewaktu sukses habis tetap tidak menghapus panel penolakan
  const denganSuksesLain = reducerHapusSederhana(setelahTutupDialog, {
    type: 'SET_SUKSES',
    pesan: 'Kelas berhasil ditandai lulus.',
  });
  assert.equal(denganSuksesLain.pesanSukses, 'Kelas berhasil ditandai lulus.');
  assert.equal(denganSuksesLain.penolakan?.pesan, 'Tingkat kelas masih dipakai oleh kelas aktif.');
  const suksesLainHabis = reducerHapusSederhana(denganSuksesLain, { type: 'PEWAKTU_SUKSES_HABIS' });
  assert.equal(suksesLainHabis.pesanSukses, '');
  assert.equal(suksesLainHabis.penolakan?.pesan, 'Tingkat kelas masih dipakai oleh kelas aktif.');

  // Panel penolakan hilang saat tombol tutup diklik
  const setelahTutupPanel = reducerHapusSederhana(suksesLainHabis, { type: 'TUTUP_PENOLAKAN' });
  assert.equal(setelahTutupPanel.penolakan, null);
  assert.equal(penolakanHarusMenetap(setelahTutupPanel.penolakan), false);

  // Panel penolakan juga hilang saat memulai penghapusan berikutnya atau saat penghapusan sukses
  const setelahMulaiLagi = reducerHapusSederhana(state, { type: 'MULAI_HAPUS' });
  assert.equal(setelahMulaiLagi.penolakan, null);

  const setelahBerhasil = reducerHapusSederhana(state, {
    type: 'HAPUS_BERHASIL',
    pesan: 'Tingkat kelas berhasil dihapus',
  });
  assert.equal(setelahBerhasil.penolakan, null);
  assert.equal(setelahBerhasil.pesanSukses, 'Tingkat kelas berhasil dihapus');
  assert.equal(setelahBerhasil.dialogTerbuka, false);

  const suksesHabis = reducerHapusSederhana(setelahBerhasil, { type: 'PEWAKTU_SUKSES_HABIS' });
  assert.equal(suksesHabis.pesanSukses, '');
});

test('putuskanHapusSederhana: mencegah klik ganda sinkron dan sasaran kosong (L-1)', () => {
  assert.deepEqual(
    putuskanHapusSederhana({ idSasaran: 7, memproses: false, terkunci: false }),
    { kirim: true, alasan: null, id: 7 },
  );
  assert.deepEqual(
    putuskanHapusSederhana({ idSasaran: 7, memproses: false, terkunci: true }),
    { kirim: false, alasan: 'SIBUK', id: null },
  );
  assert.deepEqual(
    putuskanHapusSederhana({ idSasaran: 7, memproses: true, terkunci: false }),
    { kirim: false, alasan: 'SIBUK', id: null },
  );
  assert.deepEqual(
    putuskanHapusSederhana({ idSasaran: null, memproses: false, terkunci: false }),
    { kirim: false, alasan: 'TIDAK_ADA_SASARAN', id: null },
  );
  assert.deepEqual(
    putuskanHapusSederhana({ idSasaran: '', memproses: false, terkunci: false }),
    { kirim: false, alasan: 'TIDAK_ADA_SASARAN', id: null },
  );
});

test('pesanBawaanGalatHapus: menggabungkan errors[] atau memakai pesan default', () => {
  assert.equal(
    pesanBawaanGalatHapus({ response: { data: { errors: ['A', 'B'] } } }, 'Bawaan'),
    'A, B',
  );
  assert.equal(
    pesanBawaanGalatHapus({ response: { data: { errors: [] } } }, 'Bawaan'),
    'Bawaan',
  );
  assert.equal(pesanBawaanGalatHapus(new Error('Network Error'), 'Bawaan'), 'Bawaan');
});
