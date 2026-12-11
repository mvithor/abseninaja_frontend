import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INFO_SARAN_HAPUS,
  KODE_PENOLAKAN_HAPUS,
  LABEL_KATEGORI_HAPUS,
  PESAN_TANPA_RESPONS,
  SARAN_HAPUS,
  bacaHasilHapus,
  bacaKategoriHapus,
  bacaPenolakanHapus,
  bacaSaranHapus,
  buatOpsiHapus,
} from './penolakanHapus.js';

const galatAxios = (status, data, message = `Request failed with status code ${status}`) => {
  const err = new Error(message);
  err.response = { status, data };
  return err;
};

test('bacaPenolakanHapus: mengembalikan null untuk input kosong', () => {
  assert.equal(bacaPenolakanHapus(null), null);
  assert.equal(bacaPenolakanHapus(undefined), null);
  assert.equal(bacaPenolakanHapus(''), null);
  assert.equal(bacaPenolakanHapus('   '), null);
});

test('bacaPenolakanHapus: membaca badan terstruktur lengkap dengan saran dan kategori', () => {
  const hasil = bacaPenolakanHapus(galatAxios(409, {
    msg: 'Murid tidak dapat dihapus karena sudah punya riwayat. Nonaktifkan murid ini; riwayatnya tetap tersimpan.',
    message: 'Pesan cadangan message',
    kode: 'PUNYA_JEJAK',
    alasan: 'PUNYA_JEJAK',
    saran: 'NONAKTIFKAN',
    kategori: ['KEHADIRAN', 'NILAI_DAN_TUGAS', 'KANTIN'],
  }));

  assert.equal(hasil.status, 409);
  assert.equal(hasil.kode, KODE_PENOLAKAN_HAPUS.PUNYA_JEJAK);
  assert.equal(hasil.alasan, 'PUNYA_JEJAK');
  assert.equal(
    hasil.pesan,
    'Murid tidak dapat dihapus karena sudah punya riwayat. Nonaktifkan murid ini; riwayatnya tetap tersimpan.',
  );
  assert.equal(hasil.saran, SARAN_HAPUS.NONAKTIFKAN);
  assert.deepEqual(hasil.infoSaran, INFO_SARAN_HAPUS.NONAKTIFKAN);
  assert.deepEqual(hasil.kategori, [
    { kode: 'KEHADIRAN', label: 'Kehadiran' },
    { kode: 'NILAI_DAN_TUGAS', label: 'Nilai dan tugas' },
    { kode: 'KANTIN', label: 'Kantin' },
  ]);
  assert.equal(hasil.hasilTidakPasti, false);
  assert.equal(hasil.adalahKonfirmasiNamaSalah, false);
  assert.equal(hasil.adalahTidakDitemukan, false);
  assert.equal(hasil.adalahSedangDiproses, false);
});

test('bacaPenolakanHapus: urutan prioritas pesan adalah msg -> message -> bawaan, tidak mengambil error.message axios', () => {
  const dariMsg = bacaPenolakanHapus(galatAxios(409, { msg: 'Dari msg', message: 'Dari message' }));
  assert.equal(dariMsg.pesan, 'Dari msg');

  const dariMessage = bacaPenolakanHapus(galatAxios(409, { msg: '   ', message: 'Dari message' }));
  assert.equal(dariMessage.pesan, 'Dari message');

  const hanyaMessage = bacaPenolakanHapus(galatAxios(409, { message: 'Hanya message' }));
  assert.equal(hanyaMessage.pesan, 'Hanya message');

  const dariBawaanOpsi = bacaPenolakanHapus(
    galatAxios(500, {}, 'Request failed with status code 500'),
    { pesanBawaan: 'Gagal menghapus murid.' },
  );
  assert.equal(dariBawaanOpsi.pesan, 'Gagal menghapus murid.');
  assert.equal(dariBawaanOpsi.hasilTidakPasti, false);
});

test('bacaPenolakanHapus: tanpa respons server (jaringan atau batas waktu) memberi pesan ketidakpastian', () => {
  const jaringan = bacaPenolakanHapus(new Error('Network Error'));
  assert.equal(jaringan.status, null);
  assert.equal(jaringan.kode, null);
  assert.equal(jaringan.hasilTidakPasti, true);
  assert.equal(jaringan.pesan, PESAN_TANPA_RESPONS);
  assert.equal(
    jaringan.pesan,
    'Hasil penghapusan belum dapat dipastikan. Muat ulang daftar sebelum mencoba lagi.',
  );

  // Axios timeout dengan objek biasa maupun Error tanpa response tidak boleh tertukar dengan pesan server atau pesanBawaan
  const batasWaktuObjek = bacaPenolakanHapus(
    { isAxiosError: true, code: 'ECONNABORTED', message: 'timeout of 60000ms exceeded', response: undefined },
    { pesanBawaan: 'Gagal menghapus murid.' },
  );
  assert.equal(batasWaktuObjek.hasilTidakPasti, true);
  assert.equal(batasWaktuObjek.pesan, PESAN_TANPA_RESPONS);

  const batasWaktuError = new Error('timeout of 60000ms exceeded');
  batasWaktuError.code = 'ECONNABORTED';
  batasWaktuError.request = {};
  const hasilTimeout = bacaPenolakanHapus(batasWaktuError, { pesanBawaan: 'Gagal menghapus murid.' });
  assert.equal(hasilTimeout.hasilTidakPasti, true);
  assert.equal(hasilTimeout.pesan, PESAN_TANPA_RESPONS);
});

test('bacaPenolakanHapus: badan backend lama hanya mengirim msg tanpa kode tetap terbaca benar', () => {
  const hasil = bacaPenolakanHapus(galatAxios(400, { msg: 'Data murid masih terhubung dengan kelas' }));
  assert.equal(hasil.status, 400);
  assert.equal(hasil.kode, null);
  assert.equal(hasil.alasan, null);
  assert.equal(hasil.pesan, 'Data murid masih terhubung dengan kelas');
  assert.equal(hasil.saran, null);
  assert.equal(hasil.infoSaran, null);
  assert.deepEqual(hasil.kategori, []);
  assert.equal(hasil.hasilTidakPasti, false);
});

test('bacaPenolakanHapus: mengenali semua kode penolakan dan status khusus (404, 403, 409)', () => {
  const namaSalah = bacaPenolakanHapus(galatAxios(409, { kode: 'KONFIRMASI_NAMA_SALAH' }));
  assert.equal(namaSalah.adalahKonfirmasiNamaSalah, true);
  assert.match(namaSalah.pesan, /Nama yang diketik tidak cocok/);

  const balapan = bacaPenolakanHapus(galatAxios(409, { kode: 'SEDANG_DIPROSES' }));
  assert.equal(balapan.adalahSedangDiproses, true);
  assert.match(balapan.pesan, /sedang diproses/);

  const tidakAda404Lama = bacaPenolakanHapus(galatAxios(404, { msg: 'Murid tidak ditemukan' }));
  assert.equal(tidakAda404Lama.adalahTidakDitemukan, true);
  assert.equal(tidakAda404Lama.kode, null);
  assert.equal(tidakAda404Lama.pesan, 'Murid tidak ditemukan');

  const tidakAdaTanpaPesan = bacaPenolakanHapus(galatAxios(404, {}));
  assert.equal(tidakAdaTanpaPesan.adalahTidakDitemukan, true);
  assert.equal(tidakAdaTanpaPesan.pesan, 'Data tidak ditemukan.');

  const tidakAdaKode = bacaPenolakanHapus(galatAxios(404, { kode: 'TIDAK_DITEMUKAN' }));
  assert.equal(tidakAdaKode.adalahTidakDitemukan, true);

  const dilarangSekolah = bacaPenolakanHapus(galatAxios(403, { kode: 'SEKOLAH_TIDAK_DITENTUKAN' }));
  assert.equal(dilarangSekolah.adalahDilarangSekolah, true);
  assert.match(dilarangSekolah.pesan, /admin sekolah/);

  for (const kode of ['HAPUS_DIRI_SENDIRI', 'AKUN_PUNYA_PROFIL_LAIN', 'ADMIN_TERAKHIR', 'LAD_TERDAFTAR']) {
    const r = bacaPenolakanHapus(galatAxios(409, { kode }));
    assert.equal(r.kode, kode);
    assert.ok(r.pesan.length > 0);
    assert.doesNotMatch(r.pesan, /\banda\b/i);
  }
});

test('bacaKategoriHapus: memetakan seluruh 10 kategori publik dan mengabaikan nilai tak dikenal/duplikat', () => {
  const semuaKode = Object.keys(LABEL_KATEGORI_HAPUS);
  assert.equal(semuaKode.length, 10);

  const hasil = bacaKategoriHapus([
    ...semuaKode,
    'DATA_LAIN',
    'KATEGORI_TIDAK_DIKENAL',
    'KEHADIRAN',
    '',
    null,
    123,
  ]);
  assert.equal(hasil.length, 10);
  assert.deepEqual(
    hasil.map((k) => k.kode),
    semuaKode,
  );
  for (const item of hasil) {
    assert.equal(item.label, LABEL_KATEGORI_HAPUS[item.kode]);
  }
  assert.deepEqual(bacaKategoriHapus(null), []);
  assert.deepEqual(bacaKategoriHapus('KEHADIRAN'), []);
});

test('bacaSaranHapus: mengenali NONAKTIFKAN dan KELUARKAN_DARI_SEKOLAH, mengabaikan saran tak dikenal', () => {
  assert.equal(bacaSaranHapus('NONAKTIFKAN')?.kode, 'NONAKTIFKAN');
  assert.equal(bacaSaranHapus('KELUARKAN_DARI_SEKOLAH')?.kode, 'KELUARKAN_DARI_SEKOLAH');
  assert.match(bacaSaranHapus('KELUARKAN_DARI_SEKOLAH')?.teks, /murid/i);
  assert.doesNotMatch(bacaSaranHapus('NONAKTIFKAN')?.teks, /\banda\b/i);
  assert.doesNotMatch(bacaSaranHapus('KELUARKAN_DARI_SEKOLAH')?.teks, /\banda\b/i);
  assert.equal(bacaSaranHapus('HAPUS_PAKSA'), null);
  assert.equal(bacaSaranHapus(null), null);
});

test('bacaPenolakanHapus: aman untuk badan non-objek (HTML 502) dan idempoten', () => {
  const html = bacaPenolakanHapus(galatAxios(502, '<html>502 Bad Gateway</html>'));
  assert.equal(html.status, 502);
  assert.equal(html.pesan, 'Penghapusan tidak dapat dilakukan.');
  assert.equal(html.hasilTidakPasti, false);

  const pertama = bacaPenolakanHapus({
    msg: 'Ditolak',
    kode: 'PUNYA_JEJAK',
    saran: 'NONAKTIFKAN',
    kategori: ['PKL'],
  });
  assert.equal(bacaPenolakanHapus(pertama), pertama);
});

test('bacaHasilHapus: membaca pesan sukses, peringatan menetap, dan data.efek', () => {
  const denganPeringatan = bacaHasilHapus({
    data: {
      msg: 'Pegawai dihapus',
      peringatan: 'Data sudah dihapus, tetapi akses wali belum berhasil diperbarui.',
      data: { efek: { sesi_dicabut: 1, wali_gagal: true } },
    },
  });
  assert.equal(denganPeringatan.pesan, 'Pegawai dihapus');
  assert.equal(denganPeringatan.peringatan, 'Data sudah dihapus, tetapi akses wali belum berhasil diperbarui.');
  assert.deepEqual(denganPeringatan.efek, { sesi_dicabut: 1, wali_gagal: true });

  const tanpaPeringatan = bacaHasilHapus({
    message: 'Berhasil dihapus',
    peringatan: null,
    data: { efek: { sesi_dicabut: 0, wali_gagal: false } },
  });
  assert.equal(tanpaPeringatan.pesan, 'Berhasil dihapus');
  assert.equal(tanpaPeringatan.peringatan, null);
  assert.deepEqual(tanpaPeringatan.efek, { sesi_dicabut: 0, wali_gagal: false });

  const backendLama = bacaHasilHapus({ msg: 'Data siswa berhasil dihapus' });
  assert.equal(backendLama.pesan, 'Data siswa berhasil dihapus');
  assert.equal(backendLama.peringatan, null);
  assert.equal(backendLama.efek, null);
});

test('buatOpsiHapus: konfirmasi_nama hanya masuk ke badan JSON dan tidak pernah ke params query', () => {
  assert.deepEqual(buatOpsiHapus('Budi Santoso'), {
    data: { konfirmasi_nama: 'Budi Santoso' },
  });
  assert.deepEqual(
    buatOpsiHapus('Budi Santoso', { sekolah_id: 3, konfirmasi_nama: 'BOCOR' }),
    {
      data: { konfirmasi_nama: 'Budi Santoso' },
      params: { sekolah_id: 3 },
    },
  );
  assert.deepEqual(buatOpsiHapus(undefined, { konfirmasi_nama: 'BOCOR' }), {
    data: { konfirmasi_nama: '' },
  });
});
