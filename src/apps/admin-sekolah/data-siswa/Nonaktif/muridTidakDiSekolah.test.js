import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OPSI_MUTASI_AKTIFKAN_MURID,
  PESAN_CACHE_GAGAL_BAWAAN,
  PESAN_HASIL_AKTIFKAN_TIDAK_PASTI,
  bacaDaftarMuridTidakDiSekolah,
  bacaGalatDaftarMuridTidakDiSekolah,
  bacaHasilAktifkanMurid,
  bangunParamsMuridTidakDiSekolah,
  bangunPayloadAktifkanMurid,
  buatPermintaanAktifkanMurid,
  klasifikasiGalatAktifkanMurid,
  metaStatusMuridTidakDiSekolah,
  perluKonfirmasiAwalAktifkan,
  perluPilihKelasAwalAktifkan,
  teksAlasanMuridBaris,
} from './muridTidakDiSekolah.js';
import { PESAN_PKL_GAGAL_BAWAAN } from '../statusMurid.js';

const UUID_VALID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

test('bangunParamsMuridTidakDiSekolah hanya menyertakan parameter sah daftarSchema', () => {
  assert.deepEqual(
    bangunParamsMuridTidakDiSekolah({ status: '', q: '   ', kelasTerakhirId: '', page: 0, rowsPerPage: 10 }),
    { limit: 10, offset: 0 },
  );
  assert.deepEqual(
    bangunParamsMuridTidakDiSekolah({ status: 'nonaktif', q: '  Budi  ', kelasTerakhirId: '12', page: 2, rowsPerPage: 25 }),
    { status: 'nonaktif', q: 'Budi', kelas_terakhir_id: 12, limit: 25, offset: 50 },
  );
  // status tidak sah & kelas tidak sah dibuang, limit dijepit 500
  assert.deepEqual(
    bangunParamsMuridTidakDiSekolah({ status: 'alumni', q: '', kelasTerakhirId: 'abc', page: -1, rowsPerPage: 999 }),
    { limit: 500, offset: 0 },
  );
});

test('bangunPayloadAktifkanMurid mengirim kelas_id angka asli dan konfirmasi boolean asli', () => {
  assert.deepEqual(bangunPayloadAktifkanMurid({}), {});

  const p1 = bangunPayloadAktifkanMurid({ kelasId: '7', konfirmasi: true });
  assert.deepEqual(p1, { kelas_id: 7, konfirmasi: true });
  assert.equal(typeof p1.kelas_id, 'number');
  assert.equal(typeof p1.konfirmasi, 'boolean');

  // string 'true' tidak boleh dianggap konfirmasi boolean
  const p2 = bangunPayloadAktifkanMurid({ kelasId: null, konfirmasi: 'true' });
  assert.deepEqual(p2, {});
  assert.equal('konfirmasi' in p2, false);
  assert.equal('kelas_id' in p2, false);

  const req = buatPermintaanAktifkanMurid({ id: UUID_VALID, kelasId: 5, konfirmasi: true });
  assert.deepEqual(req, {
    url: `/api/v1/admin-sekolah/siswa/${UUID_VALID}/aktifkan`,
    data: { kelas_id: 5, konfirmasi: true },
  });
  assert.equal(buatPermintaanAktifkanMurid({ id: 'tidak-valid' }), null);
});

test('klasifikasiGalatAktifkanMurid menangani seluruh kode galat A2 dan putus jaringan', () => {
  assert.equal(OPSI_MUTASI_AKTIFKAN_MURID.networkMode, 'always');

  const kasus = [
    ['KELAS_WAJIB', 400, 'KELAS_WAJIB', false],
    ['KONFIRMASI_DIPERLUKAN', 409, 'KONFIRMASI_DIPERLUKAN', false],
    ['SISWA_SUDAH_KELUAR', 409, 'SISWA_SUDAH_KELUAR', true],
    ['SISWA_SUDAH_LULUS', 409, 'SISWA_SUDAH_LULUS', true],
    ['RIWAYAT_KELAS_BENTROK', 409, 'RIWAYAT_KELAS_BENTROK', false],
  ];

  for (const [kode, status, jenisHarapan, muatUlangHarapan] of kasus) {
    const hasil = klasifikasiGalatAktifkanMurid({
      response: { status, data: { kode, msg: `Pesan ${kode}` } },
    });
    assert.equal(hasil.jenis, jenisHarapan);
    assert.equal(hasil.kode, kode);
    assert.equal(hasil.pesan, `Pesan ${kode}`);
    assert.equal(hasil.muatUlang, muatUlangHarapan);
  }

  const putus = klasifikasiGalatAktifkanMurid(new Error('Network Error'));
  assert.equal(putus.jenis, 'HASIL_TIDAK_PASTI');
  assert.equal(putus.hasilTidakPasti, true);
  assert.equal(putus.pesan, PESAN_HASIL_AKTIFKAN_TIDAK_PASTI);
  assert.equal(putus.muatUlang, true);
});

test('bacaHasilAktifkanMurid mempertahankan peringatan, peringatan_pkl, dan pkl_gagal secara menetap', () => {
  const lengkap = bacaHasilAktifkanMurid({
    msg: 'Murid berhasil diaktifkan kembali.',
    peringatan: 'Penempatan PKL murid ini membuat sebagian mitra melebihi kapasitas.',
    data: {
      berubah: true,
      status: 'aktif',
      kelas_id: 4,
      efek: { cache_gagal: true },
      peringatan_pkl: { mitra_melebihi_kapasitas: 2 },
      pkl_gagal: true,
    },
  });
  assert.equal(lengkap.pesan, 'Murid berhasil diaktifkan kembali.');
  assert.deepEqual(lengkap.peringatanPkl, { mitra_melebihi_kapasitas: 2 });
  assert.equal(lengkap.pklGagal, true);
  assert.equal(lengkap.cacheGagal, true);
  assert.ok(lengkap.daftarPeringatan.some((t) => t.includes('2 mitra PKL')));
  assert.ok(lengkap.daftarPeringatan.includes(PESAN_PKL_GAGAL_BAWAAN));
  assert.ok(lengkap.daftarPeringatan.includes(PESAN_CACHE_GAGAL_BAWAAN));

  const bersih = bacaHasilAktifkanMurid({
    msg: 'Murid berhasil diaktifkan kembali.',
    peringatan: null,
    data: { berubah: true, status: 'aktif', kelas_id: 4, efek: { cache_gagal: false }, peringatan_pkl: null, pkl_gagal: false },
  });
  assert.deepEqual(bersih.daftarPeringatan, []);
});

test('pembantu tampilan baris dan galat backend lama pada daftar murid tidak di sekolah', () => {
  assert.deepEqual(bacaDaftarMuridTidakDiSekolah({ data: [{ id: UUID_VALID }], total: 15 }), { data: [{ id: UUID_VALID }], total: 15 });
  assert.deepEqual(bacaDaftarMuridTidakDiSekolah(null), { data: [], total: 0 });
  assert.equal(perluKonfirmasiAwalAktifkan({ status: 'mutasi_keluar' }), true);
  assert.equal(perluKonfirmasiAwalAktifkan({ status: 'nonaktif' }), false);
  assert.equal(perluPilihKelasAwalAktifkan({ kelas_terakhir_id: null }), true);
  assert.equal(perluPilihKelasAwalAktifkan({ kelas_terakhir_id: 9 }), false);
  assert.equal(metaStatusMuridTidakDiSekolah('nonaktif').label, 'Nonaktif Sementara');
  assert.equal(metaStatusMuridTidakDiSekolah('mutasi_keluar').label, 'Keluar dari Sekolah');
  assert.equal(teksAlasanMuridBaris({ status: 'nonaktif', alasan_kode: 'CUTI', alasan: null }), 'Cuti');
  assert.equal(teksAlasanMuridBaris({ status: 'nonaktif', alasan_kode: 'CUTI', alasan: 'Cuti' }), 'Cuti');
  assert.match(bacaGalatDaftarMuridTidakDiSekolah({ response: { status: 404, data: {} } }), /belum tersedia/i);
});
