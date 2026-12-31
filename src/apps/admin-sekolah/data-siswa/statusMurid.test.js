import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALASAN_KELUAR_MURID,
  ALASAN_NONAKTIF_MURID,
  BATAS_CATATAN_MURID,
  INFO_TINDAKAN_MURID,
  KODE_GALAT_STATUS_MURID,
  OPSI_MUTASI_STATUS_MURID,
  PESAN_HASIL_STATUS_TIDAK_PASTI,
  PESAN_PKL_GAGAL_BAWAAN,
  TINDAKAN_STATUS_MURID,
  bacaGalatStatusMurid,
  bacaHasilStatusMurid,
  bangunPayloadStatusMurid,
  buatPermintaanStatusMurid,
  daftarAlasanMurid,
  labelAlasanMurid,
  perluMuatUlangSetelahGalatStatus,
  sasaranStatusMurid,
  tindakanDariSaranHapus,
  validasiUbahStatusMurid,
} from './statusMurid.js';

const UUID_VALID = '11111111-2222-4333-8444-555555555555';

test('daftar alasan cocok persis dengan murid-konstanta backend d756b29', () => {
  assert.deepEqual(
    ALASAN_NONAKTIF_MURID.map((a) => a.kode),
    ['CUTI', 'SAKIT_PANJANG', 'LAINNYA'],
  );
  assert.deepEqual(
    ALASAN_KELUAR_MURID.map((a) => a.kode),
    ['PINDAH_SEKOLAH', 'MENGUNDURKAN_DIRI', 'DIKELUARKAN', 'MENINGGAL', 'LAINNYA'],
  );
  assert.equal(BATAS_CATATAN_MURID, 500);
  assert.equal(daftarAlasanMurid('nonaktifkan').length, 3);
  assert.equal(daftarAlasanMurid('keluarkan').length, 5);
  assert.deepEqual(daftarAlasanMurid('lain'), []);
});

test('teks akibat dialog tidak mengandung kata Anda dan menyebut murid serta wali', () => {
  for (const tindakan of Object.values(TINDAKAN_STATUS_MURID)) {
    const info = INFO_TINDAKAN_MURID[tindakan];
    const semuaTeks = [info.judulAksi, info.ringkasan, ...info.akibat].join(' ');
    assert.ok(!/\banda\b/i.test(semuaTeks), `teks ${tindakan} tidak boleh memakai kata Anda`);
    assert.match(semuaTeks, /murid/i);
    assert.match(semuaTeks, /wali/i);
  }
});

test('validasiUbahStatusMurid: wajib alasan sah, LAINNYA wajib catatan, maks 500, tolak NUL', () => {
  assert.notEqual(validasiUbahStatusMurid({ tindakan: 'nonaktifkan', alasanKode: '' }), '');
  assert.notEqual(validasiUbahStatusMurid({ tindakan: 'nonaktifkan', alasanKode: 'PINDAH_SEKOLAH' }), '');
  assert.notEqual(validasiUbahStatusMurid({ tindakan: 'keluarkan', alasanKode: 'SAKIT_PANJANG' }), '');

  assert.equal(validasiUbahStatusMurid({ tindakan: 'nonaktifkan', alasanKode: 'CUTI', catatan: '' }), '');
  assert.equal(validasiUbahStatusMurid({ tindakan: 'keluarkan', alasanKode: 'MENINGGAL', catatan: '' }), '');

  assert.match(
    validasiUbahStatusMurid({ tindakan: 'nonaktifkan', alasanKode: 'LAINNYA', catatan: '   ' }),
    /wajib/i,
  );
  assert.equal(
    validasiUbahStatusMurid({ tindakan: 'nonaktifkan', alasanKode: 'LAINNYA', catatan: 'Alasan khusus' }),
    '',
  );
  assert.equal(
    validasiUbahStatusMurid({ tindakan: 'keluarkan', alasanKode: 'LAINNYA', catatan: 'a'.repeat(500) }),
    '',
  );
  assert.match(
    validasiUbahStatusMurid({ tindakan: 'keluarkan', alasanKode: 'LAINNYA', catatan: 'a'.repeat(501) }),
    /500/,
  );
  assert.match(
    validasiUbahStatusMurid({ tindakan: 'nonaktifkan', alasanKode: 'CUTI', catatan: 'abc\u0000def' }),
    /tidak diizinkan/i,
  );
});

test('bangunPayloadStatusMurid dan buatPermintaanStatusMurid hanya mengirim kunci sah tanpa kunci asing', () => {
  const tanpaCatatan = bangunPayloadStatusMurid({ alasanKode: 'CUTI', catatan: '   ', ekstra: 'jangan' });
  assert.deepEqual(tanpaCatatan, { alasan_kode: 'CUTI' });
  assert.deepEqual(Object.keys(tanpaCatatan), ['alasan_kode']);

  const denganCatatan = bangunPayloadStatusMurid({ alasanKode: 'LAINNYA', catatan: '  izin keluarga  ' });
  assert.deepEqual(denganCatatan, { alasan_kode: 'LAINNYA', catatan: 'izin keluarga' });
  assert.deepEqual(Object.keys(denganCatatan), ['alasan_kode', 'catatan']);

  const reqNonaktif = buatPermintaanStatusMurid({
    id: UUID_VALID,
    tindakan: 'nonaktifkan',
    alasanKode: 'SAKIT_PANJANG',
    catatan: '',
  });
  assert.deepEqual(reqNonaktif, {
    url: `/api/v1/admin-sekolah/siswa/${UUID_VALID}/nonaktifkan`,
    data: { alasan_kode: 'SAKIT_PANJANG' },
  });

  const reqKeluar = buatPermintaanStatusMurid({
    id: UUID_VALID,
    tindakan: 'keluarkan',
    alasanKode: 'PINDAH_SEKOLAH',
    catatan: 'Pindah ke luar kota',
  });
  assert.deepEqual(reqKeluar, {
    url: `/api/v1/admin-sekolah/siswa/${UUID_VALID}/keluarkan`,
    data: { alasan_kode: 'PINDAH_SEKOLAH', catatan: 'Pindah ke luar kota' },
  });

  assert.equal(buatPermintaanStatusMurid({ id: 'bukan-uuid', tindakan: 'nonaktifkan', alasanKode: 'CUTI' }), null);
  assert.equal(buatPermintaanStatusMurid({ id: UUID_VALID, tindakan: 'nonaktifkan', alasanKode: 'LAINNYA', catatan: '' }), null);
});

test('tindakanDariSaranHapus memetakan NONAKTIFKAN dan KELUARKAN_DARI_SEKOLAH', () => {
  assert.equal(tindakanDariSaranHapus('NONAKTIFKAN'), 'nonaktifkan');
  assert.equal(tindakanDariSaranHapus('KELUARKAN_DARI_SEKOLAH'), 'keluarkan');
  assert.equal(tindakanDariSaranHapus('LAIN'), null);
  assert.equal(tindakanDariSaranHapus(null), null);
});

test('bacaHasilStatusMurid menjaga peringatan server dan peringatan PKL gagal', () => {
  const polos = bacaHasilStatusMurid({ msg: 'Murid berhasil dinonaktifkan sementara.', peringatan: null, data: { berubah: true, status: 'nonaktif', pkl_gagal: false } }, 'nonaktifkan');
  assert.equal(polos.pesan, 'Murid berhasil dinonaktifkan sementara.');
  assert.equal(polos.peringatan, null);
  assert.equal(polos.pklGagal, false);

  const denganPeringatan = bacaHasilStatusMurid({
    msg: 'Murid berhasil dikeluarkan dari sekolah.',
    peringatan: 'Status murid sudah diubah, tetapi sesi login murid belum berhasil dicabut.',
    data: { berubah: true, status: 'mutasi_keluar', pkl_gagal: false },
  }, 'keluarkan');
  assert.match(denganPeringatan.peringatan, /sesi login murid/);

  const pklGagalTanpaTeks = bacaHasilStatusMurid({
    msg: 'Murid berhasil dinonaktifkan sementara.',
    peringatan: null,
    data: { berubah: true, status: 'nonaktif', pkl_gagal: true },
  }, 'nonaktifkan');
  assert.equal(pklGagalTanpaTeks.peringatan, PESAN_PKL_GAGAL_BAWAAN);
});

test('bacaGalatStatusMurid membaca msg/message/kode, membedakan putus jaringan, dan memutuskan muat ulang', () => {
  assert.equal(OPSI_MUTASI_STATUS_MURID.networkMode, 'always');

  const putus = bacaGalatStatusMurid(new Error('Network Error'));
  assert.equal(putus.hasilTidakPasti, true);
  assert.equal(putus.pesan, PESAN_HASIL_STATUS_TIDAK_PASTI);
  assert.equal(perluMuatUlangSetelahGalatStatus(putus), true);

  const sudahKeluar = bacaGalatStatusMurid({
    response: {
      status: 409,
      data: {
        msg: 'Murid sudah keluar dari sekolah. Terima kembali lebih dulu bila perlu dinonaktifkan sementara.',
        kode: KODE_GALAT_STATUS_MURID.SISWA_SUDAH_KELUAR,
      },
    },
  });
  assert.equal(sudahKeluar.hasilTidakPasti, false);
  assert.equal(sudahKeluar.kode, 'SISWA_SUDAH_KELUAR');
  assert.match(sudahKeluar.pesan, /sudah keluar/i);
  assert.equal(perluMuatUlangSetelahGalatStatus(sudahKeluar), true);

  const hanyaMessage = bacaGalatStatusMurid({
    response: { status: 400, data: { message: 'Catatan wajib diisi.' } },
  });
  assert.equal(hanyaMessage.pesan, 'Catatan wajib diisi.');
  assert.equal(perluMuatUlangSetelahGalatStatus(hanyaMessage), false);

  const endpointLama = bacaGalatStatusMurid({ response: { status: 404, data: {} } });
  assert.match(endpointLama.pesan, /belum tersedia/i);
  assert.equal(perluMuatUlangSetelahGalatStatus(endpointLama), true);
});

test('labelAlasanMurid dan sasaranStatusMurid', () => {
  assert.equal(labelAlasanMurid('nonaktif', 'SAKIT_PANJANG'), 'Sakit berkepanjangan');
  assert.equal(labelAlasanMurid('mutasi_keluar', 'MENINGGAL'), 'Meninggal dunia');
  assert.equal(labelAlasanMurid('nonaktif', 'TIDAK_DIKENAL'), '-');

  assert.deepEqual(
    sasaranStatusMurid({ id: UUID_VALID, User: { name: 'Budi Santoso' } }),
    { id: UUID_VALID, nama: 'Budi Santoso' },
  );
  assert.equal(sasaranStatusMurid({ id: '123', User: { name: 'Budi' } }), null);
});
